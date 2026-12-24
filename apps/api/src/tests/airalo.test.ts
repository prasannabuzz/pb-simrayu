import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { CatalogueSync } from '../catalogue/sync.service.ts';
import { hmac } from '../common/crypto.ts';
import { SupplierAccounts } from '../suppliers/accounts.service.ts';
import { signMockWebhook } from '../suppliers/mock.adapter.ts';
import { Suppliers } from '../suppliers/registry.ts';
import { CREDENTIALS, FakeAiralo } from './fake-airalo.ts';
import { checkout, testKit } from './kit.ts';

// The whole shop, with the real Airalo adapter talking to a pretend Airalo over HTTP.
let fake: FakeAiralo;
before(async () => { fake = await new FakeAiralo().start(); });
after(() => fake.stop());
const kit = testKit(6, () => ({ AIRALO_CLIENT_ID: CREDENTIALS.clientId, AIRALO_CLIENT_SECRET: CREDENTIALS.clientSecret, AIRALO_ENVIRONMENT: 'sandbox', AIRALO_BASE_URL: fake.url }));
let supplierId = '';
const slug = async (externalId: string) => (await kit.db.package.findFirstOrThrow({ where: { sources: { some: { supplierPackage: { externalId } } } } })).slug;
const webhook = (code: string, header: string, signature: (raw: string) => string, body: object) => { const raw = JSON.stringify(body); return fetch(`${kit.base}/webhooks/suppliers/${code}`, { method: 'POST', body: raw, headers: { 'content-type': 'application/json', [header]: signature(raw) } }); };

test('from the first sync to plans on sale, using only what staff can do', async () => {
  assert.equal((await kit.app.get(CatalogueSync).run('airalo')).status, 'done');
  const ops = await kit.staff('Operations Manager'), airalo = (await ops.ok(ops.get('/ops/suppliers'))).find((s: any) => s.code === 'airalo');
  supplierId = airalo.id;
  assert.deepEqual([airalo.environment, airalo.connected], ['sandbox', true]);
  await kit.db.destination.updateMany({ where: { iso2: 'jp' }, data: { iso2: null } }); // As if we did not have Japan.
  assert.deepEqual(await ops.ok(ops.post(`/ops/suppliers/${supplierId}/match-countries`)), { matched: 1, created: 0, left: 2 });
  assert.deepEqual(await ops.ok(ops.post(`/ops/suppliers/${supplierId}/match-countries`, { createMissing: true })), { matched: 1, created: 1, left: 1 }, 'the region is left for a person');
  const made = await kit.db.destination.findFirstOrThrow({ where: { iso2: 'jp' } });
  assert.deepEqual([made.slug, made.visible], ['japan-jp', false]);

  const ids = (await kit.db.supplierPackage.findMany({ where: { supplierId, externalId: { startsWith: 'namaste' } } })).map((p) => p.id);
  assert.equal((await ops.ok(ops.post('/ops/packages/import', { supplierPackageIds: ids }))).added, 3);
  await kit.drain();
  const plan = await kit.db.package.findFirstOrThrow({ where: { slug: await slug('namaste-7days-1gb') } });
  assert.equal((await kit.browser().get(`/packages/${plan.slug}`)).status, 404, 'hidden until someone shows it');
  for (const p of await kit.db.package.findMany({ where: { sources: { some: { supplierPackage: { supplierId } } } } })) await ops.ok(ops.send('PATCH', `/ops/packages/${p.id}`, { visible: true }));
  assert.equal((await kit.browser().ok(kit.browser().get(`/packages/${plan.slug}`))).title, 'India 1 GB');
});

