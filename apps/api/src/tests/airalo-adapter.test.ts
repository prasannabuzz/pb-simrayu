import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { hmac } from '../common/crypto.ts';
import type { NormalizedPackage } from '../suppliers/adapter.ts';
import { AiraloSupplier } from '../suppliers/airalo.adapter.ts';
import type { TokenCache } from '../suppliers/airalo.client.ts';
import { checkAiralo } from '../suppliers/check-airalo.ts';
import { CREDENTIALS, FakeAiralo } from './fake-airalo.ts';

let fake: FakeAiralo;
before(async () => { fake = await new FakeAiralo().start(); });
after(() => fake.stop());
beforeEach(() => { fake.next = []; fake.sandbox = true; fake.searchFails = false; fake.stripNet = false; fake.pricing = { model: 'net_pricing', discount_percentage: 0 }; fake.tokens = 0; fake.seen = []; });

const cache = (): TokenCache & { token: string | null } => ({ token: null, async get() { return this.token; }, async set(t) { this.token = t; } });
const connect = (o: { secret?: string; baseUrl?: string; tokens?: TokenCache; environment?: 'sandbox' | 'production' } = {}) => new AiraloSupplier({ ...CREDENTIALS, ...(o.secret && { clientSecret: o.secret }), environment: o.environment ?? 'sandbox', baseUrl: o.baseUrl ?? fake.url }, o.tokens ?? cache());
let n = 0;
const order = (more: object = {}) => ({ ourReference: `SR-TEST${++n}-F1`, externalPackageId: 'namaste-7days-1gb', quantity: 1, ...more });
const all = async (a: AiraloSupplier) => { const out = new Map<string, NormalizedPackage>(); for await (const p of a.syncCatalogue()) out.set(p.externalId, p); return out; };

test('the catalogue is read across pages and turned into our own shape', async () => {
  const list = await all(connect());
  assert.deepEqual([...list.keys()], ['namaste-7days-1gb', 'namaste-30days-5gb', 'namaste-7days-1gb-topup', 'moshi-10days-unlimited', 'eurolink-30days-3gb'], 'broken packages and plans with an identity check are left out');
  const india = list.get('namaste-7days-1gb')!;
  assert.deepEqual([india.title, india.operator, india.netCost, india.recommendedRetail, india.minimumPrice], ['India 1 GB', 'Airtel, Jio', '2.5', '3.75', '3.75'], 'US dollars are used, not the account currency');
  assert.deepEqual(india.location, { externalId: 'india', name: 'India', kind: 'country', iso2: 'IN' });
  assert.deepEqual(india.attributes, { dataMb: 1024, unlimited: false, days: 7, voiceMinutes: null, sms: null, has5g: true, hotspot: null, rechargeable: true, activation: 'first-use', fairUse: null });
  assert.deepEqual(list.get('namaste-7days-1gb-topup')!.parentExternalIds, ['namaste-7days-1gb', 'namaste-30days-5gb']);
  const japan = list.get('moshi-10days-unlimited')!, europe = list.get('eurolink-30days-3gb')!;
  assert.deepEqual([japan.attributes.dataMb, japan.attributes.unlimited, japan.attributes.has5g, japan.attributes.fairUse, japan.attributes.activation], [null, true, false, '2 GB a day', 'installation']);
  assert.deepEqual([europe.location.kind, europe.location.iso2, europe.attributes.has5g, europe.title], ['region', null, null, 'Europe 3 GB with calls and texts'], '5G is not claimed when only some countries have it');
  assert.doesNotMatch(JSON.stringify([...list.values()]), /long guide/);
});
test('discount pricing: the cost is worked out from the retail price', async () => {
  fake.stripNet = true; fake.pricing = { model: 'discount_pricing', discount_percentage: 20 };
  assert.equal((await all(connect())).get('namaste-7days-1gb')!.netCost, '3');
  fake.pricing = null;
  assert.equal((await all(connect())).size, 0, 'no cost, no sale');
});

