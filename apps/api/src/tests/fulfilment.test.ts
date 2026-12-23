import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Fulfilment } from '../fulfilment/fulfilment.service.ts';
import { signMockWebhook } from '../suppliers/mock.adapter.ts';
import { testKit } from './kit.ts';

const kit = testKit(2);
const esims = (orderId: string) => kit.db.esim.count({ where: { supplierOrder: { item: { orderId } } } });
const attempts = (orderId: string) => kit.db.supplierOrder.findMany({ where: { item: { orderId } }, orderBy: { attempt: 'asc' } });
const webhook = (body: object, signature?: string) => { const raw = JSON.stringify(body); return fetch(`${kit.base}/webhooks/suppliers/mock`, { method: 'POST', body: raw, headers: { 'content-type': 'application/json', 'mock-signature': signature ?? signMockWebhook(raw) } }); };

test('the supplier is down for a while: we try again and then deliver', async () => {
  await kit.supplierWill('maintenance', 'maintenance');
  const o = await kit.delivered();
  assert.equal(await kit.state(o.id), 'paid/queued/not_ready');
  assert.equal((await o.b.ok(o.b.get(`/orders/${o.number}`, { token: o.token }))).stage, 'preparing');
  await kit.later(2); await kit.drain();
  assert.equal(await kit.state(o.id), 'paid/fulfilled/sent');
  assert.deepEqual((await attempts(o.id)).map((a) => a.status), ['rejected', 'rejected', 'fulfilled']);
});

test('the supplier stays down: we stop and tell staff', async () => {
  await kit.supplierWill(...Array(6).fill('maintenance'));
  const o = await kit.delivered();
  await kit.later(8);
  assert.equal(await kit.state(o.id), 'paid/failed/not_ready');
  assert.equal((await attempts(o.id)).length, 6);
  assert.equal(await kit.db.alert.count({ where: { orderId: o.id, kind: 'fulfilment_failed' } }), 1);
});

test('out of stock: the plan is hidden, staff can refund, and nothing more is ordered', async () => {
  await kit.supplierWill('out_of_stock');
  const o = await kit.delivered(), b = kit.browser();
  assert.equal(await kit.state(o.id), 'paid/failed/not_ready');
  assert.equal((await b.get('/packages/india-5gb-30d')).status, 404);
  const support = await kit.staff('Customer Support'), finance = await kit.staff('Finance Manager');
  const refund = await support.ok(support.post(`/ops/orders/${o.id}/refunds`, { reason: 'Sold out' }));
  await finance.ok(finance.post(`/ops/refunds/${refund.id}/decision`, { approve: true, note: 'Agreed' }));
  await kit.drain();
  assert.equal(await kit.state(o.id), 'refunded/cancelled/not_ready');
  await kit.db.supplierPackage.updateMany({ data: { soldOutAt: null } });
});

test('a timeout where the eSIM was made: we find it and never order again', async () => {
  await kit.supplierWill('timeout_created');
  const o = await kit.delivered();
  assert.equal(await kit.state(o.id), 'paid/unknown/not_ready');
  await kit.later(); await kit.drain();
  assert.equal(await kit.state(o.id), 'paid/fulfilled/sent');
  assert.equal((await attempts(o.id)).length, 1);
  assert.equal(await esims(o.id), 1);
});

test('a timeout where nothing was made: a person decides, and only then do we order again', async () => {
  await kit.supplierWill('timeout_lost');
  const o = await kit.delivered();
  await kit.later(10);
  assert.equal(await kit.state(o.id), 'paid/unknown/not_ready', 'searching never leads to a second order');
  assert.equal((await attempts(o.id)).length, 1);
  assert.equal(await kit.db.alert.count({ where: { orderId: o.id, kind: 'order_unknown' } }), 1);

  const ops = await kit.staff('Operations Manager');
  assert.equal((await ops.post(`/ops/orders/${o.id}/retry`)).body.error.code, 'not_failed');
  const refund = await ops.ok(ops.post(`/ops/orders/${o.id}/refunds`, { reason: 'Customer is tired of waiting' }));
  const finance = await kit.staff('Finance Manager');
  assert.equal((await finance.post(`/ops/refunds/${refund.id}/decision`, { approve: true, note: 'ok' })).body.error.code, 'with_supplier', 'no refund while an eSIM may still arrive');
  await finance.ok(finance.post(`/ops/refunds/${refund.id}/decision`, { approve: false, note: 'Settling the order first' }));
  assert.deepEqual(await ops.ok(ops.post(`/ops/orders/${o.id}/confirm-no-supplier-order`, { note: 'Confirmed by email' })), { found: false });
  await ops.ok(ops.post(`/ops/orders/${o.id}/retry`));
  await kit.drain();
  assert.equal(await kit.state(o.id), 'paid/fulfilled/sent');
  assert.equal(await esims(o.id), 1);
});

