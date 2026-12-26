import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LOCAL_PASSWORD } from '../seed-data.ts';
import { testKit } from './kit.ts';

const kit = testKit(8);
const today = () => new Date(Date.now() + 345 * 60_000).toISOString().slice(0, 10); // the date in Nepal
const message = (email: string, more: object = {}) => ({ topic: 'A payment', email, message: 'I paid but I see nothing', ...more });

test('a message from the website becomes a ticket, and the conversation stays in one place', async () => {
  const o = await kit.order(), b = kit.browser(), support = await kit.staff('Customer Support');
  const { number } = await b.ok(b.post('/support', message(o.email, { orderNumber: o.number })), 202);
  await kit.drain();
  assert.match((await kit.mail(o.email, /We have your message/)).body, new RegExp(number));

  const { items } = await support.ok(support.get(`/ops/tickets?search=${number}`)), t = items[0];
  assert.deepEqual([t.status, t.orderId], ['open', o.id]);
  await support.ok(support.post(`/ops/tickets/${t.id}/notes`, { text: 'Looks like the bank is slow' }));
  await support.ok(support.post(`/ops/tickets/${t.id}/replies`, { text: 'We are checking.\n\nPlease wait.' }));
  await kit.drain();
  const mail = await kit.mail(o.email, /SIMrayu support/);
  assert.ok(mail.body.includes('We are checking.') && !mail.body.includes('bank is slow'), 'notes are never sent');

  assert.equal((await b.ok(b.post('/support', message(o.email, { ticket: number })))).number, number);
  const one = await support.ok(support.get(`/ops/tickets/${t.id}`));
  assert.deepEqual([one.status, one.staffName, one.messages.map((m: any) => m.kind)], ['open', 'Demo Support', ['customer', 'note', 'reply', 'customer']]);
  await support.ok(support.send('PATCH', `/ops/tickets/${t.id}`, { status: 'resolved' }));
  assert.equal((await support.ok(support.get('/ops/tickets?status=open&search=' + number))).total, 0);

  const ops = await kit.staff('Operations Manager');
  assert.equal((await ops.send('PATCH', `/ops/tickets/${t.id}`, { mine: true })).body.error.code, 'taken');
});
test('a stranger learns nothing from the contact form, and cannot use it to fill an inbox', async () => {
  const o = await kit.order(), b = kit.browser(), support = await kit.staff('Customer Support');
  const { number } = await b.ok(b.post('/support', message('stranger@example.com', { orderNumber: o.number })));
  const { items } = await support.ok(support.get(`/ops/tickets?search=${number}`));
  assert.deepEqual([items[0].orderId, items[0].orderNumber], [null, o.number], 'staff see what was typed, but no link to the order');
  const theirs = await b.ok(b.post('/support', message(o.email)));
  assert.notEqual((await b.ok(b.post('/support', message('stranger@example.com', { ticket: theirs.number })))).number, theirs.number);
  for (let i = 0; i < 3; i++) await b.ok(b.post('/support', message('stranger@example.com')));
  assert.equal((await b.post('/support', message('stranger@example.com'))).status, 429);
  const content = await kit.staff('Content Manager');
  assert.equal((await content.get('/ops/tickets')).status, 403);
});

