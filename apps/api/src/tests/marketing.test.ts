import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { type Browser, checkout, testKit } from './kit.ts';

const kit = testKit(7);
const address = (who: string) => `${who.toLowerCase()}-${randomUUID().slice(0, 8)}@example.com`;
/** A customer with an account, signed in. */
async function customer(who: string, more: object = {}) {
  const b = kit.browser(), email = address(who), { signUpId } = await b.ok(b.post('/auth/register', { name: who, email, password: 'a-good-password', ...more }));
  await kit.drain();
  const code = (await kit.mail(email, /is your SIMrayu code/)).subject.slice(0, 6);
  const { customer: me } = await b.ok(b.post('/auth/verify-email', { signUpId, email, code }));
  return { b, email, me, id: (await kit.db.customer.findUniqueOrThrow({ where: { email } })).id };
}
const sharer = async (who = 'Sharer') => { const c = await customer(who); return { ...c, code: (await c.b.ok(c.b.post('/referrals/mine'))).code as string }; };
const settings = (more: object = {}) => ({ on: true, friendPercent: 10, rewardPercent: 15, holdDays: 30, maxPerYear: 10, validDays: 365, ...more });
const change = async (more: object = {}) => { const m = await kit.staff('Marketing Manager'); return m.ok(m.send('PUT', '/ops/referrals/settings', settings(more))); };
const mine = async (b: Browser) => b.ok(b.get('/referrals/mine'));
const waiting = (orderId: string) => kit.db.outboxJob.findMany({ where: { type: 'referral.reward', status: 'pending', payload: { path: ['orderId'], equals: orderId } } });

test('a friend saves on a first order, and the sharer is thanked only after the refund time', async () => {
  await change();
  const a = await sharer();
  assert.equal((await a.b.ok(a.b.post('/referrals/mine'))).code, a.code, 'asking again gives the same code');
  assert.deepEqual(await a.b.ok(kit.browser().get(`/referrals/${a.code.toLowerCase()}`)), { works: true, percent: 10 });

  const o = await kit.delivered({ email: address('friend'), coupon: a.code });
  assert.ok(o.quote.discountMinor > 0);
  assert.deepEqual([(await mine(a.b)).friends, (await mine(a.b)).rewards], [1, []]);
  const [job] = await waiting(o.id), days = (job!.runAfter.getTime() - Date.now()) / 86_400_000;
  assert.ok(days > 29.9 && days < 30.1);

  await change({ rewardPercent: 5 }); // What was promised when the friend paid still counts.
  await kit.later(2);
  const { rewards: [reward] } = await mine(a.b);
  assert.deepEqual([reward.percent, reward.state], [15, 'ready']);
  assert.match((await kit.mail(a.email, /15% off/)).body, new RegExp(reward.code));
  await kit.db.outboxJob.updateMany({ where: { id: job!.id }, data: { status: 'pending' } });
  await kit.later(2);
  assert.equal((await mine(a.b)).rewards.length, 1, 'a job that runs twice thanks once');

  // The reward is personal and works once.
  const other = await customer('Other'), stolen = await other.b.post('/quotes', { packageSlug: 'india-5gb-30d', coupon: reward.code });
  assert.equal(stolen.body.error.code, 'coupon_refused');
  const g = kit.browser(), q = await g.ok(g.post('/quotes', { packageSlug: 'india-5gb-30d', coupon: reward.code }));
  assert.equal((await g.post('/orders', checkout(q.id, address('thief')), { headers: { 'idempotency-key': randomUUID() } })).body.error.code, 'coupon_refused');
  await kit.paid({ email: a.email, coupon: reward.code });
  assert.equal((await mine(a.b)).rewards[0].state, 'used');
  assert.equal((await kit.browser().post('/quotes', { packageSlug: 'india-5gb-30d', coupon: reward.code })).body.error.code, 'bad_coupon');
});