test('staff say no order exists, but it does: we use it', async () => {
  await kit.supplierWill('timeout_created');
  const o = await kit.delivered(), staff = kit.app.get(Fulfilment);
  const who = await kit.db.staffUser.findFirstOrThrow();
  assert.deepEqual(await staff.confirmNoOrder({ id: who.id, name: who.name } as never, o.id, 'wrong'), { found: true });
  assert.equal(await esims(o.id), 1);
});

test('the worker stops after asking the supplier: the order is searched for, not sent again', async () => {
  const o = await kit.paid(), item = await kit.db.orderItem.findFirstOrThrow({ where: { orderId: o.id } }), sp = await kit.db.supplierPackage.findUniqueOrThrow({ where: { id: item.supplierPackageId } });
  // The state a crash leaves behind: recorded as submitted, no answer saved, job never finished.
  await kit.db.supplierOrder.create({ data: { itemId: item.id, supplierId: sp.supplierId, attempt: 1, ourReference: `${o.number}-F1` } });
  await kit.db.customerOrder.update({ where: { id: o.id }, data: { fulfilmentStatus: 'submitted' } });
  await kit.drain();
  assert.equal(await kit.state(o.id), 'paid/unknown/not_ready');
  assert.equal((await attempts(o.id)).length, 1);
});

test('the same fulfilment job twice at once gives one eSIM', async () => {
  const o = await kit.paid(), item = await kit.db.orderItem.findFirstOrThrow({ where: { orderId: o.id } });
  for (let i = 0; i < 4; i++) await kit.jobs.add(kit.db, 'fulfil', { itemId: item.id, tries: 1 });
  const due = await kit.jobs.claim();
  await Promise.all(due.map((j) => kit.jobs.run(j.id, j.attempts)));
  await kit.later(4);
  assert.equal(await esims(o.id), 1);
  assert.equal((await attempts(o.id)).length, 1);
});

test('the database itself refuses a second live supplier order', async () => {
  const o = await kit.delivered(), [first] = await attempts(o.id);
  await assert.rejects(kit.db.supplierOrder.create({ data: { itemId: first!.itemId, supplierId: first!.supplierId, attempt: 2, ourReference: 'SECOND' } }), { code: 'P2002' });
});

test('no credit: ordering pauses, the order waits, and it is delivered after someone resumes', async () => {
  await kit.supplierWill('no_credit');
  const o = await kit.delivered(), b = kit.browser();
  assert.equal(await kit.state(o.id), 'paid/queued/not_ready');
  assert.equal((await b.post('/quotes', { packageSlug: 'thailand-5gb-30d' })).status, 404, 'nothing is sold that we cannot deliver');
  await kit.later(3);
  assert.equal((await attempts(o.id)).length, 1, 'no orders are sent while paused');
  const ops = await kit.staff('Operations Manager'), [supplier] = await ops.ok(ops.get('/ops/suppliers'));
  await ops.ok(ops.send('PATCH', `/ops/suppliers/${supplier.id}`, { orderingPaused: false, reason: 'Credit added' }));
  await kit.later(); await kit.drain();
  assert.equal(await kit.state(o.id), 'paid/fulfilled/sent');
});

test('installation details missing: the customer waits until they arrive', async () => {
  await kit.supplierWill('no_installation');
  const o = await kit.paid(), [job] = await kit.jobs.claim(1);
  await kit.jobs.run(job!.id, job!.attempts); await kit.later(0);
  const row = await kit.db.customerOrder.findUniqueOrThrow({ where: { id: o.id } });
  if (row.fulfilmentStatus === 'fulfilled') assert.equal(row.deliveryStatus, 'not_ready');
  await kit.later(3);
  assert.equal(await kit.state(o.id), 'paid/fulfilled/sent');
  assert.ok((await o.b.ok(o.b.get(`/orders/${o.number}/esims`, { token: o.token })))[0].installation.activationCode);
});

