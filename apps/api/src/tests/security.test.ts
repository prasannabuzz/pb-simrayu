import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Secret, TOTP } from 'otpauth';
import { apiDocument } from '../app.ts';
import { LOCAL_PASSWORD } from '../seed-data.ts';
import { Browser, testKit } from './kit.ts';

const kit = testKit(3);
const code = (m: { subject: string }) => /\d{6}/.exec(m.subject)![0];
const PASSWORD = 'a sample passphrase';
async function signUp(email: string) {
  const b = kit.browser(), { signUpId } = await b.ok(b.post('/auth/register', { name: 'Sample', email, password: PASSWORD }));
  await kit.drain();
  await b.ok(b.post('/auth/verify-email', { signUpId, email, code: code(await kit.mail(email)) }));
  return b;
}

test('every staff route refuses visitors, and every documented route has an access rule', async () => {
  const doc = apiDocument(kit.app), b = kit.browser();
  let staff = 0;
  for (const [path, methods] of Object.entries(doc.paths)) for (const method of Object.keys(methods)) {
    const url = path.replace('/v1', '').replace(/\{id\}/g, '01900000-0000-7000-8000-000000000000').replace(/\{\w+\}/g, 'x');
    if (path === '/v1/staff/login' || !/^\/v1\/(ops|cms|staff)\//.test(path)) continue;
    const r = await b.send(method.toUpperCase(), url, method === 'get' ? undefined : {}, { headers: { origin: 'http://localhost:3001', 'x-forwarded-for': '1' } });
    if (r.status === 429) { await kit.app.get((await import('../common/rate-limit.ts')).RateLimiter).redis.flushdb(); }
    else assert.equal(r.status, 401, `${method} ${path}`);
    staff++;
  }
  assert.ok(staff > 50, `${staff} staff routes checked`);
});

test('roles are enforced by the API', async () => {
  const [support, content, financeStaff] = await Promise.all([kit.staff('Customer Support'), kit.staff('Content Manager'), kit.staff('Finance Staff')]);
  const o = await kit.delivered();
  for (const path of ['/ops/orders', '/ops/customers', '/ops/suppliers', '/ops/packages', '/ops/coupons', '/staff/users', '/staff/audit', '/ops/settings']) assert.equal((await content.get(path)).status, 403, path);
  assert.equal((await support.post(`/ops/orders/${o.id}/retry`)).status, 403);
  assert.equal((await support.get('/cms/entries')).status, 403);
  assert.ok(!('cost' in (await support.ok(support.get(`/ops/orders/${o.id}`))).items[0]), 'support cannot see costs');
  assert.ok('cost' in (await financeStaff.ok(financeStaff.get(`/ops/orders/${o.id}`))).items[0]);
  const text = JSON.stringify(await support.ok(support.get(`/ops/orders/${o.id}`)));
  assert.ok(!text.includes('LPA:') && !text.includes('activationCode'), 'staff never see QR data');
  const refund = await financeStaff.ok(financeStaff.post(`/ops/orders/${o.id}/refunds`, { reason: 'x' }));
  assert.equal((await financeStaff.post(`/ops/refunds/${refund.id}/decision`, { approve: true, note: 'x' })).status, 403);
});

test('staff need two-factor sign-in, and each code works once', async () => {
  const b = new Browser(kit.base, 'http://localhost:3001'), login = { email: 'marketing@example.com', password: LOCAL_PASSWORD };
  await b.ok(b.post('/staff/login', login));
  assert.equal((await b.get('/ops/coupons')).body.error.code, 'mfa_required');
  const { secret } = await b.ok(b.post('/staff/two-factor')), totp = new TOTP({ secret: Secret.fromBase32(secret) }), now = totp.generate();
  await b.ok(b.post('/staff/two-factor/confirm', { code: now }));
  await b.ok(b.get('/ops/coupons'));
  const again = new Browser(kit.base, 'http://localhost:3001');
  assert.equal((await again.post('/staff/login', login)).body.error.code, 'code_required');
  assert.equal((await again.post('/staff/login', { ...login, code: now })).body.error.code, 'bad_code', 'the same code cannot be used twice');
  await again.ok(again.post('/staff/login', { ...login, code: totp.generate({ timestamp: Date.now() + 30_000 }) }));
});

test('changes need the right website and the CSRF token', async () => {
  const b = await signUp('csrf@example.com');
  assert.equal((await b.send('PATCH', '/auth/me', { name: 'X' }, { headers: { 'x-csrf-token': 'wrong' } })).body.error.code, 'bad_csrf');
  assert.equal((await b.send('PATCH', '/auth/me', { name: 'X' }, { headers: { origin: 'https://evil.example' } })).body.error.code, 'bad_origin');
  await b.ok(b.send('PATCH', '/auth/me', { name: 'X' }));
  const ops = await kit.staff('Operations Manager');
  assert.equal((await ops.post('/staff/logout', {}, { headers: { origin: 'http://localhost:3000' } })).body.error.code, 'bad_origin', 'the shop cannot act for staff');
});

test('sign-up, sign-in and reset never reveal whether an account exists', async () => {
  await signUp('known@example.com');
  const b = kit.browser(), shape = async (p: Promise<{ status: number; body: any }>) => { const r = await p; return [r.status, Object.keys(r.body).join(), r.body.error?.code]; };
  const reg = (email: string) => shape(b.post('/auth/register', { name: 'N', email, password: PASSWORD }));
  assert.deepEqual(await reg('known@example.com'), await reg('unknown@example.com'));
  assert.deepEqual(await shape(b.post('/auth/login', { email: 'known@example.com', password: 'wrong' })), await shape(b.post('/auth/login', { email: 'nobody@example.com', password: 'wrong' })));
  assert.deepEqual(await shape(b.post('/auth/forgot-password', { email: 'known@example.com' })), await shape(b.post('/auth/forgot-password', { email: 'nobody@example.com' })));
  assert.deepEqual(await shape(b.post('/orders/lookup', { number: 'SR-NOTHING1', email: 'nobody@example.com' })), [202, 'next', undefined]);
});

test('someone else’s sign-up cannot set the password on your account', async () => {
  const email = 'victim@example.com', victim = kit.browser(), attacker = kit.browser();
  const mine = await victim.ok(victim.post('/auth/register', { name: 'Victim', email, password: PASSWORD })); await kit.drain();
  const myCode = code(await kit.mail(email));
  await attacker.ok(attacker.post('/auth/register', { name: 'Attacker', email, password: 'attacker password' })); await kit.drain();
  await victim.ok(victim.post('/auth/verify-email', { signUpId: mine.signUpId, email, code: myCode }));
  assert.equal((await attacker.post('/auth/login', { email, password: 'attacker password' })).status, 401);
  await victim.ok(victim.post('/auth/login', { email, password: PASSWORD }));
});

test('codes stop working after five wrong guesses', async () => {
  const b = kit.browser(), email = 'guess@example.com', { signUpId } = await b.ok(b.post('/auth/register', { name: 'G', email, password: PASSWORD }));
  await kit.drain();
  const right = code(await kit.mail(email)), wrong = right === '000000' ? '111111' : '000000';
  for (let i = 0; i < 5; i++) assert.equal((await b.post('/auth/verify-email', { signUpId, email, code: wrong })).status, 400);
  assert.equal((await b.post('/auth/verify-email', { signUpId, email, code: right })).status, 400);
});

test('a password reset works once and signs out every device', async () => {
  const email = 'reset@example.com', b = await signUp(email), other = kit.browser();
  await other.ok(other.post('/auth/forgot-password', { email })); await kit.drain();
  const token = /#token=([\w-]+)/.exec((await kit.mail(email, /password/)).body)![1];
  await other.ok(other.post('/auth/reset-password', { token, password: 'another passphrase' }));
  assert.equal((await other.post('/auth/reset-password', { token, password: 'third passphrase' })).status, 400);
  assert.equal((await b.get('/auth/me')).status, 401);
  await other.ok(other.post('/auth/login', { email, password: 'another passphrase' }));
});

test('the session question answers visitors without an error, and never shows more than the customer', async () => {
  const visitor = await kit.browser().ok(kit.browser().get('/auth/session'));
  assert.deepEqual(visitor, { customer: null, csrfToken: null });
  const b = await signUp('session@example.com'), r = await b.get('/auth/session');
  assert.equal(r.headers.get('cache-control'), 'no-store');
  assert.deepEqual(r.body, (await b.get('/auth/me')).body);
  assert.ok(r.body.csrfToken);
});

test('nobody can open someone else’s order', async () => {
  const mine = await kit.delivered(), theirs = await kit.delivered(), stranger = await signUp('stranger@example.com');
  for (const path of ['', '/esims']) {
    assert.equal((await stranger.get(`/orders/${mine.number}${path}`)).status, 404);
    assert.equal((await kit.browser().get(`/orders/${mine.number}${path}`, { token: theirs.token })).status, 404, 'a token only opens its own order');
  }
  const [e] = await mine.b.ok(mine.b.get(`/orders/${mine.number}/esims`, { token: mine.token }));
  assert.equal((await theirs.b.get(`/orders/${theirs.number}/esims/${e.id}/usage`, { token: theirs.token })).status, 404);
  assert.equal((await stranger.post(`/orders/${mine.number}/refund-request`, { reason: 'x' })).status, 404);
});

test('the emailed link shows progress, and the QR code needs the emailed code', async () => {
  const o = await kit.delivered(), link = /#access=([\w-]+)/.exec((await kit.mail(o.email, /ready/)).body)![1]!, b = kit.browser(), t = { token: link };
  const view = await b.ok(b.get(`/orders/${o.number}`, t));
  assert.equal(view.access, 'link');
  assert.ok(!JSON.stringify(view).includes(o.email) && !('phone' in view));
  assert.equal((await b.get(`/orders/${o.number}/esims`, t)).body.error.code, 'code_required');
  await b.ok(b.post(`/orders/${o.number}/code`, {}, t)); await kit.drain();
  const { accessToken } = await b.ok(b.post(`/orders/${o.number}/code/verify`, { code: code(await kit.mail(o.email, /opens your eSIM/)) }, t));
  assert.equal((await b.ok(b.get(`/orders/${o.number}/esims`, { token: accessToken }))).length, 1);
});

test('guest orders join an account only after the address is proved', async () => {
  const o = await kit.order({ email: 'guest-first@example.com' }), b = await signUp('guest-first@example.com');
  assert.deepEqual((await b.ok(b.get('/orders'))).map((x: any) => x.number), [o.number]);
  await b.ok(b.get(`/orders/${o.number}`));
});

test('too many sign-in tries are slowed down', async () => {
  const b = kit.browser(), statuses: number[] = [];
  for (let i = 0; i < 12; i++) statuses.push((await b.post('/auth/login', { email: 'brute@example.com', password: `guess ${i}` })).status);
  assert.deepEqual(statuses.slice(0, 10), Array(10).fill(401));
  assert.deepEqual(statuses.slice(10), [429, 429]);
});

test('nothing secret is stored in readable form', async () => {
  const o = await kit.delivered();
  assert.ok(!(await kit.db.orderAccess.findMany({ where: { orderId: o.id } })).some((a) => a.tokenHash === o.token));
  assert.ok((await kit.db.staffUser.findMany()).every((s) => s.passwordHash.startsWith('$argon2id$')));
  assert.equal(await kit.db.notification.count({ where: { status: 'sent', payload: { not: null } } }), 0, 'message contents are wiped after sending');
});

test('history cannot be edited or deleted', async () => {
  const o = await kit.delivered();
  await assert.rejects(kit.db.orderEvent.deleteMany({ where: { orderId: o.id } }), /append-only/);
  await assert.rejects(kit.db.orderEvent.updateMany({ where: { orderId: o.id }, data: { detail: 'x' } }), /append-only/);
  const admin = await kit.staff('Super Administrator');
  await admin.ok(admin.post('/staff/roles', { name: 'Temporary', permissions: [] }));
  await assert.rejects(kit.db.auditLog.deleteMany(), /append-only/);
  await assert.rejects(kit.db.exchangeRate.updateMany({ data: { rate: '1' } }), /append-only/);
});

test('errors say nothing about our insides', async () => {
  const b = kit.browser();
  for (const r of [await b.get('/destinations/%00'), await b.get('/ops/orders/not-an-id'), await b.get('/nowhere'), await b.send('POST', '/quotes', { packageSlug: { a: 1 } })]) assert.ok(!/prisma|select |at .*\.js/i.test(JSON.stringify(r.body)), JSON.stringify(r.body));
  const bad = await fetch(`${kit.base}/quotes`, { method: 'POST', body: '{bad', headers: { 'content-type': 'application/json' } });
  assert.equal(bad.status, 400);
});
