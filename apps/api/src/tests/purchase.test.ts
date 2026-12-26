import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { Payments } from '../payments/payments.service.ts';
import { checkout, testKit } from './kit.ts';

const kit = testKit(1);
const PLAN = 'india-5gb-30d';

test('a guest buys an eSIM from start to finish', async () => {
  const { b, id, number, token, email, reference } = await kit.paid();
  assert.equal(await kit.state(id), 'paid/queued/not_ready');
  assert.deepEqual(await b.ok(b.get(`/orders/${number}/esims`, { token })), []);
  await kit.drain();
  assert.equal(await kit.state(id), 'paid/fulfilled/sent');
  const view = await b.ok(b.get(`/orders/${number}`, { token }));
  assert.equal(view.stage, 'ready');
  assert.equal(view.environment, 'mock');
  assert.ok(!JSON.stringify(view).includes('cost'), 'customers never see our costs');
  const [esim] = await b.ok(b.get(`/orders/${number}/esims`, { token }));
  assert.match(esim.installation.activationCode, /^LPA:1\$mock\.simrayu\.invalid\$/);
  assert.equal(await kit.state(id), 'paid/fulfilled/delivered');
  assert.match((await kit.mail(email, /ready/)).body, new RegExp(`/orders/${number}#access=`));
  assert.ok(reference.startsWith(number));
  const stored = await kit.db.esimInstallation.findUniqueOrThrow({ where: { esimId: esim.id } });
  assert.ok(!Buffer.from(stored.activationCode).toString('latin1').includes('LPA'), 'the QR data is encrypted in the database');
});

test('a double click makes one order', async () => {
  const b = kit.browser(), quote = await b.ok(b.post('/quotes', { packageSlug: PLAN })), key = randomUUID();
  const send = () => b.post('/orders', checkout(quote.id, 'double@example.com'), { headers: { 'idempotency-key': key } });
  const answers = await Promise.all([send(), send(), send(), send()]);
  assert.deepEqual(answers.map((a) => a.status), [201, 201, 201, 201]);
  assert.equal(new Set(answers.map((a) => a.body.number)).size, 1);
  assert.equal(await kit.db.customerOrder.count({ where: { email: 'double@example.com' } }), 1);
  const other = await b.post('/orders', checkout(quote.id, 'double@example.com'), { headers: { 'idempotency-key': randomUUID() } });
  assert.equal(other.body.error.code, 'quote_used');
  const stolen = await b.post('/orders', checkout(quote.id, 'someone-else@example.com'), { headers: { 'idempotency-key': key } });
  assert.equal(stolen.body.error.code, 'key_reused');
});

test('a gateway that is down for hours does not lose a payment', async (t) => {
  const o = await kit.order(), reference = await kit.startPayment(o), gateway = kit.app.get(Payments).gateway('mock');
  await kit.gatewaySays(reference, 'complete');
  const down = t.mock.method(gateway, 'verify', async () => { throw new TypeError('fetch failed'); });
  const alerts = () => kit.db.alert.findMany({ where: { orderId: o.id, kind: 'gateway_down' } });
  await kit.later(3);
  assert.equal((await alerts()).length, 0, 'a short break bothers nobody');
  await kit.later(9); // More tries than a job gets.
  assert.match(await kit.state(o.id), /^processing/);
  const [a, ...more] = await alerts();
  assert.ok(a!.message.startsWith(o.number) && !a!.resolvedAt && !more.length, 'staff are told once, with the order number');
  down.mock.restore();
  await kit.later(); await kit.drain();
  assert.match(await kit.state(o.id), /^paid\/fulfilled/);
  assert.ok((await alerts())[0]!.resolvedAt, 'the alert closes by itself');
});
test('a gateway that never comes back leaves the decision to a person', async (t) => {
  const o = await kit.order(), reference = await kit.startPayment(o);
  t.mock.method(kit.app.get(Payments).gateway('mock'), 'verify', async () => { throw new TypeError('fetch failed'); });
  await kit.db.payment.updateMany({ where: { merchantReference: reference }, data: { expiresAt: new Date(Date.now() - 25 * 3_600_000) } });
  await kit.later();
  assert.match(await kit.state(o.id), /^review/);
  assert.equal(await kit.db.alert.count({ where: { orderId: o.id, kind: 'payment_review' } }), 1);
});

