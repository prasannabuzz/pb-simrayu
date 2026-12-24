import type { GatewayStatus, PaymentGateway, PaymentRef, PaymentStart, RefundResult } from './gateway.ts';
import { ask, whole } from './http.ts';

export interface KhaltiAccount { secretKey: string; environment: 'sandbox' | 'production'; baseUrl: string }

/** Khalti web checkout (KPG-2). Amounts are paisa. https://docs.khalti.com/khalti-epayment/ */
export class KhaltiGateway implements PaymentGateway {
  readonly code = 'khalti';
  readonly name = 'Khalti';
  readonly environment;
  readonly currencies = ['NPR' as const];
  readonly minimum = { NPR: 1000 };
  /** Khalti also has partial refunds, but its page says paisa and shows rupees. Until a sandbox refund settles that, a person sends them. */
  readonly refunds = 'full' as const;
  constructor(private readonly account: KhaltiAccount) { this.environment = account.environment; }

  private post(path: string, body: object) {
    return ask(`${this.account.baseUrl}/api${path}`, { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json', authorization: `Key ${this.account.secretKey}` } });
  }

  async start(p: PaymentStart) {
    const { status, body } = await this.post('/v2/epayment/initiate/', { return_url: p.returnUrl, website_url: new URL(p.returnUrl).origin, amount: p.amountMinor, purchase_order_id: p.merchantReference, purchase_order_name: `SIMrayu order ${p.orderNumber}` });
    if (status !== 200 || typeof body?.pidx !== 'string' || typeof body.payment_url !== 'string') throw new Error(`Khalti answered ${status} ${body?.error_key ?? body?.detail ?? ''}`);
    const ends = Date.parse(body.expires_at);
    return { action: { kind: 'redirect' as const, url: body.payment_url as string }, gatewayReference: body.pidx as string, expiresAt: new Date(ends || Date.now() + 60 * 60_000) };
  }

  async verify(p: PaymentRef): Promise<GatewayStatus> {
    if (!p.gatewayReference) return { state: 'failed' }; // Khalti never gave us a payment page, so nobody could pay.
    const { status, body } = await this.post('/v2/epayment/lookup/', { pidx: p.gatewayReference });
    // An expired or cancelled payment comes with status 400. That is an answer, not a fault.
    if ((status !== 200 && status !== 400) || body?.pidx !== p.gatewayReference) throw new Error(`Khalti answered ${status} ${body?.detail ?? ''}`);
    switch (String(body.status).toLowerCase()) {
      case 'completed':
        if (!body.transaction_id) throw new Error('Khalti gave no transaction number');
        if (body.refunded === true) return { state: 'check', reason: 'Khalti says this payment was refunded' };
        return { state: 'complete', transactionId: String(body.transaction_id), amountMinor: whole(body.total_amount), currency: 'NPR', feeMinor: whole(body.fee ?? 0) };
      case 'refunded': case 'partially refunded': return { state: 'check', reason: `Khalti says this payment was ${String(body.status).toLowerCase()}` };
      case 'expired': return { state: 'expired' };
      case 'user canceled': case 'canceled': return { state: 'cancelled' };
      case 'failed': return { state: 'failed' };
      default: return { state: 'pending' }; // Initiated, Pending, or a word we do not know. A person looks if it never ends.
    }
  }

  async refund(r: { transactionId: string; full: boolean }): Promise<RefundResult> {
    if (!r.full) return { state: 'refused', reason: 'Send part refunds in Khalti’s portal' };
    const { status, body } = await this.post(`/merchant-transaction/${encodeURIComponent(r.transactionId)}/refund/`, {});
    if (status >= 200 && status < 300) return { state: 'done', gatewayRefundId: `khalti:${r.transactionId}` }; // Khalti gives a refund no number of its own.
    // A payment made through a bank needs the payer's Khalti number, which we do not have. Finance does those in the portal.
    return status >= 400 && status < 500 ? { state: 'refused', reason: `Khalti refused the refund${typeof body?.detail === 'string' ? `: ${body.detail.slice(0, 200)}` : ''}` } : { state: 'unknown' };
  }
}
