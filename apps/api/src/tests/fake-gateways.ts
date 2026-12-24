import { createHmac, randomUUID } from 'node:crypto';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';

// Small copies of Khalti, eSewa and Stripe on one address, with the shapes from their documentation (24 December 2026). eSewa's site was closed to us, so its part follows public integrations and one real answer.
export const KEYS = { khalti: 'fake-khalti-key', esewa: '8gBm/:&EnhH.1/q', stripe: 'sk_test_fake', webhook: 'whsec_fake' };
export interface FakePayment { id: string; reference: string; amount: number; currency: string; status: string; transaction: string | null; refunded: number; fields: Record<string, string> }

export class FakeGateways {
  url = ''; payments = new Map<string, FakePayment>(); seen: { path: string; headers: IncomingMessage['headers']; body: any }[] = [];
  /** The next answer to a request whose path contains this, instead of the usual one. */
  next: { path: string; status: number; body?: unknown; hangUp?: boolean }[] = [];
  refundStatus = 'succeeded';
  private readonly server = createServer((q, s) => { this.answer(q, s).catch((e) => { s.statusCode = 500; s.end(String(e)); }); });
  async start() { await new Promise<void>((r) => this.server.listen(0, '127.0.0.1', r)); this.url = `http://127.0.0.1:${(this.server.address() as AddressInfo).port}`; return this; }
  async stop() { this.server.closeAllConnections(); await new Promise((r) => this.server.close(r)); }
  /** What the customer does on the payment page. */
  set(id: string, status: string, change: Partial<FakePayment> = {}) { Object.assign(this.payments.get(id)!, { status, ...(/^(Completed|COMPLETE|paid)$/.test(status) && { transaction: randomUUID().slice(0, 8) }), ...change }); }
  /** The browser sends eSewa's form. */
  async submit(action: { url: string; fields: Record<string, string> }) { return (await fetch(action.url, { method: 'POST', body: new URLSearchParams(action.fields), redirect: 'manual' })).status; }

