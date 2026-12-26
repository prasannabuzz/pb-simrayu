import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, afterEach, before, test } from 'node:test';
import { loadConfig } from '../config.ts';
import { Settings } from '../platform-settings.ts';
import { checkGateway } from '../payments/check-gateway.ts';
import { connected } from '../payments/connected.ts';
import { rupees, sign } from '../payments/esewa.gateway.ts';
import { toMinor } from '../payments/http.ts';
import { Payments } from '../payments/payments.service.ts';
import { readAmount } from '../payments/reconciliation.service.ts';
import { FakeGateways, KEYS, stripeSigned } from './fake-gateways.ts';
import { testKit } from './kit.ts';

const fake = new FakeGateways();
before(async () => { await fake.start(); }); // Registered before the kit's, so the address exists when the API starts.
const env = () => ({
  KHALTI_SECRET_KEY: KEYS.khalti, KHALTI_ENVIRONMENT: 'sandbox', KHALTI_BASE_URL: fake.url, ESEWA_PRODUCT_CODE: 'EPAYTEST', ESEWA_SECRET_KEY: KEYS.esewa, ESEWA_ENVIRONMENT: 'sandbox', ESEWA_BASE_URL: fake.url,
  STRIPE_SECRET_KEY: KEYS.stripe, STRIPE_WEBHOOK_SECRET: KEYS.webhook, STRIPE_BASE_URL: fake.url,
});
const kit = testKit(9, env);
afterEach(() => { fake.next = []; fake.seen = []; fake.refundStatus = 'succeeded'; });
after(() => fake.stop());

test('new gateways are connected but off, until staff switch them on', async () => {
  const b = kit.browser(), admin = await kit.staff('Super Administrator'), shown = async () => (await b.ok(b.get('/payment-methods'))).map((m: { code: string }) => m.code);
  assert.deepEqual((await admin.ok(admin.get('/ops/payment-methods'))).map((m: { code: string; on: boolean }) => [m.code, m.on]), [['mock', true], ['khalti', false], ['esewa', false], ['stripe', false], ['bank_transfer', true]]);
  assert.deepEqual(await shown(), ['mock', 'bank_transfer']);
  await kit.db.$transaction((tx) => kit.app.get(Settings).set(tx, 'payment_methods', { mock: true, bank_transfer: true, khalti: true, esewa: true, stripe: true }));
  assert.deepEqual(await shown(), ['mock', 'khalti', 'esewa', 'stripe', 'bank_transfer']);
});

const PAID = { khalti: 'Completed', esewa: 'COMPLETE', stripe: 'paid' } as const;
type Code = keyof typeof PAID;
const codes = Object.keys(PAID) as Code[];
/** Presses Pay, and for eSewa sends the form as the browser would. */
async function begin(code: Code, o: Parameters<typeof kit.order>[0] = {}, submit = true) {
  const order = await kit.order(o), started = await order.b.ok(order.b.post(`/orders/${order.number}/payments`, { method: code }, { token: order.token }));
  const row = await kit.db.payment.findUniqueOrThrow({ where: { merchantReference: started.reference } });
  if (code === 'esewa' && submit) assert.equal(await fake.submit(started.action), 302);
  return { ...order, reference: started.reference as string, action: started.action, payment: row, theirs: row.gatewayReference! };
}
const back = (code: string, query: Record<string, string>) => { const b = kit.browser(); return b.ok(b.post('/payments/returned', { method: code, query })); };
/** The part of a cancel address that proves the browser came from us. */
const cancelOf = (code: Code, id: string) => { const f = fake.payments.get(id)!.fields; return (code === 'esewa' ? f.failure_url : f.cancel_url)!.split('/').at(-1)!; };
const attempt = (id: string) => kit.db.payment.findUniqueOrThrow({ where: { id } });

