// A throwaway API, worker and database for checking the website. The local database is never touched.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Redis } from 'ioredis';
import pg from 'pg';

const cwd = fileURLToPath(new URL('../apps/api', import.meta.url)), base = process.env.TEST_DATABASE_URL ?? 'postgresql://simrayu:simrayu-local@127.0.0.1:5433/simrayu';
/** `web` is the address the website will have. The API takes the port after it, so checks with their own ports can run side by side. */
export async function startApi(web) {
  const port = Number(new URL(web).port) + 1000, name = `simrayu_check_${port}`, url = new URL(base), redisUrl = new URL(process.env.TEST_REDIS_URL ?? 'redis://127.0.0.1:6380');
  url.pathname = `/${name}`; redisUrl.pathname = `/${8 + (port % 8)}`; // Local work uses Redis database 0.
  const env = { ...process.env, APP_ENV: 'test', LOG_LEVEL: 'error', PORT: String(port), DATABASE_URL: url.href, REDIS_URL: redisUrl.href, WEB_ORIGIN: web, FX_SOURCE: 'fixed', PRISMA_HIDE_UPDATE_MESSAGE: '1' };
  const run = (cmd, args) => { const r = spawnSync(cmd, args, { cwd, env, encoding: 'utf8' }); if (r.status) throw new Error(`${cmd} ${args.join(' ')} failed:\n${r.stdout}${r.stderr}`); };
  const admin = async (sql) => { const c = new pg.Client({ connectionString: base }); await c.connect().catch(() => { throw new Error('PostgreSQL is not running. Start it with: npm run services'); }); await c.query(sql); await c.end(); };
  if (!existsSync(`${cwd}/dist/main.js`)) throw new Error('Build first: npm run build');
  // Only a database this script made. The name cannot match a real one.
  await admin(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`); await admin(`CREATE DATABASE "${name}"`);
  const redis = new Redis(redisUrl.href); await redis.flushdb();
  run('npx', ['prisma', 'migrate', 'deploy']); run(process.execPath, ['dist/seed.js']);
  const children = ['main', 'worker'].map((f) => spawn(process.execPath, [`dist/${f}.js`], { cwd, env, stdio: ['ignore', 'inherit', 'inherit'] }));
  const db = new pg.Pool({ connectionString: url.href }), api = `http://localhost:${port}`;
  db.on('error', () => {}); // The database is dropped while a spare connection may still be open.
  // Every test browser has the same address, so together they would reach the limits meant for one person. The API's own tests cover those.
  const limits = setInterval(async () => { const k = await redis.keys('limit:*').catch(() => []); if (k.length) await redis.del(...k).catch(() => {}); }, 500);
  const stop = async () => { clearInterval(limits); children.forEach((c) => c.kill('SIGTERM')); await Promise.all(children.map((c) => c.exitCode ?? new Promise((r) => { c.once('exit', r); setTimeout(() => { c.kill('SIGKILL'); r(); }, 5000).unref(); }))); await db.end(); redis.disconnect(); await admin(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`); };
  for (let i = 0; ; i++) { if (await fetch(`${api}/v1/destinations`).then((r) => r.ok, () => false)) break; if (i > 75) { await stop(); throw new Error('The API did not start'); } await new Promise((r) => setTimeout(r, 200)); }

  const send = async (path, { token, key, ...o } = {}) => { const r = await fetch(`${api}/v1${path}`, { method: o.body ? 'POST' : 'GET', headers: { origin: web, 'content-type': 'application/json', ...(token && { 'x-order-token': token }), ...(key && { 'idempotency-key': key }) }, body: o.body && JSON.stringify(o.body) }), text = await r.text(); if (!r.ok) throw new Error(`${path}: ${r.status} ${text}`); return text ? JSON.parse(text) : null; };
  const until = async (what, f) => { for (let i = 0; i < 75; i++) { const x = await f(); if (x) return x; await new Promise((r) => setTimeout(r, 200)); } throw new Error(`waited too long for ${what}`); };
  return {
    url: api, stop, send,
    /** The newest email to this address whose text matches. */
    mail: (to, match) => until(`an email to ${to}`, async () => (await send(`/mock/mail?to=${encodeURIComponent(to)}`)).map((m) => `${m.subject}\n${m.body}`).find((m) => match.test(m))),
    /** Pretends time has passed: checks and searches that wait run now. */
    hurry: () => db.query(`UPDATE outbox_job SET "runAfter" = now() WHERE status = 'pending' AND type <> 'order.expire'`),
    /** Pretends the held price ran out. */
    lapse: (number) => db.query(`UPDATE customer_order SET "quoteExpiresAt" = now() - interval '1 minute' WHERE number = $1`, [number]),
    used: async (number, usedMb) => { const { rows } = await db.query(`SELECT e.iccid FROM esim e JOIN supplier_order s ON s.id = e."supplierOrderId" JOIN order_item i ON i.id = s."itemId" JOIN customer_order o ON o.id = i."orderId" WHERE o.number = $1`, [number]); await send('/mock/supplier/usage', { body: { iccid: rows[0].iccid, usedMb } }); },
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