test('the supplier answers later by webhook, twice', async () => {
  await kit.supplierWill('accepted');
  const o = await kit.delivered();
  assert.equal(await kit.state(o.id), 'paid/submitted/not_ready');
  const event = { event_id: `evt-${o.number}`, type: 'order', reference: `${o.number}-F1` };
  assert.deepEqual((await Promise.all([webhook(event), webhook(event)])).map((r) => r.status), [200, 200]);
  await kit.drain();
  assert.equal(await kit.state(o.id), 'paid/fulfilled/sent');
  assert.equal(await kit.db.webhookEvent.count({ where: { dedupeKey: event.event_id } }), 1);
});
test('a webhook with a wrong signature is refused, and a lost webhook does not matter', async () => {
  assert.equal((await webhook({ event_id: 'forged', type: 'order', reference: 'x' }, 'nope')).status, 401);
  assert.equal((await fetch(`${kit.base}/webhooks/suppliers/mock`, { method: 'HEAD' })).status, 200);
  await kit.supplierWill('accepted');
  const o = await kit.delivered();
  await kit.later(); await kit.drain();
  assert.equal(await kit.state(o.id), 'paid/fulfilled/sent');
});

test('the email fails: staff are told and the QR code still works on the website', async () => {
  const o = await kit.delivered({ email: 'bounce-1@example.com' });
  await kit.later(6);
  assert.equal(await kit.state(o.id), 'paid/fulfilled/send_failed');
  assert.ok(await kit.db.alert.count({ where: { orderId: o.id, kind: 'email_failed' } }));
  assert.equal((await o.b.ok(o.b.get(`/orders/${o.number}/esims`, { token: o.token }))).length, 1);
  assert.equal(await kit.state(o.id), 'paid/fulfilled/delivered');
});

test('three eSIMs in one order', async () => {
  const o = await kit.delivered({ quantity: 3 });
  assert.equal((await o.b.ok(o.b.get(`/orders/${o.number}/esims`, { token: o.token }))).length, 3);
});

test('a top-up adds data to the right eSIM', async () => {
  const o = await kit.delivered(), t = { token: o.token }, [e] = await o.b.ok(o.b.get(`/orders/${o.number}/esims`, t)), at = `/orders/${o.number}/esims/${e.id}`;
  await o.b.ok(o.b.post('/mock/supplier/usage', { iccid: e.iccid, usedMb: 1024 }));
  assert.equal((await o.b.ok(o.b.get(`${at}/usage`, t))).remainingMb, 4096);
  const offers = await o.b.ok(o.b.get(`${at}/top-ups`, t));
  assert.ok(offers.length && offers.every((x: any) => x.destination.slug === 'india' && x.kind === 'topup'));
  assert.equal((await o.b.post(`${at}/top-up-quotes`, { packageSlug: 'japan-3gb-15d-topup' }, t)).body.error.code, 'top_up_not_possible');
  assert.equal((await o.b.post('/quotes', { packageSlug: 'india-3gb-15d-topup' })).status, 404, 'a top-up needs an eSIM');
  const q = await o.b.ok(o.b.post(`${at}/top-up-quotes`, { packageSlug: 'india-3gb-15d-topup' }, t));
  const { checkout } = await import('./kit.ts'), placed = await o.b.ok(o.b.post('/orders', checkout(q.id, o.email), { headers: { 'idempotency-key': crypto.randomUUID() } }));
  const reference = await kit.startPayment({ b: o.b, number: placed.number, token: placed.accessToken });
  await kit.gatewaySays(reference, 'complete'); await kit.comeBack(reference); await kit.drain();
  const view = await o.b.ok(o.b.get(`/orders/${placed.number}`, { token: placed.accessToken }));
  assert.equal(view.stage, 'ready');
  assert.equal(view.topUpFor.order, o.number);
  assert.equal((await o.b.ok(o.b.get(`${at}/usage`, t))).remainingMb, 4096 + 3072);
});

test('an order that is late raises one alert', async () => {
  const o = await kit.paid();
  await kit.db.payment.updateMany({ where: { orderId: o.id }, data: { paidAt: new Date(Date.now() - 11 * 60_000) } });
  await kit.app.get(Fulfilment).watch(); await kit.app.get(Fulfilment).watch();
  assert.equal(await kit.db.alert.count({ where: { orderId: o.id, kind: 'late_order' } }), 1);
});