test('a sandbox purchase works end to end: pay, receive, see usage, top up', async () => {
  const o = await kit.delivered({ plan: await slug('namaste-7days-1gb') }), t = { token: o.token };
  assert.equal(await kit.state(o.id), 'paid/fulfilled/sent');
  const view = await o.b.ok(o.b.get(`/orders/${o.number}`, t));
  assert.deepEqual([view.environment, view.stage], ['sandbox', 'ready']);
  const [e] = await o.b.ok(o.b.get(`/orders/${o.number}/esims`, t));
  assert.match(e.installation.activationCode, /^LPA:1\$lpa\.airalo\.com\$/);
  fake.usage[e.iccid] = { remaining: 300, total: 1024, expired_at: '2027-01-05 08:00:00', is_unlimited: false, status: 'ACTIVE' };
  assert.equal((await o.b.ok(o.b.get(`/orders/${o.number}/esims/${e.id}/usage`, t))).remainingMb, 300);

  const at = `/orders/${o.number}/esims/${e.id}`, [offer] = await o.b.ok(o.b.get(`${at}/top-ups`, t));
  const q = await o.b.ok(o.b.post(`${at}/top-up-quotes`, { packageSlug: offer.slug }, t));
  const placed = await o.b.ok(o.b.post('/orders', checkout(q.id, o.email), { headers: { 'idempotency-key': randomUUID() } })), reference = await kit.startPayment({ b: o.b, number: placed.number, token: placed.accessToken });
  await kit.gatewaySays(reference, 'complete'); await kit.comeBack(reference); await kit.drain();
  assert.equal((await o.b.ok(o.b.get(`/orders/${placed.number}`, { token: placed.accessToken }))).stage, 'ready');
  assert.equal(fake.made(`${placed.number}-F1`)[0]!.iccid, e.iccid);
});

test('Airalo times out after making the eSIM: one order, one eSIM', async () => {
  fake.next = [{ status: 504, creates: true }];
  const o = await kit.delivered({ plan: await slug('namaste-7days-1gb') });
  assert.equal(await kit.state(o.id), 'paid/unknown/not_ready');
  await kit.later(); await kit.drain();
  assert.equal(await kit.state(o.id), 'paid/fulfilled/sent');
  assert.equal(fake.made(`${o.number}-F1`).length, 1);
  assert.equal(fake.made(`${o.number}-F2`).length, 0);
});

test('a long outage: we keep asking, order nothing, and deliver when Airalo is back', async () => {
  fake.next = [{ status: 503, creates: true }]; fake.searchFails = true;
  const o = await kit.delivered({ plan: await slug('namaste-7days-1gb') });
  await kit.later(12);
  assert.equal(await kit.state(o.id), 'paid/unknown/not_ready');
  fake.searchFails = false;
  await kit.later(); await kit.drain();
  assert.equal(await kit.state(o.id), 'paid/fulfilled/sent');
  assert.equal(fake.orders.filter((x) => x.description.startsWith(o.number)).length, 1);
});
test('credentials missing for a while: paid orders wait and are then delivered', async () => {
  const o = await kit.paid({ plan: await slug('namaste-7days-1gb') }), set = (environment: 'production' | 'sandbox') => kit.db.supplier.update({ where: { id: supplierId }, data: { environment } });
  await set('production');
  await kit.later(12);
  assert.equal(await kit.state(o.id), 'paid/queued/not_ready');
  assert.equal(fake.made(`${o.number}-F1`).length, 0);
  await set('sandbox');
  await kit.later(); await kit.drain();
  assert.equal(await kit.state(o.id), 'paid/fulfilled/sent');
});

test('low data: the customer gets one email with a working link, and not after a refund', async () => {
  const o = await kit.delivered({ plan: await slug('namaste-7days-1gb') }), { iccid } = await kit.db.esim.findFirstOrThrow({ where: { supplierOrder: { item: { orderId: o.id } } } });
  const send = (level: string) => webhook('airalo', 'airalo-signature', (raw) => hmac(CREDENTIALS.clientSecret, raw, 'sha512'), { level, iccid, package_name: 'x', remaining_percentage: 10 });
  assert.deepEqual([(await send('90%')).status, (await send('90%')).status], [200, 200]);
  await kit.drain();
  assert.equal(await kit.db.notification.count({ where: { orderId: o.id, template: 'low_data' } }), 1);
  const token = /#access=(\S+)/.exec((await kit.mail(o.email, /almost used up/)).body)![1]!;
  await kit.browser().ok(kit.browser().get(`/orders/${o.number}`, { token }));
  await kit.db.customerOrder.update({ where: { id: o.id }, data: { paymentStatus: 'refunded' } });
  await send('1days'); await kit.drain();
  assert.equal(await kit.db.notification.count({ where: { orderId: o.id, template: 'low_data' } }), 1);
  assert.equal((await webhook('airalo', 'airalo-signature', () => 'bad', { level: '90%', iccid })).status, 401);
});