test('nobody can use their own code, or a friend’s code after a first order', async () => {
  await change();
  const a = await sharer(), refusedFor = async (email: string, coupon = a.code) => { const b = kit.browser(), q = await b.ok(b.post('/quotes', { packageSlug: 'india-5gb-30d', coupon })); return (await b.post('/orders', checkout(q.id, email), { headers: { 'idempotency-key': randomUUID() } })).body.error?.code; };
  assert.equal((await a.b.post('/quotes', { packageSlug: 'india-5gb-30d', coupon: a.code })).body.error.code, 'coupon_refused', 'signed in');
  assert.equal(await refusedFor(a.email), 'coupon_refused', 'as a guest');
  const old = await kit.paid({ email: address('regular') });
  assert.equal(await refusedFor(old.email), 'coupon_refused');

  // Two friends' codes on two unpaid orders: only one of them can be the first.
  const b = await sharer('Second'), email = address('greedy');
  await kit.order({ email, coupon: a.code });
  assert.equal(await refusedFor(email, b.code), 'coupon_refused');
  const both = address('quick'), at = await Promise.all([refusedFor(both, a.code), refusedFor(both, b.code)]);
  assert.deepEqual(at.filter(Boolean), ['coupon_refused'], 'also when both are sent at the same moment');

  // An order that was never paid gives the code back.
  const late = await kit.order({ email: address('late'), coupon: a.code }), ops = await kit.staff('Operations Manager');
  await ops.ok(ops.post(`/ops/orders/${late.id}/cancel`, { note: 'Changed their mind' }));
  assert.equal(await refusedFor(late.email), undefined);

  const esim = await kit.delivered({ email: address('topup') }), { esims } = await esim.b.ok(esim.b.get(`/orders/${esim.number}`, { token: esim.token }));
  const topUp = await esim.b.post(`/orders/${esim.number}/esims/${esims[0].id}/top-up-quotes`, { packageSlug: 'india-5gb-30d-topup', coupon: a.code }, { token: esim.token });
  assert.equal(topUp.body.error.code, 'coupon_refused');
});

test('no thank-you for a refunded order, and none while a refund is being decided', async () => {
  await change();
  const a = await sharer(), o = await kit.delivered({ email: address('unhappy'), coupon: a.code }), finance = await kit.staff('Finance Manager'), support = await kit.staff('Customer Support');
  const { id } = await support.ok(support.post(`/ops/orders/${o.id}/refunds`, { reason: 'The trip was cancelled' }));
  await kit.later();
  assert.deepEqual([(await mine(a.b)).rewards.length, (await waiting(o.id)).length], [0, 1], 'it looks again later');
  await finance.ok(finance.post(`/ops/refunds/${id}/decision`, { approve: true, note: 'Checked' }));
  await kit.later(4);
  assert.equal((await kit.db.customerOrder.findUniqueOrThrow({ where: { id: o.id } })).paymentStatus, 'refunded');
  assert.deepEqual([(await mine(a.b)).rewards.length, (await waiting(o.id)).length], [0, 0]);
});

test('the yearly limit, the switches and a restricted customer', async () => {
  await change({ maxPerYear: 1 });
  const a = await sharer(), marketing = await kit.staff('Marketing Manager');
  await Promise.all([1, 2].map((n) => kit.delivered({ email: address(`friend${n}`), coupon: a.code })));
  await kit.later(2);
  assert.deepEqual([(await mine(a.b)).friends, (await mine(a.b)).rewards.length], [2, 1]);

  await change({ friendPercent: 20 });
  assert.equal((await a.b.ok(a.b.get(`/referrals/${a.code}`))).percent, 20, 'a new discount counts for codes already shared');
  await change({ on: false });
  assert.equal((await kit.browser().post('/quotes', { packageSlug: 'india-5gb-30d', coupon: a.code })).body.error.code, 'bad_coupon');
  assert.deepEqual([(await mine(a.b)).on, (await mine(a.b)).code, (await mine(a.b)).rewards.length], [false, null, 1], 'rewards already earned stay');
  assert.equal((await (await customer('Late')).b.post('/referrals/mine')).body.error.code, 'referrals_off');

  await change();
  const { items } = await marketing.ok(marketing.get(`/ops/referrals/codes?search=${a.code}`));
  assert.deepEqual([items[0].friends, items[0].rewards, items[0].email], [2, 1, undefined], 'marketing does not see addresses here');
  await marketing.ok(marketing.send('PATCH', `/ops/referrals/codes/${items[0].id}`, { active: false, note: 'Shared on a coupon site' }));
  assert.equal((await mine(a.b)).on, false);
  assert.equal((await kit.browser().post('/quotes', { packageSlug: 'india-5gb-30d', coupon: a.code })).body.error.code, 'bad_coupon');
  assert.ok(!(await marketing.ok(marketing.get('/ops/coupons'))).some((c: any) => c.code === a.code), 'friend codes are not mixed with discount codes');

  const b = await sharer('Banned'), ops = await kit.staff('Operations Manager');
  await ops.ok(ops.send('PATCH', `/ops/customers/${b.id}`, { status: 'restricted' }));
  assert.deepEqual(await ops.ok(kit.browser().get(`/referrals/${b.code}`)), { works: false, percent: null });
});