for (const code of codes) {
  test(`${code}: a customer pays the exact price and gets an eSIM`, async () => {
    const o = await begin(code);
    fake.set(o.theirs, PAID[code]);
    assert.equal((await back(code, { reference: o.reference })).payment, 'paid');
    await kit.drain();
    assert.equal(await kit.state(o.id), 'paid/fulfilled/sent');
    const p = await attempt(o.payment.id), { totalMinor } = await kit.db.customerOrder.findUniqueOrThrow({ where: { id: o.id } });
    assert.deepEqual([p.receivedMinor, p.receivedCurrency, p.environment], [totalMinor, 'NPR', 'sandbox']);
    // Khalti and Stripe count paisa. eSewa counts rupees.
    assert.equal(fake.payments.get(o.theirs)!.amount, code === 'esewa' ? totalMinor / 100 : totalMinor);
    assert.equal(p.gatewayFeeMinor, { khalti: 300, esewa: 0, stripe: 2500 }[code]);
  });

  test(`${code}: coming back without paying gives nothing`, async () => {
    const o = await begin(code);
    assert.equal((await back(code, { reference: o.reference, status: 'Completed', data: 'forged' })).payment, 'processing');
    assert.equal(await kit.state(o.id), 'processing/not_started/not_ready');
  });

  test(`${code}: the customer pays and closes the page, and the worker finds it`, async () => {
    const o = await begin(code);
    fake.set(o.theirs, PAID[code]);
    await kit.later();
    assert.match(await kit.state(o.id), /^paid/);
  });

  test(`${code}: no answer is not the same as not paid`, async () => {
    const o = await begin(code);
    fake.set(o.theirs, PAID[code]);
    fake.next = [{ path: '/', status: 503 }];
    assert.equal((await back(code, { reference: o.reference })).payment, 'processing');
    fake.next = [{ path: '/', status: 200, hangUp: true }];
    assert.equal((await back(code, { reference: o.reference })).payment, 'processing');
    assert.equal((await back(code, { reference: o.reference })).payment, 'paid');
  });

  test(`${code}: if a payment cannot start, the customer can try again`, async () => {
    const o = await kit.order();
    if (code !== 'esewa') {
      fake.next = [{ path: '/', status: 500 }];
      const r = await o.b.post(`/orders/${o.number}/payments`, { method: code }, { token: o.token });
      assert.equal(r.body.error.code, 'gateway_unavailable');
      assert.match(await kit.state(o.id), /^failed/);
    }
    await o.b.ok(o.b.post(`/orders/${o.number}/payments`, { method: code }, { token: o.token }));
  });

  test(`${code}: a payment that already went back goes to a person`, async () => {
    const o = await begin(code);
    fake.set(o.theirs, code === 'khalti' ? 'Refunded' : code === 'esewa' ? 'FULL_REFUND' : 'paid', { refunded: 100, transaction: 'gone' + o.number });
    assert.equal((await back(code, { reference: o.reference })).payment, 'review');
    assert.match((await attempt(o.payment.id)).reviewReason!, /refunded/);
  });
}

test('the wrong amount goes to a person', async () => {
  const o = await begin('khalti');
  fake.set(o.theirs, 'Completed', { amount: 1000 });
  assert.equal((await back('khalti', { reference: o.reference })).payment, 'review');
  await kit.drain();
  assert.equal(await kit.state(o.id), 'review/not_started/not_ready');
});

test('Khalti: cancelled and expired come with status 400 and are still answers', async () => {
  const a = await begin('khalti'), b = await begin('khalti');
  fake.set(a.theirs, 'User canceled'); fake.set(b.theirs, 'Expired');
  assert.equal((await back('khalti', { reference: a.reference })).payment, 'cancelled');
  assert.equal((await back('khalti', { reference: b.reference })).payment, 'failed');
  assert.equal((await attempt(b.payment.id)).status, 'expired');
});

for (const code of ['esewa', 'stripe'] as const) {
  test(`${code}: cancelling closes the attempt, but only for the browser we sent there`, async () => {
    const o = await begin(code, {}, false);
    const key = code === 'esewa' ? o.action.fields.failure_url.split('/').at(-1) : cancelOf(code, o.theirs);
    assert.equal((await back(code, { reference: o.reference, cancel: 'x'.repeat(32) })).payment, 'processing');
    assert.equal((await back(code, { reference: o.reference, cancel: key })).payment, 'cancelled');
  });
  test(`${code}: pressing cancel after paying still counts as paid`, async () => {
    const o = await begin(code);
    fake.set(o.theirs, PAID[code]);
    assert.equal((await back(code, { reference: o.reference, cancel: cancelOf(code, o.theirs) })).payment, 'paid');
  });
}