test('getting money back from the supplier: only for unused eSIMs, once, by the right people', async () => {
  const o = await kit.delivered({ plan: await slug('namaste-7days-1gb'), quantity: 2 }), [a, b] = await kit.db.esim.findMany({ where: { supplierOrder: { item: { orderId: o.id } } } });
  const ops = await kit.staff('Operations Manager'), support = await kit.staff('Customer Support'), path = `/ops/orders/${o.id}/supplier-refunds`, ask = (id: string, more: object = {}) => ops.post(path, { esimIds: [id], reason: 'trip_cancelled', ...more });
  assert.equal((await support.post(path, { esimIds: [a!.id], reason: 'trip_cancelled' })).status, 403);
  assert.equal((await ask(a!.id, { reason: 'other' })).status, 400, 'other needs an explanation');
  fake.usage[b!.iccid] = { remaining: 1000, total: 1024, status: 'ACTIVE' };
  assert.equal((await ask(b!.id)).body.error.code, 'used');
  const sent = fake.refunds.length, both = await Promise.all([ask(a!.id), ask(a!.id)]);
  assert.deepEqual(both.map((r) => r.status).sort(), [200, 409]);
  assert.equal(fake.refunds.length, sent + 1);
  assert.deepEqual([fake.refunds.at(-1)!['iccids[]'], fake.refunds.at(-1)!.reason], [a!.iccid, 'TRIP_CANCELLATION']);

  const refund = await kit.db.supplierRefund.findFirstOrThrow({ where: { esimId: a!.id } });
  assert.equal(refund.status, 'requested');
  await ops.ok(ops.post(`/ops/supplier-refunds/${refund.id}/outcome`, { approved: true, creditAmount: '2.50', note: 'Email of 24 December' }));
  assert.equal((await ops.post(`/ops/supplier-refunds/${refund.id}/outcome`, { approved: false, note: 'Again' })).body.error.code, 'already_settled');
  assert.equal((await ask(a!.id)).body.error.code, 'already_requested');
  const seen = async (who: typeof ops) => (await who.ok(who.get(`/ops/orders/${o.id}`))).items[0].supplierOrders[0].esims.find((e: any) => e.id === a!.id).supplierRefunds[0];
  assert.equal((await seen(ops)).creditAmount, '2.5');
  assert.equal('creditAmount' in (await seen(support)), false);
  assert.equal(await kit.state(o.id), 'paid/fulfilled/sent', 'the customer’s own refund is a separate decision');
  await kit.db.supplierOrder.updateMany({ where: { item: { orderId: o.id } }, data: { settledAt: new Date(Date.now() - 31 * 86_400_000) } });
  assert.equal((await ask(b!.id)).body.error.code, 'too_old');
});

test('credit: stored for those who may see it, and a warning once a day when it is low', async () => {
  const accounts = kit.app.get(SupplierAccounts), set = (amount: string) => { const value = { amount, currency: 'USD' }; return kit.db.mockState.upsert({ where: { key: 'supplier:credit' }, create: { key: 'supplier:credit', value }, update: { value } }); };
  fake.balance = 3; await set('49.99');
  await accounts.checkCredit(); await accounts.checkCredit();
  assert.deepEqual((await kit.db.alert.findMany({ where: { kind: 'low_credit' } })).map((x) => /mock/.test(x.message)), [true], 'the sandbox has no real money, so it raises nothing');
  const ops = await kit.staff('Operations Manager'), staff = await kit.staff('Operations Staff').catch(() => null);
  assert.equal((await ops.ok(ops.get('/ops/suppliers'))).find((s: any) => s.code === 'airalo').creditBalance, '3');
  if (staff) assert.equal('creditBalance' in (await staff.ok(staff.get('/ops/suppliers')))[0], false);
  const finance = await kit.staff('Finance Manager');
  await finance.ok(finance.send('PUT', '/ops/settings/suppliers', { value: { lowCreditUsd: 200 } }));
  assert.equal((await finance.ok(finance.get('/ops/settings'))).suppliers.lowCreditUsd, 200);
});