test('ten callbacks at once give one eSIM', async () => {
  const o = await kit.order(), reference = await kit.startPayment(o);
  await kit.gatewaySays(reference, 'complete');
  await Promise.all(Array.from({ length: 10 }, () => kit.comeBack(reference)));
  await kit.drain(); await kit.later(3);
  assert.equal(await kit.db.esim.count({ where: { supplierOrder: { item: { orderId: o.id } } } }), 1);
  assert.equal(await kit.db.outboxJob.count({ where: { type: 'fulfil', payload: { path: ['itemId'], equals: (await kit.db.orderItem.findFirstOrThrow({ where: { orderId: o.id } })).id } } }), 1);
});

test('coming back from the gateway proves nothing by itself', async () => {
  const o = await kit.order(), reference = await kit.startPayment(o);
  assert.equal((await kit.comeBack(reference)).payment, 'processing');
  await kit.later();
  assert.equal(await kit.state(o.id), 'processing/not_started/not_ready');
});

test('the customer pays and closes the page: the worker finds the payment', async () => {
  const o = await kit.order(), reference = await kit.startPayment(o);
  await kit.later();
  await kit.gatewaySays(reference, 'complete');
  await kit.later(); await kit.drain();
  assert.equal(await kit.state(o.id), 'paid/fulfilled/sent');
});

test('the gateway stops answering, then recovers', async () => {
  const o = await kit.order(), reference = await kit.startPayment(o);
  await kit.gatewaySays(reference, 'down');
  assert.equal((await kit.comeBack(reference)).payment, 'processing');
  await kit.later();
  assert.equal(await kit.state(o.id), 'processing/not_started/not_ready');
  await kit.gatewaySays(reference, 'complete');
  await kit.later(); await kit.drain();
  assert.equal(await kit.state(o.id), 'paid/fulfilled/sent');
});

test('a wrong amount goes to a person and is never fulfilled', async () => {
  const o = await kit.order(), reference = await kit.startPayment(o);
  await kit.gatewaySays(reference, 'wrong_amount');
  await kit.comeBack(reference); await kit.later(3);
  assert.equal(await kit.state(o.id), 'review/not_started/not_ready');
  assert.equal(await kit.db.alert.count({ where: { orderId: o.id, kind: 'payment_review' } }), 1);
});

for (const [outcome, status] of [['failed', 'failed'], ['cancelled', 'cancelled'], ['expired', 'failed']] as const) test(`a payment that is ${outcome} can be tried again`, async () => {
  const o = await kit.order(), first = await kit.startPayment(o);
  await kit.gatewaySays(first, outcome); await kit.comeBack(first);
  assert.equal(await kit.state(o.id), `${status}/not_started/not_ready`);
  const second = await kit.startPayment(o);
  await kit.gatewaySays(second, 'complete'); await kit.comeBack(second); await kit.drain();
  assert.equal(await kit.state(o.id), 'paid/fulfilled/sent');
});

test('paying twice gives one eSIM and one refund request', async () => {
  const o = await kit.order(), first = await kit.startPayment(o), second = await kit.startPayment(o);
  await kit.gatewaySays(first, 'complete'); await kit.gatewaySays(second, 'complete');
  await Promise.all([kit.comeBack(first), kit.comeBack(second)]);
  await kit.drain();
  const payments = await kit.db.payment.findMany({ where: { orderId: o.id } });
  assert.deepEqual(payments.map((p) => p.status).sort(), ['duplicate', 'paid']);
  assert.equal(await kit.db.esim.count({ where: { supplierOrder: { item: { orderId: o.id } } } }), 1);
  const refunds = await kit.db.refund.findMany({ where: { orderId: o.id } });
  assert.deepEqual(refunds.map((r) => [r.status, r.amountMinor, r.paymentId]), [['requested', payments[0]!.amountMinor, payments.find((p) => p.status === 'duplicate')!.id]]);
  const finance = await kit.staff('Finance Manager');
  await finance.ok(finance.post(`/ops/refunds/${refunds[0]!.id}/decision`, { approve: true, note: 'Paid twice' }));
  await kit.drain();
  assert.equal((await kit.db.refund.findUniqueOrThrow({ where: { id: refunds[0]!.id } })).status, 'completed');
  assert.equal(await kit.state(o.id), 'paid/fulfilled/sent', 'refunding the second payment leaves the order alone');
});

