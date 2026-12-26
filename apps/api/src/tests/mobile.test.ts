import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { headerRules } from '../app.ts';
import { sha256 } from '../common/crypto.ts';
import { DELETED } from '../notify/notify.service.ts';
import { checkout, testKit } from './kit.ts';

const kit = testKit(12);
const PASSWORD = 'a sample passphrase', DAY = 86_400_000;
const code = (m: { subject: string }) => /\d{6}/.exec(m.subject)![0];
interface Ask { token?: string; key?: string; orderKey?: string; headers?: Record<string, string> }
/** A phone: no cookies, no Origin and no CSRF token. */
async function phone(method: string, path: string, body?: unknown, o: Ask = {}) {
  const r = await fetch(`${kit.base}${path}`, { method, headers: { 'x-client': 'app', ...(body !== undefined && { 'content-type': 'application/json' }), ...(o.token && { authorization: `Bearer ${o.token}` }), ...(o.key && { 'idempotency-key': o.key }), ...(o.orderKey && { 'x-order-token': o.orderKey }), ...o.headers }, body: body === undefined ? undefined : JSON.stringify(body) });
  const raw = await r.text();
  return { status: r.status, body: raw ? JSON.parse(raw) : undefined, headers: r.headers };
}
async function ok(p: ReturnType<typeof phone>) { const r = await p; assert.ok(r.status < 300, `${r.status}: ${JSON.stringify(r.body)}`); return r.body; }
async function signUp(email: string, name = 'Sample Person'): Promise<string> {
  const { signUpId } = await ok(phone('POST', '/auth/register', { name, email, password: PASSWORD }));
  await kit.drain();
  return (await ok(phone('POST', '/auth/verify-email', { signUpId, email, code: code(await kit.mail(email)) }))).token;
}
async function order(email: string, o: Ask & { quantity?: number } = {}) {
  const q = await ok(phone('POST', '/quotes', { packageSlug: 'india-5gb-30d', quantity: o.quantity ?? 1 }, o));
  return ok(phone('POST', '/orders', checkout(q.id, email), { key: randomUUID(), ...o }));
}
async function pay(number: string, o: Ask) {
  const { reference } = await ok(phone('POST', `/orders/${number}/payments`, { method: 'mock' }, o));
  await kit.gatewaySays(reference, 'complete'); await kit.comeBack(reference); await kit.drain();
}

test('the app signs in with a token and no cookie, and a web page cannot get one', async () => {
  const email = 'phone@example.com', token = await signUp(email);
  assert.equal((await ok(phone('GET', '/auth/me', undefined, { token }))).customer.email, email);
  assert.equal((await ok(phone('PATCH', '/auth/me', { currency: 'USD' }, { token }))).customer.currency, 'USD', 'a change needs no CSRF token');
  const login = await phone('POST', '/auth/login', { email, password: PASSWORD });
  assert.ok(login.body.token && !login.headers.getSetCookie().length);
  assert.ok(!(await kit.db.customerSession.findMany()).some((s) => s.tokenHash === login.body.token), 'only its hash is stored');
  const b = kit.browser(), web = await b.send('POST', '/auth/login', { email, password: PASSWORD }, { headers: { 'x-client': 'app' } });
  assert.ok(web.body.csrfToken && !web.body.token, 'a page always sends an Origin, so it gets a cookie');
  assert.equal((await b.ok(b.get('/auth/me'))).customer.currency, 'USD', 'the choice follows the customer');
  assert.equal((await b.post('/auth/refresh')).body.error.code, 'app_only', 'a page cannot swap its cookie for a token');
  assert.equal((await phone('POST', '/quotes', { packageSlug: 'india-5gb-30d' }, { token, headers: { origin: 'https://elsewhere.example' } })).body.error.code, 'bad_origin');
});

test('pages here do not ask Safari for https, and deployed ones still do', async () => {
  const policy = (await fetch(`${kit.base}/health`)).headers.get('content-security-policy')!;
  assert.match(policy, /default-src 'self'/);
  assert.doesNotMatch(policy, /upgrade-insecure-requests/);
  assert.deepEqual(headerRules(false), {}, 'nothing is loosened outside local development');
});

test('a wrong or ended token is refused everywhere, and never opens staff routes', async () => {
  const token = await signUp('ended@example.com');
  assert.equal((await phone('GET', '/ops/orders', undefined, { token })).status, 401);
  await ok(phone('POST', '/auth/logout', {}, { token }));
  for (const [m, path] of [['GET', '/orders'], ['GET', '/esims'], ['POST', '/quotes']] as const) assert.equal((await phone(m, path, m === 'POST' ? { packageSlug: 'india-5gb-30d' } : undefined, { token })).body.error.code, 'signed_out', path);
});