test('one token is shared, and a refused one is replaced once', async () => {
  const tokens = cache(), a = connect({ tokens });
  await Promise.all([a.getCredit(), a.getCredit(), a.getCredit()]);
  assert.equal(fake.tokens, 1);
  fake.forgetTokens();
  assert.deepEqual(await a.getCredit(), { amount: '500', currency: 'USD' });
  assert.equal(fake.tokens, 2);
});

test('an order returns the eSIM, and can be found by its whole reference only', async () => {
  const a = connect(), r = order({ quantity: 2 }), done = await a.createOrder(r);
  assert.ok(done.state === 'fulfilled');
  assert.equal(done.order.esims.length, 2);
  assert.match(done.order.esims[0]!.installation!.activationCode, /^LPA:1\$/);
  const found = await a.findOrderByReference(r.ourReference);
  assert.equal(found!.externalOrderId, done.order.externalOrderId);
  assert.match(found!.esims[0]!.installation!.androidUrl!, /^https:\/\/esimsetup\.android\.com\//);
  assert.equal(await a.findOrderByReference(r.ourReference.slice(0, -1)), null);
});
test('a top-up brings no new eSIM', async () => {
  const a = connect(), first = await a.createOrder(order());
  assert.ok(first.state === 'fulfilled');
  const { iccid } = first.order.esims[0]!, r = order({ externalPackageId: 'namaste-7days-1gb-topup', topUpIccid: iccid }), done = await a.createOrder(r);
  assert.ok(done.state === 'fulfilled');
  assert.deepEqual(done.order.esims, []);
  assert.deepEqual((await a.findOrderByReference(r.ourReference))!.esims, []);
  assert.deepEqual(await a.listTopUps(iccid), ['namaste-7days-1gb-topup']);
});

test('every documented refusal is understood', async () => {
  const cases: [object, string, boolean][] = [
    [{ status: 422, body: { code: 11, reason: 'x' } }, 'no_credit', true], [{ status: 422, body: { code: 13, reason: 'x' } }, 'maintenance', true], [{ status: 422, body: { code: 33, reason: 'x' } }, 'low_stock', true],
    [{ status: 422, body: { code: 34, reason: 'x' } }, 'out_of_stock', false], [{ status: 422, body: { code: 73, reason: 'x' } }, 'esim_expired', false], [{ status: 403, body: { code: 88, reason: 'x' } }, 'blocked', false],
    [{ status: 422, body: { data: { quantity: 'SIM quantity is not available. Available quantity: 9.' } } }, 'low_stock', true], [{ status: 422, body: { data: { package_id: 'The selected package is invalid.' } } }, 'invalid', false],
    [{ status: 422, body: { code: 53, reason: 'x' } }, 'maintenance', true],
  ];
  const a = connect();
  for (const [answer, reason, retryable] of cases) {
    fake.next = [answer as never];
    const r = await a.createOrder(order());
    assert.deepEqual(r.state === 'rejected' && [r.reason, r.retryable], [reason, retryable], JSON.stringify(answer));
  }
  fake.next = [{ status: 429, headers: { 'retry-after': '7' }, body: {} }];
  assert.deepEqual(await a.createOrder(order()).then((r) => r.state === 'rejected' && [r.reason, r.retryAfterMs]), ['rate_limited', 7000]);
});

test('anything unclear counts as "the order may exist"', async () => {
  const a = connect();
  for (const answer of [{ status: 503, body: '<html>', creates: true }, { status: 504 }, { status: 200, body: 'not json', creates: true }, { status: 200, body: { data: {} } }, { status: 200, hangUp: true, creates: true }, { status: 422, body: { code: 83, reason: 'Identical order' } }]) {
    fake.next = [answer];
    assert.equal((await a.createOrder(order())).state, 'unknown', JSON.stringify(answer));
  }
  const r = order(); fake.next = [{ status: 422, body: { code: 53 }, creates: true }];
  assert.equal((await a.createOrder(r)).state, 'fulfilled', 'an "unexpected" error is checked before it is believed');
  fake.next = [{ status: 422, body: { code: 53 }, creates: true }]; fake.searchFails = true;
  assert.equal((await a.createOrder(order())).state, 'unknown', 'and if it cannot be checked, we do not know');
  await assert.rejects(a.findOrderByReference('SR-X-F1'), 'a failed search is never "no such order"');
});

test('problems before anything was sent are safe to repeat', async () => {
  assert.deepEqual(await connect({ baseUrl: 'http://127.0.0.1:9' }).createOrder(order()).then((r) => r.state === 'rejected' && [r.reason, r.retryable]), ['maintenance', true]);
  assert.deepEqual(await connect({ secret: 'wrong' }).createOrder(order()).then((r) => r.state === 'rejected' && [r.reason, r.retryable]), ['blocked', false]);
});

test('production credentials labelled "sandbox" never order anything', async () => {
  fake.sandbox = false;
  const before = fake.orders.length, r = await connect().createOrder(order());
  assert.deepEqual(r.state === 'rejected' && r.reason, 'blocked');
  assert.equal(fake.orders.length, before);
  assert.equal((await connect({ environment: 'production' }).createOrder(order())).state, 'fulfilled', 'the check is only for the sandbox label');
});

test('usage', async () => {
  const a = connect(), done = await a.createOrder(order());
  assert.ok(done.state === 'fulfilled');
  const { iccid } = done.order.esims[0]!, says = async (u: object) => { fake.usage[iccid] = u; return a.getUsage(iccid); };
  assert.deepEqual(await says({ remaining: 767, total: 2048, expired_at: '2027-01-01 00:00:00', is_unlimited: false, status: 'ACTIVE' }), { status: 'active', unlimited: false, totalMb: 2048, remainingMb: 767, expiresAt: new Date('2027-01-01T00:00:00Z') });
  assert.deepEqual(await says({ remaining: 0, total: 0, expired_at: null, is_unlimited: true, status: 'ACTIVE' }), { status: 'active', unlimited: true, totalMb: null, remainingMb: null, expiresAt: null });
  assert.equal((await says({ remaining: 0, total: 0, expired_at: null, is_unlimited: false, status: 'UNKNOWN' })).remainingMb, null, 'no figure is never shown as zero');
  assert.equal((await says({ remaining: 0, total: 1024, status: 'RECYCLED' })).status, 'expired');
});

test('webhooks: the signature is checked, and a repeat has the same key', () => {
  const a = connect(), body = Buffer.from(JSON.stringify({ level: '90%', package_name: 'namaste', remaining_percentage: 10, iccid: '8944000000100000' }));
  assert.equal(a.verifyWebhook(body, { 'airalo-signature': hmac(CREDENTIALS.clientSecret, body, 'sha512') }), true);
  assert.equal(a.verifyWebhook(body, { 'airalo-signature': hmac('other', body, 'sha512') }), false);
  assert.equal(a.verifyWebhook(body, {}), false);
  const e = a.parseWebhook(body);
  assert.deepEqual([e.kind, e.level, e.iccid], ['low_data', 'data_90', '8944000000100000']);
  assert.equal(a.parseWebhook(body).dedupeKey, e.dedupeKey);
  assert.equal(a.parseWebhook(Buffer.from('{"message":"Surpassed 80% of the credit limit balance","remaining":200}')).kind, 'low_credit');
  assert.equal(a.parseWebhook(Buffer.from('{"something":"new"}')).kind, 'other');
});

test('the credentials check passes against the sandbox, and stops early anywhere else', async () => {
  const lines: string[] = [];
  assert.equal(await checkAiralo(connect(), (l) => lines.push(l), { refund: true }), 0, lines.join('\n'));
  assert.doesNotMatch(lines.join('\n'), /LPA:|\d{16}/, 'no codes or whole ICCIDs are printed');
  assert.equal(fake.refunds.at(-1)!.reason, 'OTHERS');
  fake.sandbox = false;
  const before = fake.orders.length;
  assert.equal(await checkAiralo(connect(), () => {}), 1);
  assert.equal(fake.orders.length, before);
  await assert.rejects(checkAiralo(connect({ environment: 'production' }), () => {}));
});
test('asking Airalo to send webhooks', async () => {
  await connect().subscribe('https://api.example.com/v1/webhooks/suppliers/airalo');
  assert.deepEqual(fake.optIns.map((o) => o.type), ['webhook_low_data', 'webhook_credit_limit']);
});