test('one failed attempt does not close an order while another is still open', async () => {
  const o = await kit.order(), first = await kit.startPayment(o), second = await kit.startPayment(o);
  await kit.gatewaySays(first, 'failed'); await kit.comeBack(first);
  assert.equal(await kit.state(o.id), 'processing/not_started/not_ready');
  await kit.gatewaySays(second, 'complete'); await kit.comeBack(second);
  assert.equal(await kit.state(o.id), 'paid/queued/not_ready');
});

test('money that arrives after an order was closed goes to a person', async () => {
  const o = await kit.order(), reference = await kit.startPayment(o);
  await kit.gatewaySays(reference, 'cancelled'); await kit.comeBack(reference);
  await kit.gatewaySays(reference, 'complete'); await kit.comeBack(reference); await kit.drain();
  assert.equal(await kit.state(o.id), 'review/not_started/not_ready');
});

test('a transaction that already paid for one order cannot pay for another', async () => {
  const a = await kit.paid(), o = await kit.order(), reference = await kit.startPayment(o);
  const stolen = (await kit.db.mockState.findUniqueOrThrow({ where: { key: `pay:${a.reference}` } })).value as object;
  await kit.db.mockState.update({ where: { key: `pay:${reference}` }, data: { value: stolen } });
  await kit.comeBack(reference); await kit.drain();
  assert.equal(await kit.state(o.id), 'review/not_started/not_ready');
});

test('the price is held for 15 minutes even if prices change', async () => {
  const b = kit.browser(), q = await b.ok(b.post('/quotes', { packageSlug: PLAN }));
  const p = await kit.db.package.findUniqueOrThrow({ where: { slug: PLAN } });
  await kit.db.packagePrice.update({ where: { packageId_currency: { packageId: p.id, currency: 'NPR' } }, data: { amountMinor: q.totalMinor + 5000 } });
  const placed = await b.ok(b.post('/orders', checkout(q.id, 'held@example.com'), { headers: { 'idempotency-key': randomUUID() } }));
  assert.equal((await b.ok(b.get(`/orders/${placed.number}`, { token: placed.accessToken }))).totalMinor, q.totalMinor);
  await kit.db.packagePrice.update({ where: { packageId_currency: { packageId: p.id, currency: 'NPR' } }, data: { amountMinor: q.totalMinor } });
});