test('a swapped token ends five minutes after the new one is used, and never before', async () => {
  const old = await signUp('refresh@example.com'), next = await ok(phone('POST', '/auth/refresh', {}, { token: old }));
  assert.ok(Date.parse(next.expiresAt) > Date.now() + 29 * DAY);
  const first = () => kit.db.customerSession.findUniqueOrThrow({ where: { tokenHash: sha256(old) } }), left = async () => (await first()).expiresAt.getTime() - Date.now();
  assert.ok((await left()) > 29 * DAY, 'the answer may be lost, so nothing ends yet');
  // It was lost, so the phone asks again with the old one, perhaps a day later.
  const again = await ok(phone('POST', '/auth/refresh', {}, { token: old }));
  assert.ok((await left()) > 29 * DAY);
  await ok(phone('GET', '/auth/me', undefined, { token: again.token }));
  const soon = (await first()).expiresAt;
  assert.ok(soon.getTime() - Date.now() <= 5 * 60_000 && soon.getTime() - Date.now() > 4 * 60_000, 'requests on their way may still finish');
  await ok(phone('GET', '/auth/me', undefined, { token: again.token })); await ok(phone('GET', '/auth/me', undefined, { token: next.token }));
  assert.deepEqual((await first()).expiresAt, soon, 'using the new ones does not make it last longer');
  await kit.db.customerSession.update({ where: { tokenHash: sha256(old) }, data: { expiresAt: new Date(Date.now() - 1) } });
  assert.equal((await phone('GET', '/auth/me', undefined, { token: old })).status, 401);
  await ok(phone('GET', '/auth/me', undefined, { token: next.token }));
});

test('an order made on the website appears in the app, and the other way round', async () => {
  const email = 'both@example.com', token = await signUp(email), b = kit.browser();
  await b.ok(b.post('/auth/login', { email, password: PASSWORD }));
  const web = await kit.order({ email, browser: b }), app = await order(email, { token });
  const numbers = [app.number, web.number];
  assert.deepEqual((await ok(phone('GET', '/orders', undefined, { token }))).map((o: any) => o.number), numbers);
  assert.deepEqual((await b.ok(b.get('/orders'))).map((o: any) => o.number), numbers);
  assert.deepEqual((await ok(phone('GET', '/orders?size=1&page=2', undefined, { token }))).map((o: any) => o.number), [web.number]);
  assert.deepEqual(await ok(phone('GET', '/orders?size=1&page=3', undefined, { token })), []);
  const [line] = await ok(phone('GET', '/orders?size=1', undefined, { token }));
  assert.deepEqual([line.payment, line.delivery, line.stage], ['pending', 'not_ready', 'awaiting_payment']);
});

test('the list of eSIMs has no codes, marks nothing as delivered, and shows only your own', async () => {
  const email = 'list@example.com', token = await signUp(email), other = await signUp('other@example.com'), { number } = await order(email, { token, quantity: 2 });
  assert.deepEqual(await ok(phone('GET', '/esims', undefined, { token })), [], 'nothing before it is paid');
  await pay(number, { token });
  const list = await ok(phone('GET', '/esims', undefined, { token }));
  assert.equal(list.length, 2);
  assert.deepEqual([list[0].order, list[0].stage, list[0].usage], [number, 'ready', null]);
  const esims = await kit.db.esim.findMany({ where: { id: { in: list.map((e: any) => e.id) } } }), text = JSON.stringify(list);
  assert.ok(esims.every((e) => !text.includes(e.iccid)) && !/LPA:|smdp/i.test(text));
  assert.notEqual((await kit.db.customerOrder.findUniqueOrThrow({ where: { number } })).deliveryStatus, 'delivered');
  await ok(phone('GET', `/orders/${number}/esims/${list[0].id}/usage`, undefined, { token }));
  assert.equal((await ok(phone('GET', '/esims', undefined, { token }))).find((e: any) => e.id === list[0].id).usage.status, 'not_active', 'the last known figure');
  assert.deepEqual(await ok(phone('GET', '/esims', undefined, { token: other })), []);
  assert.equal((await phone('GET', `/orders/${number}`, undefined, { token: other })).status, 404);
  assert.equal((await phone('GET', '/esims')).status, 401);
});