test('offers need a clear yes, every change is kept, and the link in an email can only stop them', async () => {
  const quiet = await customer('Quiet'), keen = await customer('Keen', { marketing: true });
  assert.deepEqual([quiet.me.marketing, keen.me.marketing], [false, true]);
  await keen.b.ok(keen.b.send('PATCH', '/auth/me', { marketing: true }));
  const history = async (customerId: string) => (await kit.db.marketingConsent.findMany({ where: { customerId }, orderBy: { at: 'asc' } })).map((x) => [x.agreed, x.source]);
  assert.deepEqual(await history(keen.id), [[true, 'sign_up']], 'the same answer twice is one record');

  const m = await kit.staff('Marketing Manager'), { id } = await m.ok(m.post('/ops/segments', { name: 'Joined this week', rules: { joinedWithinDays: 7 } }));
  const { people } = await m.ok(m.post(`/ops/segments/${id}/export`)), row = people.find((p: any) => p.email === keen.email);
  assert.ok(row && !people.some((p: any) => p.email === quiet.email));
  const token = row.stop.split('#t=')[1], b = kit.browser();
  await b.ok(b.post('/auth/stop-emails', { token: `${quiet.id}.${token.split('.')[1]}` }), 204);
  await b.ok(b.post('/auth/stop-emails', { token: 'nonsense' }), 204);
  assert.deepEqual(await history(quiet.id), []);
  await b.ok(b.post('/auth/stop-emails', { token }), 204);
  assert.deepEqual(await history(keen.id), [[true, 'sign_up'], [false, 'email_link']]);
  assert.ok(!(await m.ok(m.post(`/ops/segments/${id}/export`))).people.some((p: any) => p.email === keen.email));
});

test('groups find the right people, and downloads are recorded', async () => {
  const m = await kit.staff('Marketing Manager'), db = kit.db;
  const [none, one, two] = [await customer('None', { marketing: true }), await customer('One', { marketing: true }), await customer('Two')];
  const first = await kit.delivered({ email: one.email, browser: one.b });
  await kit.delivered({ browser: two.b, email: two.email }); await kit.delivered({ browser: two.b, email: two.email, plan: 'japan-5gb-30d' });
  const unpaid = await kit.order({ browser: none.b, email: none.email }); assert.ok(unpaid);
  await kit.delivered({ email: address('guest') });
  await db.customerOrder.update({ where: { id: first.id }, data: { createdAt: new Date(Date.now() - 100 * 86_400_000) } });

  const { peopleIn } = await import('../marketing/segments.ts'), who = async (rules: object) => (await db.$queryRaw<{ email: string }[]>`${peopleIn(rules)}`).map((p) => p.email).filter((e) => [none, one, two].some((x) => x.email === e)).sort();
  const set = (...l: { email: string }[]) => l.map((x) => x.email).sort();
  assert.deepEqual(await who({}), set(none, one, two));
  assert.deepEqual(await who({ maxOrders: 0 }), set(none), 'an unpaid order is not an order');
  assert.deepEqual(await who({ minOrders: 1, maxOrders: 1 }), set(one));
  assert.deepEqual(await who({ minOrders: 2 }), set(two));
  assert.deepEqual(await who({ places: ['japan', 'qatar'] }), set(two));
  assert.deepEqual(await who({ places: ['india'] }), set(one, two));
  assert.deepEqual(await who({ quietForDays: 90 }), set(one), 'someone who never bought is not a lost customer');
  assert.deepEqual(await who({ boughtWithinDays: 30 }), set(two));
  await db.customer.update({ where: { id: two.id }, data: { status: 'restricted' } });
  assert.deepEqual(await who({ minOrders: 2 }), []);

  assert.equal((await m.post('/ops/segments', { name: 'Wrong', rules: { minOrders: 3, maxOrders: 1 } })).status, 400);
  const s = await m.ok(m.post('/ops/segments', { name: 'India once', rules: { maxOrders: 1, places: ['india'] } }));
  assert.equal((await m.post('/ops/segments', { name: 'India once', rules: {} })).body.error.code, 'name_taken');
  const n = await m.ok(m.post('/ops/segments/count', { maxOrders: 1, places: ['india'] })), listed = (await m.ok(m.get('/ops/segments'))).find((x: any) => x.id === s.id);
  assert.deepEqual([listed.people, listed.reachable], [n.people, n.reachable]);
  const { people } = await m.ok(m.post(`/ops/segments/${s.id}/export`)), log = await db.auditLog.findFirstOrThrow({ where: { action: 'segment.exported', entityId: s.id } });
  assert.equal((log.after as any).people, people.length);
  assert.ok(!JSON.stringify(log).includes('@example.com'), 'the record does not hold the addresses');
  await m.ok(m.send('DELETE', `/ops/segments/${s.id}`), 204);

  for (const role of ['Customer Support', 'Finance Manager', 'Content Manager']) { const b = await kit.staff(role); for (const path of ['/ops/segments', '/ops/referrals', '/ops/referrals/codes']) assert.equal((await b.get(path)).status, 403, `${role} ${path}`); }
  const boss = await kit.staff('Super Administrator');
  assert.equal((await boss.send('PUT', '/ops/settings/referrals', { value: settings({ on: false }) })).status, 404, 'only its own page changes it');
});
