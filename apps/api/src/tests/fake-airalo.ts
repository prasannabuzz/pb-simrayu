import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';

// A small copy of Airalo's sandbox, with the shapes and wording from its public documentation (24 December 2026).
export const CREDENTIALS = { clientId: 'fake-client', clientSecret: 'fake-secret' };
interface Order { id: number; description: string; package_id: string; type: 'sim' | 'topup'; iccid?: string; sims: string[]; status: string }
type Special = { status: number; body?: unknown; headers?: Record<string, string>; /** Makes the order anyway. */ creates?: boolean; /** Closes the connection instead of answering. */ hangUp?: boolean };
const net = [{ name: 'Airtel', types: ['4G', '5G'] }, { name: 'Jio', types: ['4G'] }];
const plan = (id: string, type: 'sim' | 'topup', gb: number | null, day: number, netCost: number, extra: object = {}) => ({
  id, type, price: netCost * 200, net_price: netCost * 150, amount: gb === null ? 0 : gb * 1024, day, is_unlimited: gb === null, title: `${gb ?? 'Unlimited'} GB - ${day} days`, data: `${gb ?? 'Unlimited'} GB`, short_info: null, voice: null, text: null,
  is_fair_usage_policy: gb === null, fair_usage_policy: gb === null ? '2 GB a day' : null, qr_installation: '<p>long guide</p>', manual_installation: '<p>long guide</p>', prices: { net_price: { USD: netCost, EUR: netCost * 0.9 }, recommended_retail_price: { USD: netCost * 1.5, EUR: netCost * 1.4 } }, ...extra,
});
const operator = (title: string, type: string, coverages: object[], packages: object[], extra: object = {}) => ({ id: 1, title, type, plan_type: 'data', activation_policy: 'first-usage', is_kyc_verify: false, rechargeability: true, coverages, countries: [], packages, ...extra });
export const CATALOGUE = [
  { slug: 'india', country_code: 'IN', title: 'India', operators: [operator('Namaste', 'local', [{ name: 'IN', code: 'IN', networks: net }], [plan('namaste-7days-1gb', 'sim', 1, 7, 2.5), plan('namaste-30days-5gb', 'sim', 5, 30, 8.1), plan('namaste-7days-1gb-topup', 'topup', 1, 7, 2.4, { is_fair_usage_policy: undefined, voice: undefined, price: undefined }), { id: 'broken', type: 'sim' }])] },
  { slug: 'japan', country_code: 'JP', title: 'Japan', operators: [operator('Moshi', 'local', [{ name: 'JP', code: 'JP', networks: [{ name: 'KDDI', types: ['4G'] }] }], [plan('moshi-10days-unlimited', 'sim', null, 10, 12)], { activation_policy: 'installation' }), operator('Checked', 'local', [], [plan('kyc-7days-1gb', 'sim', 1, 7, 1)], { is_kyc_verify: true })] },
  { slug: 'europe', country_code: '', title: 'Europe', operators: [operator('Eurolink', 'global', [{ name: 'FR', code: 'FR', networks: [{ name: 'Orange', types: ['5G'] }] }, { name: 'DE', code: 'DE', networks: [{ name: 'O2', types: ['4G'] }] }], [plan('eurolink-30days-3gb', 'sim', 3, 30, 9, { voice: 30, text: 10 })])] },
];
const TEST_PACKAGES: Record<string, [number, string]> = {
  'test-insufficient-balance-7days-1gb': [11, 'Insufficient Airalo credit'], 'test-maintenance-mode-7days-1gb': [13, 'The operator is currently undergoing maintenance.'], 'test-disabled-top-up-7days-1gb': [23, 'Top-up is disabled'],
  'test-not-enough-7days-1gb': [33, 'Insufficient stock of eSIMs remaining.'], 'test-out-of-stock-7days-1gb': [34, 'The requested operator package is currently out of stock.'],
};

export class FakeAiralo {
  url = ''; orders: Order[] = []; tokens = 0; seen: string[] = []; refunds: Record<string, string>[] = []; optIns: any[] = []; balance = 500;
  /** false behaves like a production account: it does not know the test packages. */
  sandbox = true;
  /** What to answer to the next orders, instead of the usual. */
  next: Special[] = [];
  usage: Record<string, object> = {};
  searchFails = false; pricing: unknown = { model: 'net_pricing', discount_percentage: 0 }; stripNet = false; perPage = 2;
  private valid = new Set<string>();
  private readonly server = createServer((q, s) => { this.answer(q, s).catch((e) => { s.statusCode = 500; s.end(String(e)); }); });
  async start() { await new Promise<void>((r) => this.server.listen(0, '127.0.0.1', r)); this.url = `http://127.0.0.1:${(this.server.address() as AddressInfo).port}`; return this; }
  async stop() { this.server.closeAllConnections(); await new Promise((r) => this.server.close(r)); }
  forgetTokens() { this.valid.clear(); }
  /** Orders a customer would have an eSIM or data from. */
  made(reference: string) { return this.orders.filter((o) => o.description === reference); }