test('sales reports add up, use days in Nepal and hide costs from roles without them', async () => {
  const boss = await kit.staff('Super Administrator'), finance = await kit.staff('Finance Manager'), report = (q = `from=${today()}&to=${today()}`) => finance.ok(finance.get(`/ops/reports/sales?${q}`));
  const before = await report(), o = await kit.delivered({ quantity: 2 }), waiting = await kit.order();
  const after = await report(), paid = await kit.db.payment.findFirstOrThrow({ where: { orderId: o.id } }), item = await kit.db.orderItem.findFirstOrThrow({ where: { orderId: o.id }, include: { order: true } });
  assert.equal(after.orders, before.orders + 1);
  assert.equal(after.receivedMinor - before.receivedMinor, paid.receivedMinor);
  assert.equal(after.costMinor - before.costMinor, Math.round(Number(item.costSnapshot) * 2 * Number(item.order.fxRateSnapshot) * 100));
  assert.equal(after.leftMinor, after.receivedMinor - after.feesMinor - after.refundedMinor - after.costMinor);
  assert.equal(after.testOrders, after.orders);
  assert.equal(after.places.find((p: any) => p.name === 'India').orders, after.orders);

  // 23:50 on 3 March in Nepal is still 3 March, although it is 18:05 UTC. Ten minutes later is 4 March.
  await kit.db.payment.update({ where: { id: paid.id }, data: { paidAt: new Date('2026-03-03T18:05:00Z') } });
  const march = await report('from=2026-03-02&to=2026-03-04');
  assert.deepEqual(march.days.map((d: any) => [d.day, d.orders]), [['2026-03-02', 0], ['2026-03-03', 1], ['2026-03-04', 0]]);
  await kit.db.payment.update({ where: { id: paid.id }, data: { paidAt: new Date('2026-03-03T18:15:00Z') } });
  assert.equal((await report('from=2026-03-04&to=2026-03-04')).orders, 1);

  assert.equal((await finance.get('/ops/reports/sales?from=2024-01-01&to=2026-01-01')).body.error.code, 'bad_period');
  assert.equal((await finance.get('/ops/reports/sales?from=2026-02-31&to=2026-03-02')).status, 400);
  assert.equal((await (await kit.staff('Customer Support')).get(`/ops/reports/sales?from=${today()}&to=${today()}`)).status, 403);
  const role = await boss.ok(boss.get('/staff/roles')), staff = role.roles.find((r: any) => r.name === 'Finance Staff');
  await boss.ok(boss.send('PUT', `/staff/roles/${staff.id}`, { name: staff.name, permissions: staff.permissions.filter((p: string) => p !== 'costs.view') }));
  const limited = await kit.staff('Finance Staff'), r = await limited.ok(limited.get(`/ops/reports/sales?from=${today()}&to=${today()}`));
  assert.ok(!('costMinor' in r) && !('leftMinor' in r));
  assert.ok((await finance.ok(finance.get(`/ops/payments?search=${waiting.number}`))).total === 0 && (await finance.ok(finance.get(`/ops/payments?search=${o.number}`))).total === 1);
});

test('staff can cancel an unpaid order, but not one with money on its way', async () => {
  const support = await kit.staff('Operations Manager'), cancel = (id: string) => support.post(`/ops/orders/${id}/cancel`, { note: 'The customer asked' });
  const o = await kit.order({ coupon: 'FIRSTTRIP' });
  await support.ok(cancel(o.id));
  assert.equal(await kit.state(o.id), 'expired/not_started/not_ready');
  assert.equal((await kit.db.couponRedemption.findUniqueOrThrow({ where: { orderId: o.id } })).status, 'released');
  assert.equal((await o.b.post(`/orders/${o.number}/payments`, { method: 'mock' }, { token: o.token })).body.error.code, 'not_payable');
  const paying = await kit.order(); await kit.startPayment(paying);
  assert.equal((await cancel(paying.id)).body.error.code, 'payment_open');
  assert.equal((await cancel((await kit.paid()).id)).body.error.code, 'not_unpaid');
});
test('orders can be sorted and filtered by the way they were paid', async () => {
  const ops = await kit.staff('Operations Manager');
  await kit.paid(); await kit.order({ plan: 'japan-5gb-30d' });
  const totals = (await ops.ok(ops.get('/ops/orders?sort=highest&size=100'))).items.map((x: any) => x.totalMinor);
  assert.deepEqual(totals, [...totals].sort((a, b) => b - a));
  const mock = (await ops.ok(ops.get('/ops/orders?method=mock'))).items;
  assert.ok(mock.length && mock.every((x: any) => x.method === 'mock'));
});

