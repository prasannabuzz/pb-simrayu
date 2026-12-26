import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AGREEMENT } from '../feedback/feedback.service.ts';
import { testKit } from './kit.ts';

const kit = testKit(10), DAY = 86_400_000;
type Bought = Awaited<ReturnType<typeof kit.order>>;
const give = (o: Bought, body: object) => o.b.post(`/orders/${o.number}/feedback`, body, { token: o.token });
const form = (o: Bought) => o.b.ok(o.b.get(`/orders/${o.number}/feedback`, { token: o.token }));
const said = 'Worked from the airport to the hotel.';

test('feedback is private unless the customer ticks the box', async () => {
  const content = await kit.staff('Content Manager'), waiting = async () => (await content.ok(content.get('/cms/testimonials'))).items;
  const o = await kit.delivered();
  assert.deepEqual(await form(o), { state: 'open', place: 'India', agreement: AGREEMENT });
  assert.ok((await give(o, { text: said })).body.error.fields.rating, 'stars are needed');
  assert.equal((await give(o, { rating: 6 })).status, 400);
  await o.b.ok(give(o, { rating: 2, text: 'Slow in the hills. Call me on 98000.' }));
  assert.equal((await waiting()).length, 0);
  assert.equal((await form(o)).state, 'sent');
  assert.equal((await give(o, { rating: 5 })).body.error.code, 'already_sent');

  const shared = await kit.delivered();
  assert.deepEqual(Object.keys((await give(shared, { rating: 5, text: 'Good', share: true })).body.error.fields).sort(), ['name', 'text']);
  assert.equal(await kit.db.feedback.count(), 1, 'a refused form saves nothing');
  await shared.b.ok(give(shared, { rating: 5, text: said, share: true, name: 'Maya S.' }));
  const [t] = await waiting();
  assert.deepEqual([t.order, t.text, t.name, t.addedBy, t.publishedAt], [shared.number, said, 'Maya S.', 'the customer', null], 'it waits for a person');
  assert.ok(t.permission.includes(AGREEMENT), 'the words they agreed to are kept');

  const page = await content.ok(content.get('/cms/feedback'));
  assert.deepEqual([page.total, ...page.items.map((x: any) => [x.rating, x.testimonial])], [2, [5, 'waiting'], [2, null]]);
  assert.equal((await content.ok(content.get('/cms/feedback?rating=2'))).total, 1);
  assert.deepEqual(await content.ok(content.get('/cms/feedback/summary')), { count: 2, average: 3.5 });
  assert.equal((await kit.browser().get('/cms/feedback')).status, 401);

  await content.ok(content.send('DELETE', `/cms/testimonials/${t.id}`));
  assert.equal((await kit.db.feedback.findUniqueOrThrow({ where: { orderId: shared.id } })).text, '', 'removing the testimonial removes the words everywhere');
  // Staff add other words for the first order. What the customer said in private stays private, and stays.
  const { id } = await content.ok(content.post('/cms/testimonials', { orderNumber: o.number, text: 'Something they wrote by email.', name: 'Asha', permission: 'Email', agreed: true }));
  assert.equal((await content.ok(content.get('/cms/feedback?rating=2'))).items[0].testimonial, null);
  await content.ok(content.send('DELETE', `/cms/testimonials/${id}`));
  assert.match((await kit.db.feedback.findUniqueOrThrow({ where: { orderId: o.id } })).text, /Slow in the hills/);
  assert.ok(!JSON.stringify(await kit.db.auditLog.findMany({ where: { entity: 'testimonial' } })).includes('Maya'));
});

test('only the buyer of a delivered eSIM can rate it, and two clicks count once', async () => {
  const unpaid = await kit.order(), o = await kit.delivered(), stranger = kit.browser();
  assert.equal((await form(unpaid)).state, 'closed');
  assert.equal((await give(unpaid, { rating: 5 })).body.error.code, 'not_open');
  assert.equal((await stranger.get(`/orders/${o.number}/feedback`)).status, 404);
  assert.equal((await stranger.post(`/orders/${o.number}/feedback`, { rating: 1 })).status, 404);
  assert.deepEqual((await Promise.all([give(o, { rating: 5 }), give(o, { rating: 5 })])).map((r) => r.status).sort(), [204, 409]);
});

test('the email comes once, after the plan has ended', async () => {
  const email = 'back.home@example.com', o = await kit.delivered({ email }), asked = (to = email) => kit.db.notification.count({ where: { template: 'feedback_ask', recipient: to } });
  const esim = await kit.db.esim.findFirstOrThrow({ where: { supplierOrder: { item: { orderId: o.id } } } }), b = kit.browser();
  const wait = async () => { await kit.db.esimUsage.updateMany({ data: { at: new Date(Date.now() - DAY) } }); await kit.db.outboxJob.updateMany({ where: { type: 'feedback.ask', status: 'pending' }, data: { runAfter: new Date() } }); await kit.drain(); };
  const [job] = await kit.db.outboxJob.findMany({ where: { dedupeKey: `feedback:${o.id}` } });
  assert.ok(job!.runAfter.getTime() > Date.now() + 29 * DAY, 'not before a 30-day plan can be over');
  await wait();
  assert.equal(await asked(), 0, 'never used, so the trip has not started');
  await b.ok(b.post('/mock/supplier/usage', { iccid: esim.iccid, usedMb: 100 }));
  await wait();
  assert.equal(await asked(), 0, 'still in use');
  await kit.db.esimUsage.updateMany({ where: { esimId: esim.id, status: 'active' }, data: { at: new Date(Date.now() - 31 * DAY) } });
  await kit.db.outboxJob.updateMany({ where: { type: 'feedback.ask', status: 'pending' }, data: { runAfter: new Date() } });
  await kit.drain();
  assert.equal(await asked(), 1);
  const mail = await kit.mail(email, /How was your eSIM for India/), [, token] = mail.body.match(new RegExp(`/feedback/${o.number}#access=(\\S+)`))!;
  await b.ok(b.post(`/orders/${o.number}/feedback`, { rating: 4 }, { token }));

  // Another trip soon after: they were asked a short time ago.
  const next = await kit.delivered({ email }), other = await kit.db.esim.findFirstOrThrow({ where: { supplierOrder: { item: { orderId: next.id } } } });
  await kit.db.esimUsage.create({ data: { esimId: other.id, status: 'expired', unlimited: false } });
  await kit.db.outboxJob.updateMany({ where: { dedupeKey: `feedback:${next.id}` }, data: { runAfter: new Date() } });
  await kit.drain();
  assert.equal(await asked(), 1);
  assert.equal(await kit.db.outboxJob.count({ where: { type: 'feedback.ask', status: 'pending', payload: { path: ['orderId'], equals: next.id } } }), 0, 'and it stops looking');
});

test('staff can switch the email off', async () => {
  const finance = await kit.staff('Finance Manager'), o = await kit.delivered({ email: 'quiet@example.com' });
  await finance.ok(finance.send('PUT', '/ops/settings/feedback', { value: { emails: false } }));
  const esim = await kit.db.esim.findFirstOrThrow({ where: { supplierOrder: { item: { orderId: o.id } } } });
  await kit.db.esimUsage.create({ data: { esimId: esim.id, status: 'expired', unlimited: false } });
  await kit.db.outboxJob.updateMany({ where: { dedupeKey: `feedback:${o.id}` }, data: { runAfter: new Date() } });
  await kit.drain();
  assert.equal(await kit.db.notification.count({ where: { template: 'feedback_ask', recipient: 'quiet@example.com' } }), 0);
});