test('a guest’s phone can follow an order for 90 days, but needs a code for the eSIM', async () => {
  const email = 'guest-phone@example.com', o = await order(email), web = await kit.order({ email });
  assert.ok(o.followToken && !(await kit.db.orderAccess.count({ where: { orderId: web.id, level: 'link' } })), 'only the app gets the second key');
  await pay(o.number, { orderKey: o.accessToken });
  await kit.db.orderAccess.updateMany({ where: { order: { number: o.number }, level: 'full' }, data: { expiresAt: new Date(Date.now() - 1) } });
  assert.equal((await phone('GET', `/orders/${o.number}`, undefined, { orderKey: o.accessToken })).status, 404);
  const seen = await ok(phone('GET', `/orders/${o.number}`, undefined, { orderKey: o.followToken }));
  assert.deepEqual([seen.access, seen.stage, seen.esims, seen.phone], ['link', 'ready', undefined, undefined]);
  assert.equal((await phone('GET', `/orders/${o.number}/esims`, undefined, { orderKey: o.followToken })).body.error.code, 'code_required');
  await ok(phone('POST', `/orders/${o.number}/code`, {}, { orderKey: o.followToken })); await kit.drain();
  const { accessToken } = await ok(phone('POST', `/orders/${o.number}/code/verify`, { code: code(await kit.mail(email, /opens your eSIM/)) }, { orderKey: o.followToken }));
  assert.equal((await ok(phone('GET', `/orders/${o.number}/esims`, undefined, { orderKey: accessToken }))).length, 1);
});

test('guest orders join an account that already exists at the next sign-in, and only with the same address', async () => {
  const email = 'joins@example.com', token = await signUp(email), guest = await order(email), stranger = await order('stranger-joins@example.com');
  assert.deepEqual(await ok(phone('GET', '/orders', undefined, { token })), []);
  const again = await ok(phone('POST', '/auth/login', { email, password: PASSWORD }));
  assert.deepEqual((await ok(phone('GET', '/orders', undefined, { token: again.token }))).map((o: any) => o.number), [guest.number]);
  assert.equal((await kit.db.customerOrder.findUniqueOrThrow({ where: { number: stranger.number } })).customerId, null);
});

test('deleting an account removes the person and keeps the amounts', async () => {
  const email = 'leaving@example.com', token = await signUp(email, 'Leaving Traveller'), { number } = await order(email, { token }), guest = await order(email);
  await ok(phone('POST', '/support', { topic: 'Other', email, message: 'My number is private, please call.' }));
  assert.equal((await phone('DELETE', '/auth/me', { password: 'not this one' }, { token })).body.error.code, 'bad_password');
  const { reference } = await ok(phone('POST', `/orders/${number}/payments`, { method: 'mock' }, { token }));
  assert.equal((await phone('DELETE', '/auth/me', { password: PASSWORD }, { token })).body.error.code, 'order_open', 'money may be on its way');
  await kit.gatewaySays(reference, 'complete'); await kit.comeBack(reference);
  assert.equal((await phone('DELETE', '/auth/me', { password: PASSWORD }, { token })).body.error.code, 'order_open', 'the eSIM is not delivered yet');
  await kit.drain();
  const { id } = await kit.db.customer.findUniqueOrThrow({ where: { email } }), before = await kit.db.customerOrder.findUniqueOrThrow({ where: { number } });
  const friend = await kit.db.coupon.create({ data: { code: 'LEAVING1', percent: 10, startsAt: new Date(0), endsAt: new Date(Date.now() + DAY), kind: 'referral', ownerId: id } });
  const cms = await kit.staff('Content Manager'), said = { orderNumber: number, text: 'The number is private joke, but it worked.', name: 'Leaving Traveller', permission: `Email from ${email}`, agreed: true };
  await ok(phone('POST', `/orders/${number}/feedback`, { rating: 4, text: said.text, share: true, name: said.name }, { token }));
  await ok(phone('DELETE', '/auth/me', { password: PASSWORD }, { token }));
  await kit.drain();
  assert.equal((await cms.post('/cms/testimonials', said)).body.error.code, 'customer_gone');

  assert.equal((await phone('GET', '/auth/me', undefined, { token })).status, 401);
  assert.equal((await phone('POST', '/auth/login', { email, password: PASSWORD })).status, 401);
  const after = await kit.db.customerOrder.findUniqueOrThrow({ where: { number } });
  assert.deepEqual([after.customerId, after.name, after.email, after.phone], [null, 'Deleted customer', DELETED, '']);
  assert.deepEqual([after.totalMinor, after.taxMinor, after.currency, after.createdAt], [before.totalMinor, before.taxMinor, before.currency, before.createdAt]);
  assert.equal((await kit.db.customerOrder.findUniqueOrThrow({ where: { number: guest.number } })).email, DELETED, 'guest orders with that address too');
  for (const key of [guest.accessToken, guest.followToken]) assert.equal((await phone('GET', `/orders/${guest.number}`, undefined, { orderKey: key })).status, 404, 'old keys no longer open it');
  assert.equal((await kit.db.coupon.findUniqueOrThrow({ where: { id: friend.id } })).active, false);
  assert.equal((await ok(phone('GET', '/referrals/LEAVING1'))).works, false);
  assert.match((await kit.mail(email, /account is deleted/)).body, /tax records/);
  // Looks in every table that can hold text, so a new column is noticed too. The pretend mailbox stands for the person's own inbox.
  const columns = await kit.db.$queryRaw<{ t: string; c: string }[]>`SELECT table_name AS t, column_name AS c FROM information_schema.columns WHERE table_schema = 'public' AND data_type IN ('text', 'jsonb') AND table_name NOT IN ('mock_state', '_prisma_migrations')`;
  for (const { t, c } of columns) for (const secret of [email, 'Leaving Traveller', 'number is private']) {
    const [r] = await kit.db.$queryRawUnsafe<{ n: number }[]>(`SELECT count(*)::int AS n FROM "${t}" WHERE "${c}"::text LIKE $1`, `%${secret}%`);
    assert.equal(r!.n, 0, `${t}.${c} still holds ${secret}`);
  }
  await kit.later(3);
  assert.equal(await kit.db.alert.count({ where: { orderId: after.id } }), 0, 'later messages about it are dropped quietly');
  const marketing = await kit.staff('Marketing Manager');
  await marketing.ok(marketing.get('/ops/referrals/codes'));
});