test('eSewa: not paid yet means no only when time is up, and an unclear payment waits for a person', async () => {
  const never = await begin('esewa', {}, false), left = await begin('esewa'), unclear = await begin('esewa');
  fake.set(unclear.theirs, 'AMBIGUOUS');
  const all = async () => Promise.all([never, left, unclear].map(async (o) => (await attempt(o.payment.id)).status));
  await kit.later();
  assert.deepEqual(await all(), ['open', 'open', 'open']);
  const ends = (ago: number) => kit.db.payment.updateMany({ where: { id: { in: [never, left, unclear].map((o) => o.payment.id) } }, data: { expiresAt: new Date(Date.now() - ago) } });
  await ends(1000); await kit.later();
  assert.deepEqual(await all(), ['expired', 'expired', 'open']);
  await ends(25 * 3_600_000); await kit.later();
  assert.deepEqual(await all(), ['expired', 'expired', 'review']);
});
test('eSewa: cancelling after signing in there also closes the attempt', async () => {
  const o = await begin('esewa');
  assert.equal((await back('esewa', { reference: o.reference, cancel: cancelOf('esewa', o.theirs) })).payment, 'cancelled');
});

test('money that arrives after we gave up is found, and a person decides', async () => {
  const o = await begin('esewa');
  fake.payments.delete(o.theirs);
  await back('esewa', { reference: o.reference, cancel: o.action.fields.failure_url.split('/').at(-1) });
  assert.match(await kit.state(o.id), /^cancelled/);
  await fake.submit(o.action); fake.set(o.theirs, 'COMPLETE');
  await kit.later();
  assert.match(await kit.state(o.id), /^review/);
});

test('eSewa: the signature matches a real answer, and amounts are read as rupees', () => {
  // From a payment in eSewa's test system, published in an open integration guide.
  const fields = 'transaction_code,status,total_amount,transaction_uuid,product_code,signed_field_names';
  assert.equal(sign(KEYS.esewa, `transaction_code=000AWEO,status=COMPLETE,total_amount=1000.0,transaction_uuid=250610-162413,product_code=EPAYTEST,signed_field_names=${fields}`), '62GcfZTmVkzhtUeh+QJ1AqiJrjoWWGof3U+eTPTZ7fA=');
  assert.deepEqual([150_000, 150_050, 5].map(rupees), ['1500', '1500.50', '0.05']);
  assert.deepEqual(['1,000.0', 1500.5, '19.99'].map(toMinor), [100_000, 150_050, 1999]);
  for (const x of [null, '', 'abc', '-5', '1e3']) assert.throws(() => toMinor(x));
});

test('Khalti: a payment below Rs 10 is refused with a reason', async () => {
  const o = await kit.order();
  await kit.db.customerOrder.update({ where: { id: o.id }, data: { subtotalMinor: 900, discountMinor: 0, totalMinor: 900 } });
  const r = await o.b.post(`/orders/${o.number}/payments`, { method: 'khalti' }, { token: o.token });
  assert.equal(r.body.error.code, 'too_small');
});

test('dollars can only be paid by card', async () => {
  const b = kit.browser(), list = async (c: string) => (await b.ok(b.get(`/payment-methods?currency=${c}`))).map((m: { code: string }) => m.code);
  assert.deepEqual((await list('NPR')).sort(), ['bank_transfer', 'esewa', 'khalti', 'mock', 'stripe']);
  assert.deepEqual((await list('USD')).filter((c: string) => c !== 'mock'), ['stripe']);
});

// ── Stripe's news ──
const hook = async (event: object, o: { at?: number; key?: string } = {}) => {
  const { body, signature } = stripeSigned(event, o.at, o.key);
  return (await fetch(`${kit.base}/webhooks/payments/stripe`, { method: 'POST', headers: { 'content-type': 'application/json', 'stripe-signature': signature }, body })).status;
};
test('Stripe: a signed event makes us ask, and proves nothing by itself', async () => {
  const o = await begin('stripe'), event = { id: `evt_${randomUUID()}`, type: 'checkout.session.completed', data: { object: { client_reference_id: o.reference, payment_status: 'paid' } } };
  assert.equal(await hook(event, { key: 'whsec_wrong' }), 401);
  assert.equal(await hook(event, { at: Math.floor(Date.now() / 1000) - 900 }), 401);
  assert.equal(await hook(event), 200);
  await kit.drain();
  assert.match(await kit.state(o.id), /^processing/, 'the event says paid, Stripe itself does not');
  fake.set(o.theirs, 'paid');
  assert.equal(await hook(event), 200);
  assert.equal(await kit.db.webhookEvent.count({ where: { dedupeKey: event.id } }), 1);
  assert.equal(await hook({ ...event, id: `evt_${randomUUID()}` }), 200);
  await kit.drain();
  assert.match(await kit.state(o.id), /^paid/);
  const none = await fetch(`${kit.base}/webhooks/payments/khalti`, { method: 'POST', body: '{}', headers: { 'content-type': 'application/json' } });
  assert.equal(none.status, 404);
});