test('a plan is not sold when its supplier is not connected', async () => {
  const plan = await slug('namaste-7days-1gb'), b = kit.browser();
  await b.ok(b.post('/quotes', { packageSlug: plan }));
  await kit.db.supplier.update({ where: { id: supplierId }, data: { environment: 'production' } });
  assert.equal((await b.post('/quotes', { packageSlug: plan })).status, 404);
  await assert.rejects(kit.app.get(CatalogueSync).run('airalo'), { code: 'environment_changed' }, 'sandbox prices never replace production ones');
  await kit.db.supplier.update({ where: { id: supplierId }, data: { environment: 'sandbox' } });
});

test('credentials stop working: ordering pauses with the reason, and nothing is lost', async () => {
  const o = await kit.paid({ plan: await slug('namaste-7days-1gb') });
  fake.next = [{ status: 403, body: { code: 88, reason: 'Ordering is disabled for this account.' } }];
  await kit.drain();
  assert.equal(await kit.state(o.id), 'paid/queued/not_ready');
  const { orderingPaused, pausedReason } = await kit.db.supplier.findUniqueOrThrow({ where: { id: supplierId } });
  assert.deepEqual([orderingPaused, pausedReason], [true, 'Ordering is disabled for this account.']);
  const ops = await kit.staff('Operations Manager');
  await ops.ok(ops.send('PATCH', `/ops/suppliers/${supplierId}`, { orderingPaused: false, reason: 'Airalo enabled it' }));
  await kit.later(); await kit.drain();
  assert.equal(await kit.state(o.id), 'paid/fulfilled/sent');
});

// Both suppliers must keep the same promises, or fulfilment cannot rely on them.
for (const code of ['mock', 'airalo']) {
  test(`the supplier contract: ${code}`, async () => {
    const a = kit.app.get(Suppliers).get(code), ourReference = `SR-CONTRACT-${code}-F1`;
    let plan: string | undefined;
    for await (const p of a.syncCatalogue()) { assert.ok(p.externalId && p.title && Number(p.netCost) > 0 && p.attributes.days > 0 && (p.attributes.unlimited || p.attributes.dataMb)); if (p.kind === 'topup') assert.ok(p.parentExternalIds.length); else plan ??= p.externalId; }
    assert.equal(await a.findOrderByReference(ourReference), null);
    const made = await a.createOrder({ ourReference, externalPackageId: plan!, quantity: 2 });
    assert.ok(made.state === 'fulfilled');
    assert.equal(new Set(made.order.esims.map((e) => e.iccid)).size, 2);
    assert.deepEqual((await a.findOrderByReference(ourReference))!.esims.map((e) => e.iccid), made.order.esims.map((e) => e.iccid));
    assert.equal(await a.findOrderByReference(ourReference.slice(0, -1)), null);
    assert.match((await a.getInstallation(made.order.esims[0]!.iccid))!.activationCode, /^LPA:1\$/);
    assert.equal((await a.getUsage!(made.order.esims[0]!.iccid)).status, 'not_active');
    assert.equal(a.verifyWebhook!(Buffer.from('{}'), {}), false);
  });
}
test('the mock webhook carries low data too', async () => {
  const o = await kit.delivered(), { iccid } = await kit.db.esim.findFirstOrThrow({ where: { supplierOrder: { item: { orderId: o.id } } } });
  assert.equal((await webhook('mock', 'mock-signature', signMockWebhook, { event_id: `low-${o.number}`, type: 'low_data', iccid, level: 'expires_1' })).status, 200);
  await kit.drain();
  await kit.mail(o.email, /ends in 1 day/);
});