  private async answer(q: IncomingMessage, s: ServerResponse) {
    const url = new URL(q.url!, this.url), chunks: Buffer[] = [];
    for await (const c of q) chunks.push(c as Buffer);
    const raw = Buffer.concat(chunks).toString(), json = (q.headers['content-type'] ?? '').includes('json');
    const body: any = json ? JSON.parse(raw || '{}') : Object.fromEntries(new URLSearchParams(raw)), path = url.pathname;
    this.seen.push({ path: q.url!, headers: q.headers, body });
    const send = (status: number, b: unknown, headers: Record<string, string> = {}) => { s.writeHead(status, { 'content-type': 'application/json', ...headers }); s.end(JSON.stringify(b)); };
    const i = this.next.findIndex((n) => path.includes(n.path));
    if (i >= 0) { const [n] = this.next.splice(i, 1); if (n!.hangUp) { q.socket.destroy(); return; } return send(n!.status, n!.body ?? {}); }

    // ── The payment pages, for the browser checks ──
    if (path.startsWith('/page/')) {
      const p = this.payments.get(path.split('/')[2]!)!, act = url.searchParams.get('do'), f = p.fields, paid = act === 'pay';
      if (!act) { s.writeHead(200, { 'content-type': 'text/html' }); s.end(`<!doctype html><html lang="en"><title>Pretend payment</title><link rel="icon" href="data:,"><h1>Pretend payment page</h1><p>${p.currency} ${p.amount}</p><a href="?do=pay">Pay</a> <a href="?do=cancel">Cancel</a>`); return; }
      const kind = f.return_url ? 'khalti' : f.failure_url ? 'esewa' : 'stripe';
      if (paid) this.set(p.id, { khalti: 'Completed', esewa: 'COMPLETE', stripe: 'paid' }[kind]); else if (kind === 'khalti') this.set(p.id, 'User canceled');
      // Each one adds to the address in its own way, as the real ones do.
      const to = kind === 'khalti' ? `${f.return_url}?pidx=${p.id}&status=${paid ? 'Completed' : 'User%20canceled'}` : kind === 'esewa' ? (paid ? `${f.success_url}?data=${Buffer.from('{"status":"COMPLETE"}').toString('base64')}` : f.failure_url!) : paid ? f.success_url! : f.cancel_url!;
      s.writeHead(303, { location: to }); s.end(); return;
    }
    // ── Khalti ──
    if (path.startsWith('/api/v2/epayment/') || path.startsWith('/api/merchant-transaction/')) {
      if (q.headers.authorization !== `Key ${KEYS.khalti}`) return send(401, { detail: 'Invalid token.', status_code: 401 });
      if (path.endsWith('/initiate/')) {
        if (!Number.isInteger(body.amount)) return send(400, { amount: ['A valid integer is required.'], error_key: 'validation_error' });
        const id = randomUUID().replaceAll('-', '').slice(0, 22);
        this.payments.set(id, { id, reference: body.purchase_order_id, amount: body.amount, currency: 'NPR', status: 'Initiated', transaction: null, refunded: 0, fields: body });
        return send(200, { pidx: id, payment_url: `${this.url}/page/${id}`, expires_at: new Date(Date.now() + 1_800_000).toISOString(), expires_in: 1800 });
      }
      if (path.endsWith('/lookup/')) {
        const p = this.payments.get(body.pidx);
        if (!p) return send(404, { detail: 'Not found.', error_key: 'validation_error' });
        return send(['Expired', 'User canceled'].includes(p.status) ? 400 : 200, { pidx: p.id, total_amount: p.amount, status: p.status, transaction_id: p.transaction, fee: p.status === 'Completed' ? 300 : 0, refunded: p.status === 'Refunded' });
      }
      const p = [...this.payments.values()].find((x) => x.transaction === path.split('/')[3]);
      if (!p) return send(404, { detail: 'Not found.' });
      p.status = 'Refunded'; p.refunded = p.amount;
      return send(200, { detail: 'Transaction refund successful.' });
    }
    // ── eSewa ──
    if (path === '/api/epay/main/v2/form') {
      const want = createHmac('sha256', KEYS.esewa).update(body.signed_field_names.split(',').map((k: string) => `${k}=${body[k]}`).join(',')).digest('base64');
      if (want !== body.signature) return send(400, { code: 'ES104', message: 'Invalid payload signature.' });
      this.payments.set(body.transaction_uuid, { id: body.transaction_uuid, reference: '', amount: Number(body.total_amount), currency: 'NPR', status: 'PENDING', transaction: null, refunded: 0, fields: body });
      s.writeHead(302, { location: `/page/${body.transaction_uuid}` }); s.end(); return;
    }
    if (path === '/api/epay/transaction/status/') {
      const uuid = url.searchParams.get('transaction_uuid')!, p = this.payments.get(uuid), found = p && p.fields.total_amount === url.searchParams.get('total_amount');
      return send(200, { product_code: url.searchParams.get('product_code'), transaction_uuid: uuid, total_amount: found ? p.amount : Number(url.searchParams.get('total_amount')), status: found ? p.status : 'NOT_FOUND', ref_id: found ? p.transaction : null });
    }
    // ── Stripe ──
    if (q.headers.authorization !== `Bearer ${KEYS.stripe}`) return send(401, { error: { type: 'invalid_request_error' } });
    const session = (p: FakePayment) => ({
      id: p.id, object: 'checkout.session', url: `${this.url}/page/${p.id}`, client_reference_id: p.reference, amount_total: p.amount, currency: p.currency, status: { open: 'open', paid: 'complete', expired: 'expired', declined: 'complete', slow: 'complete' }[p.status], payment_status: p.status === 'paid' ? 'paid' : 'unpaid',
      payment_intent: p.status === 'open' || p.status === 'expired' ? null : { id: `pi_${p.transaction}`, status: p.status === 'paid' ? 'succeeded' : p.status === 'slow' ? 'processing' : 'requires_payment_method', latest_charge: { amount_refunded: p.refunded, balance_transaction: { fee: 20, currency: 'usd', exchange_rate: p.currency === 'usd' ? null : 0.008 } } },
    });
    if (path === '/v1/checkout/sessions' && q.method === 'POST') {
      const id = `cs_test_${randomUUID().slice(0, 8)}`;
      this.payments.set(id, { id, reference: body.client_reference_id, amount: Number(body['line_items[0][price_data][unit_amount]']), currency: body['line_items[0][price_data][currency]'], status: 'open', transaction: null, refunded: 0, fields: body });
      return send(200, session(this.payments.get(id)!));
    }
    if (path === '/v1/refunds') {
      const p = [...this.payments.values()].find((x) => `pi_${x.transaction}` === body.payment_intent)!;
      p.refunded += Number(body.amount);
      return send(200, { id: `re_${randomUUID().slice(0, 8)}`, status: this.refundStatus });
    }
    const [, , , , id, action] = path.split('/'), p = this.payments.get(id!);
    if (!p) return send(404, { error: { code: 'resource_missing' } });
    if (action === 'expire') { if (p.status !== 'open') return send(400, { error: { type: 'invalid_request_error' } }); p.status = 'expired'; }
    return send(200, session(p));
  }
}
/** A webhook signed the way Stripe does. */
export function stripeSigned(event: object, at = Math.floor(Date.now() / 1000), key = KEYS.webhook) {
  const body = JSON.stringify(event);
  return { body, signature: `t=${at},v1=${createHmac('sha256', key).update(`${at}.${body}`).digest('hex')},v0=old` };
}