test('the website’s own words start in the CMS, and policies wait for a lawyer', async () => {
  const cms = await kit.staff('Content Manager'), b = kit.browser(), home = await b.ok(b.get('/content/banner/home'));
  assert.ok(home.title && home.body.split('\n').includes('questions'));
  assert.equal((await b.ok(b.get('/content/blog'))).length, 3);
  assert.deepEqual(await b.ok(b.get('/content/policy')), []);
  const refunds = (await cms.ok(cms.get('/cms/entries?type=policy'))).find((e: any) => e.slug === 'refunds');
  assert.equal((await cms.post(`/cms/revisions/${refunds.revisionId}/publish`)).body.error.code, 'approval_needed');
  assert.equal((await cms.post(`/cms/revisions/${refunds.revisionId}/schedule`, { publishAt: new Date(Date.now() + 60_000).toISOString() })).body.error.code, 'approval_needed');
  await cms.ok(cms.post(`/cms/revisions/${refunds.revisionId}/publish`, { approvedBy: 'Sample Lawyer' }));
  assert.equal((await b.ok(b.get('/content/policy/refunds'))).title, 'Refund policy');
  // The approval belongs to that version only.
  const next = await cms.ok(cms.post(`/cms/entries/${refunds.id}/revisions`, { title: 'Refund policy', body: 'Changed' }));
  assert.equal((await cms.post(`/cms/revisions/${next.id}/publish`)).body.error.code, 'approval_needed');
});
test('questions keep their order, and destination words change without touching the shop', async () => {
  const cms = await kit.staff('Content Manager'), marketing = await kit.staff('Marketing Manager'), b = kit.browser(), list = async () => (await b.ok(b.get('/content/faq'))) as { title: string; body: string }[];
  const first = await list(); assert.ok(first.length === 6 && first[0]!.title === 'What is an eSIM?' && first[0]!.body);
  const ids = (await cms.ok(cms.get('/cms/entries?type=faq'))).sort((x: any, y: any) => y.position - x.position).map((x: any) => x.id);
  assert.equal((await marketing.post('/cms/faqs/order', { ids })).status, 403);
  await cms.ok(cms.post('/cms/faqs/order', { ids }));
  assert.deepEqual((await list()).map((f) => f.title), first.map((f) => f.title).reverse());

  const india = (await cms.ok(cms.get('/cms/destinations'))).find((d: any) => d.slug === 'india');
  assert.ok(!('packages' in india));
  await cms.ok(cms.send('PATCH', `/cms/destinations/${india.id}`, { note: 'Across the border.', seoTitle: 'India eSIM', seoText: '' }));
  const page = await b.ok(b.get('/destinations/india'));
  assert.deepEqual([page.note, page.seoTitle, page.seoText], ['Across the border.', 'India eSIM', null]);
});

test('staff can change their own password, which signs them out elsewhere', async () => {
  const marketing = await kit.staff('Marketing Manager'), email = 'marketing@example.com', next = 'another sample passphrase';
  assert.equal((await marketing.post('/staff/password', { current: 'wrong', password: next })).body.error.code, 'bad_password');
  await marketing.ok(marketing.post('/staff/password', { current: LOCAL_PASSWORD, password: next }));
  assert.equal((await marketing.ok(marketing.get('/staff/me'))).environment, 'test');
  const b = kit.browser(), login = (password: string) => b.post('/staff/login', { email, password }, { headers: { origin: 'http://localhost:3001' } });
  assert.equal((await login(LOCAL_PASSWORD)).body.error.code, 'bad_login');
  assert.equal((await login(next)).body.error.code, 'code_required');
});

test('a price change can be tried before it is saved', async () => {
  const finance = await kit.staff('Finance Manager'), now = await finance.ok(finance.get('/ops/pricing-rules')), markupPercent = String(Number(now.find((r: any) => r.scope === 'global').markupPercent));
  const same = await finance.ok(finance.post('/ops/pricing-preview', { markupPercent }));
  assert.deepEqual([same.changed, same.checked], [0, await kit.db.package.count()]);
  const more = await finance.ok(finance.post('/ops/pricing-preview', { markupPercent: '90' }));
  assert.ok(more.changed > 50 && more.items.every((i: any) => i.nprMinor >= i.nowMinor));
  assert.equal((await finance.ok(finance.post('/ops/pricing-preview', { markupPercent }))).changed, 0, 'nothing was saved');
  assert.equal((await (await kit.staff('Customer Support')).post('/ops/pricing-preview', { markupPercent })).status, 403);
});

