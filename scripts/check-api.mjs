// A throwaway API, worker and database for checking the website, Operations and the CMS. The local database is never touched.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Redis } from 'ioredis';
import { Secret, TOTP } from 'otpauth';
import pg from 'pg';

const cwd = fileURLToPath(new URL('../apps/api', import.meta.url)), base = process.env.TEST_DATABASE_URL ?? 'postgresql://simrayu:simrayu-local@127.0.0.1:5433/simrayu';
/** The addresses the apps will have. The API takes a port 1000 above the first one, so checks with their own ports can run side by side. */
export async function startApi({ web = 'http://localhost:3000', ops = 'http://localhost:3001', cms = 'http://localhost:3002' }, first) {
  const port = Number(new URL(first).port) + 1000, name = `simrayu_check_${port}`, url = new URL(base), redisUrl = new URL(process.env.TEST_REDIS_URL ?? 'redis://127.0.0.1:6380');
  url.pathname = `/${name}`; redisUrl.pathname = `/${9 + (port % 7)}`; // Local work uses Redis database 0, and the API's own tests use 1 to 10, 12 and 13, so run those at another time. The ports in use give 10, 11, 12, 14 and 15.
  if (!existsSync(`${cwd}/dist/main.js`)) throw new Error('Build first: npm run build');
  const { FakeGateways, KEYS } = await import('../apps/api/dist/tests/fake-gateways.js'), fake = await new FakeGateways().start(); // Pretend Khalti, eSewa and Stripe.
  const env = { ...process.env, KHALTI_SECRET_KEY: KEYS.khalti, KHALTI_ENVIRONMENT: 'sandbox', KHALTI_BASE_URL: fake.url, ESEWA_PRODUCT_CODE: 'EPAYTEST', ESEWA_SECRET_KEY: KEYS.esewa, ESEWA_ENVIRONMENT: 'sandbox', ESEWA_BASE_URL: fake.url, STRIPE_SECRET_KEY: KEYS.stripe, STRIPE_WEBHOOK_SECRET: KEYS.webhook, STRIPE_BASE_URL: fake.url, APP_ENV: 'test', LOG_LEVEL: 'error', PORT: String(port), DATABASE_URL: url.href, REDIS_URL: redisUrl.href, WEB_ORIGIN: web, OPS_ORIGIN: ops, CMS_ORIGIN: cms, FX_SOURCE: 'fixed', PRISMA_HIDE_UPDATE_MESSAGE: '1' };
  const run = (cmd, args) => { const r = spawnSync(cmd, args, { cwd, env, encoding: 'utf8' }); if (r.status) throw new Error(`${cmd} ${args.join(' ')} failed:\n${r.stdout}${r.stderr}`); };
  const admin = async (sql) => { const c = new pg.Client({ connectionString: base }); await c.connect().catch(() => { throw new Error('PostgreSQL is not running. Start it with: npm run services'); }); await c.query(sql); await c.end(); };
  // Only a database this script made. The name cannot match a real one.
  await admin(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`); await admin(`CREATE DATABASE "${name}"`);
  const redis = new Redis(redisUrl.href); await redis.flushdb();
  run('npx', ['prisma', 'migrate', 'deploy']); run(process.execPath, ['dist/seed.js']);
  const children = ['main', 'worker'].map((f) => spawn(process.execPath, [`dist/${f}.js`], { cwd, env, stdio: ['ignore', 'inherit', 'inherit'] }));
  const db = new pg.Pool({ connectionString: url.href }), api = `http://localhost:${port}`;
  db.on('error', () => {}); // The database is dropped while a spare connection may still be open.
  // Every test browser has the same address, so together they would reach the limits meant for one person. The API's own tests cover those.
  const limits = setInterval(async () => { const k = await redis.keys('limit:*').catch(() => []); if (k.length) await redis.del(...k).catch(() => {}); }, 500);
  const stop = async () => { clearInterval(limits); await fake.stop(); children.forEach((c) => c.kill('SIGTERM')); await Promise.all(children.map((c) => c.exitCode ?? new Promise((r) => { c.once('exit', r); setTimeout(() => { c.kill('SIGKILL'); r(); }, 5000).unref(); }))); await db.end(); redis.disconnect(); await admin(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`); };
  for (let i = 0; ; i++) { if (await fetch(`${api}/v1/destinations`).then((r) => r.ok, () => false)) break; if (i > 75) { await stop(); throw new Error('The API did not start'); } await new Promise((r) => setTimeout(r, 200)); }

  await db.query(`UPDATE setting SET value = value || '{"khalti":true,"esewa":true,"stripe":true}' WHERE key = 'payment_methods'`);

  const send = async (path, { token, key, ...o } = {}) => { const r = await fetch(`${api}/v1${path}`, { method: o.body ? 'POST' : 'GET', headers: { origin: web, 'content-type': 'application/json', ...(token && { 'x-order-token': token }), ...(key && { 'idempotency-key': key }) }, body: o.body && JSON.stringify(o.body) }), text = await r.text(); if (!r.ok) throw new Error(`${path}: ${r.status} ${text}`); return text ? JSON.parse(text) : null; };
  const until = async (what, f) => { for (let i = 0; i < 75; i++) { const x = await f(); if (x) return x; await new Promise((r) => setTimeout(r, 200)); } throw new Error(`waited too long for ${what}`); };
  // Members of staff who have already set up two-factor sign-in. One session for each, shared by the checks that need that role.
  const staff = new Map(), { LOCAL_PASSWORD } = await import('../apps/api/dist/seed-data.js');
  const signIn = async (who) => {
    const jar = {}, call = async (path, body) => { const r = await fetch(`${api}/v1${path}`, { method: 'POST', headers: { origin: ops, 'content-type': 'application/json', ...(jar.cookie && { cookie: jar.cookie, 'x-csrf-token': jar.csrf }) }, body: JSON.stringify(body) }), d = await r.json(); if (!r.ok) throw new Error(`${path}: ${r.status} ${JSON.stringify(d)}`); jar.cookie = r.headers.getSetCookie()[0]?.split(';')[0] ?? jar.cookie; jar.csrf = d.csrfToken ?? jar.csrf; return d; };
    await call('/staff/login', { email: `${who}@example.com`, password: LOCAL_PASSWORD });
    const { secret } = await call('/staff/two-factor', {});
    await call('/staff/two-factor/confirm', { code: new TOTP({ secret: Secret.fromBase32(secret) }).generate() });
    return jar;
  };
  const session = (who) => staff.get(who) ?? staff.set(who, signIn(who)).get(who);
  return {
    url: api, web, stop, send, db, until, password: LOCAL_PASSWORD,
    /** The code an authenticator app shows now, or `ahead` steps later, as each code works once. */
    code: (secret, ahead = 0) => new TOTP({ secret: Secret.fromBase32(secret) }).generate({ timestamp: Date.now() + ahead * 30_000 }),
    /** Opens pages as this member of staff: admin, operations, finance, finance.staff, support, content or marketing. */
    as: async (page, who) => { const [name, value] = (await session(who)).cookie.split('='); await page.setCookie({ name, value, domain: 'localhost', path: '/', httpOnly: true }); },
    /** Does something as this member of staff, without a page. */
    act: async (who, path, body, method = body === undefined ? 'GET' : 'POST') => { const s = await session(who), r = await fetch(`${api}/v1${path}`, { method, headers: { origin: ops, cookie: s.cookie, 'x-csrf-token': s.csrf, 'content-type': 'application/json' }, body: body && JSON.stringify(body) }), text = await r.text(); if (!r.ok) throw new Error(`${path}: ${r.status} ${text}`); return text ? JSON.parse(text) : null; },
    /** The newest email to this address whose text matches. */
    mail: (to, match) => until(`an email to ${to}`, async () => (await send(`/mock/mail?to=${encodeURIComponent(to)}`)).map((m) => `${m.subject}\n${m.body}`).find((m) => match.test(m))),
    /** Pretends time has passed: checks and searches that wait run now. Name one type of job when other journeys are still waiting for theirs. */
    hurry: (type = null) => db.query(`UPDATE outbox_job SET "runAfter" = now() WHERE status = 'pending' AND type <> 'order.expire' AND ($1::text IS NULL OR type = $1)`, [type]),
    /** Pretends the held price ran out. */
    lapse: (number) => db.query(`UPDATE customer_order SET "quoteExpiresAt" = now() - interval '1 minute' WHERE number = $1`, [number]),
    used: async (number, usedMb) => { const { rows } = await db.query(`SELECT e.iccid FROM esim e JOIN supplier_order s ON s.id = e."supplierOrderId" JOIN order_item i ON i.id = s."itemId" JOIN customer_order o ON o.id = i."orderId" WHERE o.number = $1`, [number]); await send('/mock/supplier/usage', { body: { iccid: rows[0].iccid, usedMb } }); },
    /** An order nobody has paid yet. */
    order: async (plan = 'thailand-5gb-30d', email = `buyer-${crypto.randomUUID().slice(0, 8)}@example.com`) => { const q = await send('/quotes', { body: { packageSlug: plan } }), o = await send('/orders', { key: crypto.randomUUID(), body: { quoteId: q.id, name: 'Test Person', email, phone: '9800000000', phoneSupportsEsim: true, acceptsTerms: true } }); return { number: o.number, token: o.accessToken, email }; },
    /** Its internal ID, which only staff pages use. */
    id: async (number) => (await db.query('SELECT id FROM customer_order WHERE number = $1', [number])).rows[0].id,
    /** An order that is paid and delivered. */
    buy: async (plan = 'thailand-5gb-30d', email = `buyer-${crypto.randomUUID().slice(0, 8)}@example.com`) => {
      const q = await send('/quotes', { body: { packageSlug: plan } });
      const o = await send('/orders', { key: crypto.randomUUID(), body: { quoteId: q.id, name: 'Test Person', email, phone: '9800000000', phoneSupportsEsim: true, acceptsTerms: true } });
      const p = await send(`/orders/${o.number}/payments`, { token: o.accessToken, body: { method: 'mock' } });
      await send(`/mock/pay/${p.reference}`, { body: { outcome: 'complete' } }); await send('/payments/returned', { body: { method: 'mock', query: { reference: p.reference } } });
      await until(`order ${o.number}`, async () => (await send(`/orders/${o.number}`, { token: o.accessToken })).stage === 'ready');
      return { number: o.number, token: o.accessToken, email };
    },
  };
}