test('an old quote cannot be ordered or paid', async () => {
  const b = kit.browser(), q = await b.ok(b.post('/quotes', { packageSlug: PLAN }));
  await kit.db.quote.update({ where: { id: q.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
  assert.equal((await b.post('/orders', checkout(q.id, 'late@example.com'), { headers: { 'idempotency-key': randomUUID() } })).body.error.code, 'quote_expired');
  const o = await kit.order();
  await kit.db.customerOrder.update({ where: { id: o.id }, data: { quoteExpiresAt: new Date(Date.now() - 1000) } });
  assert.equal((await o.b.post(`/orders/${o.number}/payments`, { method: 'mock' }, { token: o.token })).body.error.code, 'quote_expired');
});

test('a payment confirmed after the quote ended is still accepted', async () => {
  const o = await kit.order(), reference = await kit.startPayment(o);
  await kit.db.customerOrder.update({ where: { id: o.id }, data: { quoteExpiresAt: new Date(Date.now() - 1000) } });
  await kit.gatewaySays(reference, 'complete');
  assert.equal((await kit.comeBack(reference)).payment, 'paid');
});

test('an unpaid order closes after a day and gives its coupon back', async () => {
  const o = await kit.order({ coupon: 'firsttrip' });
  assert.ok(o.quote.discountMinor > 0);
  await kit.db.outboxJob.updateMany({ where: { type: 'order.expire', payload: { path: ['orderId'], equals: o.id } }, data: { runAfter: new Date() } });
  await kit.drain();
  assert.equal(await kit.state(o.id), 'expired/not_started/not_ready');
  assert.equal((await kit.db.couponRedemption.findUniqueOrThrow({ where: { orderId: o.id } })).status, 'released');
});

test('two people cannot both take the last use of a coupon', async () => {
  await kit.db.coupon.create({ data: { code: 'LASTONE', percent: 5, startsAt: new Date(0), endsAt: new Date(Date.now() + 86_400_000), maxUses: 1 } });
  const b = kit.browser(), quotes = await Promise.all([1, 2, 3].map(() => b.ok(b.post('/quotes', { packageSlug: PLAN, coupon: 'LASTONE' }))));
  const answers = await Promise.all(quotes.map((q, i) => b.post('/orders', checkout(q.id, `race${i}@example.com`), { headers: { 'idempotency-key': randomUUID() } })));
  assert.deepEqual(answers.map((a) => a.status).sort(), [201, 409, 409]);
});
test('wrong, scheduled, ended and other-destination coupons are refused alike', async () => {
  const b = kit.browser();
  for (const coupon of ['NOPE', 'LOSAR15', 'DASHAIN', 'GULF5']) assert.equal((await b.post('/quotes', { packageSlug: PLAN, coupon })).body.error.code, 'bad_coupon', coupon);
});

test('checkout says what is missing', async () => {
  const b = kit.browser(), q = await b.ok(b.post('/quotes', { packageSlug: PLAN }));
  const r = await b.post('/orders', { quoteId: q.id, name: 'A', email: 'nope', phone: '12', phoneSupportsEsim: false, acceptsTerms: false }, { headers: { 'idempotency-key': randomUUID() } });
  assert.equal(r.status, 400);
  assert.deepEqual(Object.keys(r.body.error.fields).sort(), ['acceptsTerms', 'email', 'name', 'phone', 'phoneSupportsEsim']);
  assert.equal((await b.post('/orders', checkout(q.id, 'x@example.com'))).body.error.code, 'no_idempotency_key');
});

test('payment methods are only shown when they are turned on and can charge the currency', async () => {
  const b = kit.browser(), codes = async (c: string) => (await b.ok(b.get(`/payment-methods?currency=${c}`))).map((m: { code: string }) => m.code);
  assert.deepEqual(await codes('NPR'), ['mock', 'bank_transfer']);
  assert.deepEqual(await codes('USD'), ['mock']);
  const o = await kit.order();
  for (const method of ['stripe', 'paypal', 'khalti']) assert.equal((await o.b.post(`/orders/${o.number}/payments`, { method }, { token: o.token })).body.error.code, 'bad_method');
});

test('Reloading the bank-transfer page keeps the same reference', async () => {
  const o = await kit.order(), first = await kit.startPayment(o, 'bank_transfer');
  assert.equal(await kit.startPayment(o, 'bank_transfer'), first);
  assert.equal(await kit.db.payment.count({ where: { orderId: o.id } }), 1);
});

test('The test payment page can be used from a browser, and leads back to the website', async () => {
  const o = await kit.order(), reference = await kit.startPayment(o), page = await o.b.get(`/mock/pay/${reference}`);
  assert.match(page.body, /No money moves/);
  const r = await o.b.get(`/mock/pay/${reference}/choose?outcome=complete&supplier=accepted`);
  assert.equal(r.status, 303);
  assert.equal(r.headers.get('location'), `http://localhost:3000/pay/${o.number}?method=mock&reference=${reference}`);
  await kit.comeBack(reference);
  await kit.drain();
  assert.equal(await kit.state(o.id), 'paid/submitted/not_ready');
});

test('An order names its eSIMs only to someone who may open them, and naming them is not delivery', async () => {
  const o = await kit.delivered();
  const full = await o.b.ok(o.b.get(`/orders/${o.number}`, { token: o.token }));
  assert.equal(full.esims.length, 1);
  await o.b.ok(o.b.get(`/orders/${o.number}/esims/${full.esims[0].id}/usage`, { token: o.token }));
  assert.doesNotMatch(await kit.state(o.id), /delivered$/);
  const token = /#access=(\S+)/.exec((await kit.mail(o.email, /Your eSIM is ready/)).body)![1]!;
  assert.equal((await o.b.ok(o.b.get(`/orders/${o.number}`, { token }))).esims, undefined);
});

test('The test inbox shows emails safely', async () => {
  const b = kit.browser();
  await b.ok(b.post('/auth/register', { name: '<b>Mallory</b>', email: 'inbox@example.com', password: 'a-long-password' }));
  await kit.drain();
  const { body } = await b.get('/mock/inbox?to=inbox@example.com');
  assert.match(body, /is your SIMrayu code/);
  assert.doesNotMatch(body, /<b>Mallory/);
  const designed = await b.get(`/mock/inbox/${/inbox\/([\w-]+)/.exec(body)![1]}`);
  assert.match(designed.body, /data:image\/png;base64/);
  assert.doesNotMatch(designed.body, /<b>Mallory/);
});