// ── Refunds ──
async function refund(code: Code, part?: number) {
  const o = await begin(code);
  fake.set(o.theirs, PAID[code]); await back(code, { reference: o.reference }); await kit.drain();
  const asks = await kit.staff('Customer Support'), approves = await kit.staff('Finance Manager');
  const r = await asks.ok(asks.post(`/ops/orders/${o.id}/refunds`, { reason: 'Test', ...(part && { amountMinor: part }) }));
  fake.seen = [];
  await approves.ok(approves.post(`/ops/refunds/${r.id}/decision`, { approve: true, note: 'Fine' }));
  return { ...o, refundId: r.id as string, status: async () => (await kit.db.refund.findUniqueOrThrow({ where: { id: r.id } })).status };
}
test('Khalti and Stripe refund by themselves. eSewa goes to Finance', async () => {
  for (const code of codes) {
    const r = await refund(code);
    await kit.drain();
    assert.equal(await r.status(), code === 'esewa' ? 'manual' : 'completed', code);
    assert.match(await kit.state(r.id), code === 'esewa' ? /^refund_pending/ : /^refunded/);
  }
});
test('a part refund: Stripe sends it, Khalti’s goes to Finance and nothing is asked of Khalti', async () => {
  const k = await refund('khalti', 5000); await kit.drain();
  assert.equal(await k.status(), 'manual');
  assert.ok(!fake.seen.some((x) => x.path.includes('merchant-transaction')));
  const s = await refund('stripe', 5000); await kit.drain();
  assert.equal(await s.status(), 'completed');
  assert.equal(fake.payments.get(s.theirs)!.refunded, 5000);
});
test('a refund without a clear answer is never sent twice', async () => {
  const r = await refund('khalti');
  fake.next = [{ path: 'merchant-transaction', status: 200, hangUp: true }];
  await kit.drain(); await kit.later(3);
  assert.equal(await r.status(), 'manual');
  assert.equal(fake.seen.filter((x) => x.path.includes('merchant-transaction')).length, 1);
});
test('Stripe: a refund still on its way, or one that failed later, tells staff', async () => {
  fake.refundStatus = 'pending';
  const r = await refund('stripe'); await kit.drain();
  assert.equal(await r.status(), 'manual');
  assert.equal(await hook({ id: `evt_${randomUUID()}`, type: 'refund.failed', data: { object: { metadata: { refund_id: r.refundId } } } }), 200);
  await kit.drain();
  assert.equal(await kit.db.alert.count({ where: { kind: 'refund_failed', orderId: r.id } }), 1);
});

