import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, beforeEach } from 'node:test';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Secret, TOTP } from 'otpauth';
import pg from 'pg';
import { createApi } from '../app.ts';
import { RateLimiter } from '../common/rate-limit.ts';
import { loadConfig } from '../config.ts';
import { Db } from '../db/db.service.ts';
import { Jobs } from '../jobs/jobs.service.ts';
import { LOCAL_PASSWORD, LOCAL_STAFF } from '../seed-data.ts';

export interface Answer { status: number; body: any; headers: Headers }
type Options = { headers?: Record<string, string>; token?: string };

/** A browser: it keeps cookies and sends the CSRF token. */
export class Browser {
  cookies = new Map<string, string>();
  csrf?: string;
  constructor(private readonly base: string, public origin: string) {}
  async send(method: string, path: string, body?: unknown, o: Options = {}): Promise<Answer> {
    const headers: Record<string, string> = { origin: this.origin, ...(body !== undefined && { 'content-type': 'application/json' }), ...(this.csrf && { 'x-csrf-token': this.csrf }), ...(o.token && { 'x-order-token': o.token }), ...o.headers };
    if (this.cookies.size) headers.cookie = [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; ');
    const r = await fetch(`${this.base}${path}`, { method, headers, redirect: 'manual', body: body === undefined ? undefined : JSON.stringify(body) });
    for (const c of r.headers.getSetCookie()) { const [pair] = c.split(';'), i = pair!.indexOf('='), v = pair!.slice(i + 1); if (v) this.cookies.set(pair!.slice(0, i), v); else this.cookies.delete(pair!.slice(0, i)); }
    const raw = await r.text();
    let parsed: any = raw;
    try { parsed = raw ? JSON.parse(raw) : undefined; } catch { /* not JSON */ }
    if (parsed?.csrfToken) this.csrf = parsed.csrfToken;
    return { status: r.status, body: parsed, headers: r.headers };
  }
  get(path: string, o?: Options) { return this.send('GET', path, undefined, o); }
  post(path: string, body: unknown = {}, o?: Options) { return this.send('POST', path, body, o); }
  /** Fails the test unless the answer has this status. */
  async ok(p: Promise<Answer>, status?: number) { const r = await p; assert.ok(status ? r.status === status : r.status < 300, `expected ${status ?? 'success'}, got ${r.status}: ${JSON.stringify(r.body)}`); return r.body; }
}

export class Kit {
  app!: NestExpressApplication; db!: Db; jobs!: Jobs; base!: string; database!: string;
  private readonly signedIn = new Map<string, Browser>();
  browser() { return new Browser(this.base, 'http://localhost:3000'); }

  /** Pretends time has passed: waiting jobs run now, up to `rounds` times as they queue more. */
  async later(rounds = 1) {
    for (let i = 0; i < rounds; i++) {
      await this.db.outboxJob.updateMany({ where: { status: 'pending', type: { not: 'order.expire' } }, data: { runAfter: new Date() } });
      const due = await this.jobs.claim(500);
      if (!due.length) return;
      for (const j of due) await this.jobs.run(j.id, j.attempts);
    }
  }
  /** Runs what is due now. */
  drain() { return this.jobs.drain(); }

  async staff(role: string): Promise<Browser> {
    const known = this.signedIn.get(role);
    if (known) return known;
    const { email } = LOCAL_STAFF.find((s) => s.role === role)!, b = new Browser(this.base, 'http://localhost:3001');
    await b.ok(b.post('/staff/login', { email, password: LOCAL_PASSWORD }));
    const { secret } = await b.ok(b.post('/staff/two-factor'));
    await b.ok(b.post('/staff/two-factor/confirm', { code: new TOTP({ secret: Secret.fromBase32(secret) }).generate() }));
    this.signedIn.set(role, b);
    return b;
  }
  async mail(to: string, template?: RegExp): Promise<{ subject: string; body: string }> {
    const list = await this.browser().ok(this.browser().get(`/mock/mail?to=${encodeURIComponent(to)}`));
    const m = list.find((x: { subject: string }) => !template || template.test(x.subject));
    assert.ok(m, `no email to ${to}${template ? ` matching ${template}` : ''}`);
    return m;
  }

