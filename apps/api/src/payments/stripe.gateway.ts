import type { IncomingHttpHeaders } from 'node:http';
import { hmac, safeEqual } from '../common/crypto.ts';
import type { GatewayEvent, GatewayStatus, PaymentGateway, PaymentRef, PaymentStart, RefundResult } from './gateway.ts';
import { ask, whole } from './http.ts';

export interface StripeAccount { secretKey: string; webhookSecret?: string; environment: 'sandbox' | 'production'; baseUrl: string }
const VERSION = '2026-12-16.endive';
const TOLERANCE_SECONDS = 300;

/** Stripe's hosted payment page, for cards. Amounts are paisa or cents. https://docs.stripe.com/api/checkout/sessions */
export class StripeGateway implements PaymentGateway {
  readonly code = 'stripe';
  readonly name = 'Card';
  readonly environment;
  readonly currencies = ['NPR' as const, 'USD' as const];
  readonly minimum = { USD: 50 };
  readonly refunds = 'partial' as const;
  constructor(private readonly account: StripeAccount) { this.environment = account.environment; }

  private call(method: 'GET' | 'POST', path: string, form?: Record<string, string>, key?: string) {
    return ask(`${this.account.baseUrl}/v1${path}`, { method, body: form && new URLSearchParams(form), headers: { authorization: `Bearer ${this.account.secretKey}`, 'stripe-version': VERSION, ...(key && { 'idempotency-key': key }) } });
  }
  private session(p: PaymentRef) { return `/checkout/sessions/${encodeURIComponent(p.gatewayReference!)}`; }

  async start(p: PaymentStart) {
    const ends = Math.floor(Date.now() / 1000) + 31 * 60; // Stripe's shortest is 30 minutes.
    const { status, body } = await this.call('POST', '/checkout/sessions', {
      mode: 'payment', 'payment_method_types[0]': 'card', client_reference_id: p.merchantReference, success_url: p.returnUrl, cancel_url: p.cancelUrl, expires_at: String(ends),
      'line_items[0][quantity]': '1', 'line_items[0][price_data][currency]': p.currency.toLowerCase(), 'line_items[0][price_data][unit_amount]': String(p.amountMinor), 'line_items[0][price_data][product_data][name]': `SIMrayu order ${p.orderNumber}`,
      'payment_intent_data[metadata][reference]': p.merchantReference,
    }, `start:${p.id}`);
    if (status !== 200 || typeof body?.id !== 'string' || typeof body.url !== 'string') throw new Error(`Stripe answered ${status} ${body?.error?.code ?? body?.error?.type ?? ''}`);
    return { action: { kind: 'redirect' as const, url: body.url as string }, gatewayReference: body.id as string, expiresAt: new Date(ends * 1000) };
  }

  async verify(p: PaymentRef): Promise<GatewayStatus> {
    if (!p.gatewayReference) return { state: 'failed' };
    const { status, body: s } = await this.call('GET', `${this.session(p)}?expand[]=payment_intent.latest_charge.balance_transaction`);
    if (status !== 200 || s?.id !== p.gatewayReference || s.client_reference_id !== p.merchantReference) throw new Error(`Stripe answered ${status} ${s?.error?.code ?? ''}`);
    if (s.payment_status === 'paid') {
      const intent = s.payment_intent, charge = intent?.latest_charge;
      if (!intent?.id) throw new Error('Stripe gave no payment number');
      if (charge?.amount_refunded > 0) return { state: 'check', reason: 'Stripe says this payment was refunded' };
      return { state: 'complete', transactionId: intent.id, amountMinor: whole(s.amount_total), currency: String(s.currency).toUpperCase(), feeMinor: fee(charge?.balance_transaction, s.currency) };
    }
    if (s.status === 'expired') return { state: 'expired' };
    if (s.status === 'complete' && ['requires_payment_method', 'canceled'].includes(s.payment_intent?.status)) return { state: 'failed' };
    return { state: 'pending' };
  }
  /** Closes Stripe's page first, so nobody can still pay on it. If they just did, Stripe says so. */
  async cancel(p: PaymentRef): Promise<GatewayStatus> {
    if (p.gatewayReference) await this.call('POST', `${this.session(p)}/expire`, {});
    const s = await this.verify(p);
    return s.state === 'expired' ? { state: 'cancelled' } : s;
  }

  async refund(r: { refundId: string; transactionId: string; amountMinor: number }): Promise<RefundResult> {
    const { status, body } = await this.call('POST', '/refunds', { payment_intent: r.transactionId, amount: String(r.amountMinor), 'metadata[refund_id]': r.refundId }, `refund:${r.refundId}`);
    if (status === 200 && body?.status === 'succeeded') return { state: 'done', gatewayRefundId: String(body.id) };
    if (status === 200 && !['failed', 'canceled'].includes(body?.status)) return { state: 'unknown', reason: 'Stripe took this refund but has not finished it. Check its dashboard, then record the refund number.' };
    if (status === 200 || (status >= 400 && status < 500 && status !== 409)) return { state: 'refused', reason: `Stripe refused the refund (${body?.failure_reason ?? body?.error?.code ?? status})` };
    return { state: 'unknown' };
  }

  verifyWebhook(raw: Buffer, headers: IncomingHttpHeaders): boolean {
    const secret = this.account.webhookSecret, header = headers['stripe-signature'];
    if (!secret || typeof header !== 'string') return false;
    const parts = header.split(',').map((x) => x.trim().split('=', 2)), at = parts.find(([k]) => k === 't')?.[1];
    if (!at || !/^\d+$/.test(at) || Math.abs(Date.now() / 1000 - Number(at)) > TOLERANCE_SECONDS) return false;
    const expected = hmac(secret, Buffer.concat([Buffer.from(`${at}.`), raw]));
    return parts.some(([k, v]) => k === 'v1' && !!v && safeEqual(v, expected));
  }
  parseWebhook(raw: Buffer): GatewayEvent {
    const e = JSON.parse(raw.toString('utf8')), o = e.data?.object ?? {}, dedupeKey = String(e.id ?? '');
    if (String(e.type).startsWith('checkout.session.')) return { dedupeKey, reference: o.client_reference_id ?? undefined };
    if (e.type === 'refund.failed') return { dedupeKey, failedRefundId: o.metadata?.refund_id ?? undefined };
    return { dedupeKey };
  }
}

/** Stripe takes its fee in the currency it pays us in, so it is turned back into the currency the customer paid. */
function fee(t: { fee?: number; currency?: string; exchange_rate?: number | null } | null | undefined, currency: string): number {
  if (!t?.fee) return 0;
  if (t.currency === currency) return t.fee;
  return t.exchange_rate ? Math.round(t.fee / t.exchange_rate) : 0;
}