test('a person’s limit follows them, and many visitors can share one address', async () => {
  const token = await signUp('limits@example.com'), tries = async (n: number, o: Ask) => { let last = 0; for (let i = 0; i < n; i++) last = (await phone('GET', '/referrals/NOTACODE', undefined, o)).status; return last; };
  assert.equal(await tries(31, { token }), 429, 'thirty for one account');
  assert.equal(await tries(1, {}), 200, 'someone else at the same address carries on');
  assert.equal(await tries(120, {}), 429, 'visitors have a limit too');
  assert.equal(await tries(1, { headers: { cookie: 'simrayu_customer=made-up' } }), 429, 'a made-up session does not get round it');
});

test('the front page of the app: featured plans, a banner with a picture and a link, and app settings', async () => {
  const b = kit.browser(), featured = await b.ok(b.get('/packages?featured=true'));
  assert.ok(featured.length && featured.every((p: any) => p.featured && p.price.NPR > 0));
  assert.equal(featured.length, await kit.db.package.count({ where: { featured: true, visible: true, kind: 'sim' } }));

  const cms = await kit.staff('Super Administrator'), [home] = (await cms.ok(cms.get('/cms/entries?type=banner'))), words = { title: 'Dashain trips', summary: 'Plans for the holidays' };
  for (const bad of [{ link: 'https://elsewhere.example' }, { link: '//elsewhere.example' }, { picture: 'http://plain.example/x.png' }, { picture: 'javascript:alert(1)' }]) assert.equal((await cms.post(`/cms/entries/${home.id}/revisions`, { ...words, ...bad })).status, 400, JSON.stringify(bad));
  const r = await cms.ok(cms.post(`/cms/entries/${home.id}/revisions`, { ...words, picture: 'https://pictures.example.com/hills.jpg', link: '/destinations/india' }));
  await cms.ok(cms.post(`/cms/revisions/${r.id}/publish`, {}));
  const [live] = await b.ok(b.get('/content/banner'));
  assert.deepEqual([live.title, live.picture, live.link], ['Dashain trips', 'https://pictures.example.com/hills.jpg', '/destinations/india']);

  assert.deepEqual(await b.ok(b.get('/app-config')), { oldest: { ios: '0.0.0', android: '0.0.0' }, notices: [] });
  const value = { oldest: { ios: '1.2.0', android: '1.1.0' }, notices: [{ id: 'bank-holiday', title: 'Transfers are checked on Sunday', body: '' }] };
  await cms.ok(cms.send('PUT', '/ops/settings/app', { value }));
  assert.deepEqual(await b.ok(b.get('/app-config')), value);
  assert.equal((await cms.send('PUT', '/ops/settings/app', { value: { oldest: { ios: 'new', android: '1.0.0' } } })).status, 400);
});