  // ── Shortcuts through the shop ──
  async order(o: { plan?: string; email?: string; quantity?: number; coupon?: string; currency?: string; browser?: Browser } = {}) {
    const b = o.browser ?? this.browser(), email = o.email ?? `buyer-${randomUUID().slice(0, 8)}@example.com`;
    const quote = await b.ok(b.post('/quotes', { packageSlug: o.plan ?? 'india-5gb-30d', quantity: o.quantity ?? 1, coupon: o.coupon, currency: o.currency }));
    const placed = await b.ok(b.post('/orders', checkout(quote.id, email), { headers: { 'idempotency-key': randomUUID() } }));
    const row = await this.db.customerOrder.findUniqueOrThrow({ where: { number: placed.number } });
    return { b, email, quote, id: row.id, number: placed.number as string, token: placed.accessToken as string };
  }
  async startPayment(o: { b: Browser; number: string; token: string }, method = 'mock'): Promise<string> { return (await o.b.ok(o.b.post(`/orders/${o.number}/payments`, { method }, { token: o.token }))).reference; }
  gatewaySays(reference: string, outcome: string) { const b = this.browser(); return b.ok(b.post(`/mock/pay/${reference}`, { outcome })); }
  comeBack(reference: string) { const b = this.browser(); return b.ok(b.post('/payments/returned', { method: 'mock', query: { reference } })); }
  /** Places an order and pays for it. The eSIM job is queued but has not run. */
  async paid(o: Parameters<Kit['order']>[0] = {}) {
    const order = await this.order(o), reference = await this.startPayment(order);
    await this.gatewaySays(reference, 'complete');
    await this.comeBack(reference);
    return { ...order, reference };
  }
  async delivered(o: Parameters<Kit['order']>[0] = {}) { const x = await this.paid(o); await this.drain(); return x; }
  async supplierWill(...scenarios: string[]) { const b = this.browser(); await b.ok(b.post('/mock/supplier/scenarios', { packageSlug: 'india-5gb-30d', scenarios })); }
  async state(id: string) { const o = await this.db.customerOrder.findUniqueOrThrow({ where: { id } }); return `${o.paymentStatus}/${o.fulfilmentStatus}/${o.deliveryStatus}`; }
}
export const checkout = (quoteId: string, email: string) => ({ quoteId, name: 'Sample Buyer', email, phone: '+977 9800000000', phoneSupportsEsim: true, acceptsTerms: true });

/** Gives a test file its own database, copied from the seeded template, and its own Redis numbers. */
export function testKit(redisDb: number, env: () => Record<string, string> = () => ({})): Kit {
  const kit = new Kit(), name = `simrayu_test_${process.pid}_${redisDb}`;
  const at = (database: string) => { const u = new URL(process.env.DATABASE_URL!); u.pathname = `/${database}`; return u.href; };
  const admin = async (sql: string) => { const c = new pg.Client({ connectionString: at('postgres') }); await c.connect(); try { await c.query(sql); } finally { await c.end(); } };
  before(async () => {
    assert.equal(process.env.APP_ENV, 'test', 'Run the tests with: npm run test:api');
    await admin(`CREATE DATABASE ${name} TEMPLATE simrayu_test_template`);
    kit.app = await createApi(loadConfig({ ...process.env, ...env(), DATABASE_URL: (kit.database = at(name)), REDIS_URL: `${process.env.REDIS_URL ?? 'redis://127.0.0.1:6380'}/${redisDb}` }));
    await kit.app.listen(0, '127.0.0.1');
    kit.base = `${(await kit.app.getUrl()).replace('[::1]', '127.0.0.1')}/v1`;
    const { redis } = kit.app.get(RateLimiter);
    if (redis.status !== 'ready') await new Promise<void>((resolve) => redis.once('ready', () => resolve()));
    kit.db = kit.app.get(Db); kit.jobs = kit.app.get(Jobs);
  });
  beforeEach(async () => { await kit.app.get(RateLimiter).redis.flushdb(); });
  after(async () => { await kit.app?.close(); await admin(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`); });
  return kit;
}