// ── Comparing with a statement ──
test('a statement is compared to the paisa, and each kind of problem is named', async () => {
  const right = await refundless('khalti'), wrong = await refundless('khalti'), absent = await refundless('khalti'), open = await begin('khalti');
  const day = new Date(Date.now() + 345 * 60_000).toISOString().slice(0, 10), rs = (m: number) => `Rs. ${(m / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
  const f = await kit.staff('Finance Manager');
  const send = (rows: [string, string][]) => f.post('/ops/reconciliation', { method: 'khalti', from: day, to: day, rows });
  const r = await f.ok(send([[right.gatewayTransactionId!, rs(right.receivedMinor!)], [wrong.gatewayTransactionId!, rs(wrong.receivedMinor! - 1)], [open.theirs, '500'], ['NEVER-SEEN', '1,234.50'], [right.gatewayTransactionId!, '(100.00)']]));
  assert.deepEqual([r.matched, r.matchedMinor, r.skipped], [1, right.receivedMinor, 1]);
  const numbers = (l: { number: string }[]) => l.map((x) => x.number);
  assert.deepEqual(numbers(r.amounts), [wrong.gatewayTransactionId]);
  assert.deepEqual(numbers(r.unrecorded), [open.reference]);
  assert.deepEqual(r.unknown, [{ number: 'NEVER-SEEN', amountMinor: 123_450 }]);
  assert.ok(numbers(r.missing).includes(absent.gatewayTransactionId!) && !numbers(r.missing).includes(right.gatewayTransactionId!));
  assert.ok(r.paidNoEsim.some((x: { id: string }) => x.id === right.orderId));
  assert.equal((await send([['A', 'lots']])).body.error.code, 'bad_amount');
  const support = await kit.staff('Customer Support');
  assert.equal((await support.post('/ops/reconciliation', { method: 'khalti', from: day, to: day, rows: [] })).status, 403);
});
/** Paid, with the eSIM not ordered yet. */
async function refundless(code: Code) { const o = await begin(code); fake.set(o.theirs, PAID[code]); await back(code, { reference: o.reference }); return attempt(o.payment.id); }
test('amounts on statements are read the way people write them', () => {
  assert.deepEqual(['1,500.00', 'Rs. 1500', 'NPR 1,500.5', '-20', '(20.00)', '-Rs 20', 'x', ''].map(readAmount), [150_000, 150_000, 150_050, -2000, -2000, -2000, null, null]);
});

// ── Settings ──
test('settings that could take real money by mistake are refused', async () => {
  const set = (v: Record<string, string>) => loadConfig({ APP_ENV: 'local', ...v }), out = { ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64'), SESSION_SECRET: 's' };
  assert.throws(() => set({ KHALTI_SECRET_KEY: 'x' }), /together/);
  assert.throws(() => set({ ESEWA_ENVIRONMENT: 'sandbox' }), /together/);
  assert.throws(() => set({ ESEWA_PRODUCT_CODE: 'EPAYTEST', ESEWA_SECRET_KEY: 'x', ESEWA_ENVIRONMENT: 'production' }), /EPAYTEST/);
  assert.throws(() => set({ STRIPE_SECRET_KEY: 'pk_test_x' }), /must start/);
  assert.throws(() => set({ ...out, APP_ENV: 'staging', STRIPE_SECRET_KEY: 'sk_test_x' }), /WEBHOOK/);
  assert.throws(() => set({ ...out, APP_ENV: 'production', KHALTI_SECRET_KEY: 'x', KHALTI_ENVIRONMENT: 'production', KHALTI_BASE_URL: 'http://localhost:1' }), /local development/);
  assert.equal(set({ STRIPE_SECRET_KEY: 'sk_live_x' }).stripe!.environment, 'production');
  assert.equal(set({ KHALTI_SECRET_KEY: 'x', KHALTI_ENVIRONMENT: 'sandbox' }).khalti!.baseUrl, 'https://dev.khalti.com');
  // A live key on a developer's computer stops the API from starting.
  const live = loadConfig({ ...process.env, STRIPE_SECRET_KEY: 'sk_live_x' });
  assert.throws(() => new Payments(kit.db, kit.jobs, null!, null!, null!, null!, null!, live, connected(live)), /not allowed/);
});
test('the sandbox check finds nothing wrong here, and notices a wrong amount', async () => {
  const lines: string[] = [], ways = connected(loadConfig({ ...process.env, ...env() }));
  for (const g of ways) assert.equal(await checkGateway(g, (l) => lines.push(l), 'http://localhost:3000'), 0, lines.join('\n'));
  // Pays once, and only when the check asks for it. Paying earlier would break the "nobody has paid" step.
  const khalti = ways[0]!, payWhenAsked = (amount?: number) => (line: string) => {
    lines.push(line);
    if (/^ +Pay /.test(line)) setTimeout(() => { for (const p of fake.payments.values()) if (p.reference.startsWith('CHECK-') && p.status === 'Initiated') fake.set(p.id, 'Completed', amount ? { amount } : {}); }, 10);
  };
  const check = (say: (line: string) => void, refund = false) => checkGateway(khalti, say, 'http://localhost:3000', { wait: true, refund, everyMs: 30, forMs: 10_000 });
  assert.equal(await check(payWhenAsked(), true), 0, lines.join('\n'));
  assert.equal(await check(payWhenAsked(1)), 1, lines.join('\n'));
  assert.match(lines.at(-1)!, /expected 15050, but it says 1 /);
});