  private async answer(q: IncomingMessage, s: ServerResponse) {
    const url = new URL(q.url!, this.url), chunks: Buffer[] = [];
    for await (const c of q) chunks.push(c as Buffer);
    const raw = Buffer.concat(chunks), type = q.headers['content-type'] ?? '';
    const form: Record<string, string> = {};
    if (type.startsWith('multipart/')) for (const [k, v] of await new Response(raw, { headers: { 'content-type': type } }).formData()) form[k] = form[k] ? `${form[k]},${v}` : String(v);
    this.seen.push(`${q.method} ${url.pathname}`);
    const send = (status: number, body: unknown, headers: Record<string, string> = {}) => { s.writeHead(status, { 'content-type': 'application/json', ...headers }); s.end(typeof body === 'string' ? body : JSON.stringify(body)); };
    const ok = (data: unknown, more: object = {}) => send(200, { data, meta: { message: 'success' }, ...more });

    if (url.pathname === '/v2/token') {
      this.tokens++;
      if (form.client_id !== CREDENTIALS.clientId) return send(422, { data: { client_id: 'The selected client id is invalid.' }, meta: { message: 'the parameter is invalid' } });
      if (form.client_secret !== CREDENTIALS.clientSecret) return send(401, { data: [], meta: { message: 'Client authentication failed' } });
      const token = `token-${this.tokens}`;
      this.valid.add(token);
      return ok({ token_type: 'Bearer', expires_in: 31622400, access_token: token });
    }
    if (!this.valid.has((q.headers.authorization ?? '').replace('Bearer ', ''))) return send(401, { data: [], meta: { message: 'Authentication failed.' } });

    const [, , kind, id, sub] = url.pathname.split('/');
    if (q.method === 'GET' && kind === 'packages') {
      const n = Number(url.searchParams.get('page') ?? 1), list = structuredClone(CATALOGUE).slice((n - 1) * this.perPage, n * this.perPage);
      if (this.stripNet) for (const l of list) for (const o of l.operators) for (const p of o.packages as any[]) { delete p.net_price; if (p.prices) delete p.prices.net_price; }
      // The documentation shows page 2 as an object with numbered keys.
      return send(200, { pricing: this.pricing, data: n === 1 ? list : Object.fromEntries(list.map((x, i) => [String((n - 1) * this.perPage + i), x])), links: {}, meta: { current_page: n, last_page: Math.ceil(CATALOGUE.length / this.perPage), total: CATALOGUE.length } });
    }
    if (q.method === 'POST' && kind === 'orders') {
      const top = id === 'topups', make = () => { const n = 1000 + this.orders.length, o: Order = { id: n, description: form.description!, package_id: form.package_id!, type: top ? 'topup' : 'sim', iccid: form.iccid, sims: top ? [] : Array.from({ length: Number(form.quantity) }, (_, i) => `8944000000${n}${i}`), status: 'completed' }; this.orders.push(o); return o; };
      const test = this.sandbox ? TEST_PACKAGES[form.package_id!] : undefined;
      if (test) return send(422, { code: test[0], reason: test[1] });
      const special = this.next.shift();
      if (special) { if (special.creates) make(); if (special.hangUp) { s.destroy(); return; } return send(special.status, special.body ?? '', special.headers); }
      if (!CATALOGUE.some((l) => l.operators.some((o) => o.packages.some((p: any) => p.id === form.package_id && p.type === (top ? 'topup' : 'sim'))))) return send(422, { data: { package_id: 'The selected package is invalid.' }, meta: { message: 'the parameter is invalid' } });
      return ok(this.show(make(), true));
    }
    if (q.method === 'GET' && kind === 'orders') {
      if (this.searchFails) return send(503, '<html>Service unavailable</html>');
      const part = url.searchParams.get('filter[description]') ?? '';
      return ok(this.orders.filter((o) => o.description.includes(part)).map((o) => ({ ...this.show(o, false), status: { name: o.status, slug: o.status } })));
    }
    if (q.method === 'GET' && kind === 'sims') {
      if (!this.orders.some((o) => o.sims.includes(id!))) return send(404, { data: { iccid: 'Not found' }, meta: { message: 'Not found' } });
      if (sub === 'usage') return ok(this.usage[id!] ?? { remaining: 1024, total: 1024, expired_at: null, is_unlimited: false, status: 'NOT_ACTIVE', remaining_voice: 0, remaining_text: 0, total_voice: 0, total_text: 0 });
      if (sub === 'topups') return ok(CATALOGUE[0]!.operators[0]!.packages.filter((p: any) => p.type === 'topup'));
      return ok(this.sim(id!, true));
    }
    if (kind === 'balance') return ok({ balances: { name: 'balance', availableBalance: { amount: this.balance, currency: 'USD' } } });
    if (kind === 'refund') { this.refunds.push(form); return send(202, { data: { refund_id: String(this.refunds.length), created_at: '2026-12-24 10:00' }, meta: { message: 'success' } }); }
    if (kind === 'notifications') { this.optIns.push(JSON.parse(raw.toString())); return ok({}); }
    return send(404, { data: [], meta: { message: 'Not found' } });
  }
  private sim(iccid: string, links: boolean) { const qrcode = `LPA:1$lpa.airalo.com$TEST${iccid}`; return { id: 1, iccid, lpa: 'lpa.airalo.com', matching_id: `TEST${iccid}`, qrcode, confirmation_code: null, ...(links && { direct_apple_installation_url: `https://esimsetup.apple.com/esim_qrcode_provisioning?carddata=${qrcode}` }) }; }
  private show(o: Order, links: boolean) { return { id: o.id, code: `20261224-${o.id}`, description: o.description, package_id: o.package_id, quantity: o.sims.length || 1, type: o.type, ...(o.type === 'sim' && { sims: o.sims.map((i) => this.sim(i, links)) }) }; }
}