test('a forgotten password: an administrator sets a new one, and the old one and old sessions stop working', async () => {
  const admin = await kit.staff('Super Administrator'), support = await kit.staff('Customer Support'), first = 'first-password-1', second = 'second-password-2';
  const { roles } = await admin.ok(admin.get('/staff/roles')), role = roles.find((r: { name: string }) => r.name === 'Customer Support').id;
  const person = await admin.ok(admin.post('/staff/users', { name: 'Forgetful', email: 'forgetful@example.com', password: first, roleIds: [role] }));
  const login = (password: string) => { const b = kit.browser(); b.origin = 'http://localhost:3001'; return { b, r: b.post('/staff/login', { email: 'forgetful@example.com', password }) }; };
  const old = login(first); await old.b.ok(old.r);
  assert.equal((await support.post(`/staff/users/${person.id}/reset-password`, { password: second })).status, 403);
  assert.equal((await admin.post(`/staff/users/${person.id}/reset-password`, { password: 'short' })).status, 400);
  await admin.ok(admin.post(`/staff/users/${person.id}/reset-password`, { password: second }), 204);
  assert.equal((await old.b.get('/staff/me')).status, 401);
  assert.equal((await login(first).r).status, 401);
  assert.equal((await login(second).r).status, 200);
  const me = await admin.ok(admin.get('/staff/me'));
  assert.equal((await admin.post(`/staff/users/${me.id}/reset-password`, { password: second })).status, 400);
});

test('testimonials come from delivered orders, and stay hidden until three are approved', async () => {
  const marketing = await kit.staff('Marketing Manager'), cms = await kit.staff('Content Manager'), b = kit.browser(), shown = async () => b.ok(b.get('/testimonials'));
  const said = (orderNumber: string, more: object = {}) => ({ orderNumber, text: 'It worked as soon as we landed in Delhi.', name: 'Asha', permission: 'Support message 1', agreed: true, ...more });
  const add = (n: string, more?: object) => marketing.post('/cms/testimonials', said(n, more)), waiting = await kit.order(), o = await kit.delivered();
  assert.equal((await add('SR-NOTREAL')).body.error.code, 'no_order');
  assert.equal((await add(waiting.number)).body.error.code, 'not_delivered');
  assert.ok((await add(o.number, { agreed: false })).body.error.fields.agreed);
  assert.equal((await (await kit.staff('Customer Support')).post('/cms/testimonials', said(o.number))).status, 403);
  const ids = [(await marketing.ok(add(o.number.toLowerCase()))).id];
  assert.equal((await add(o.number)).body.error.code, 'order_used');
  for (let i = 0; i < 2; i++) ids.push((await marketing.ok(add((await kit.delivered()).number))).id);

  assert.equal((await marketing.post(`/cms/testimonials/${ids[0]}/publish`)).status, 403);
  for (const id of ids) { assert.deepEqual(await shown(), []); await cms.ok(cms.post(`/cms/testimonials/${id}/publish`)); }
  const live = await shown();
  assert.deepEqual(live.map((t: any) => t.id), [...ids].reverse(), 'newest first');
  assert.deepEqual(live[2], { id: ids[0], text: 'It worked as soon as we landed in Delhi.', name: 'Asha', place: 'India' }, 'no order number and no permission note');
  assert.equal((await cms.post(`/cms/testimonials/${ids[0]}/publish`)).body.error.code, 'wrong_state');
  assert.equal((await cms.ok(cms.get('/cms/testimonials'))).onHomepage, true);

  assert.equal((await marketing.send('DELETE', `/cms/testimonials/${ids[0]}`)).body.error.code, 'published');
  await cms.ok(cms.post(`/cms/testimonials/${ids[0]}/unpublish`));
  assert.deepEqual(await shown(), []);
  await marketing.ok(marketing.send('DELETE', `/cms/testimonials/${ids[0]}`));
  assert.equal(await kit.db.testimonial.count({ where: { id: ids[0] } }), 0);
  const log = JSON.stringify(await kit.db.auditLog.findMany({ where: { entity: 'testimonial' } }));
  assert.ok(!log.includes('Asha') && !log.includes('Delhi'), 'the log keeps neither the words nor the name');
});
