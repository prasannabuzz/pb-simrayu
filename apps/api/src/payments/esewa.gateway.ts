import { createHmac, randomUUID } from 'node:crypto';
import type { GatewayStatus, PaymentGateway, PaymentRef, PaymentStart } from './gateway.ts';
import { ask, toMinor } from './http.ts';

export interface EsewaAccount { productCode: string; secretKey: string; environment: 'sandbox' | 'production'; formBase: string; statusBase: string }
const HOLD_MS = 30 * 60_000;
const SIGNED = 'total_amount,transaction_uuid,product_code';

/** Whole rupees without decimals. eSewa compares this as text, so the form and the status check must write it the same way. */
export const rupees = (minor: number) => (minor % 100 ? (minor / 100).toFixed(2) : String(minor / 100));
export const sign = (key: string, message: string) => createHmac('sha256', key).update(message).digest('base64');

/**
 * eSewa ePay v2. Amounts are rupees. eSewa has no refund service, so Finance refunds in its portal.
 * It also sends a signed `data` value back with the browser. We do not need it, because we always ask eSewa itself.
 */
export class EsewaGateway implements PaymentGateway {
  readonly code = 'esewa';
  readonly name = 'eSewa';
  readonly environment;
  readonly currencies = ['NPR' as const];
  readonly refunds = 'none' as const;
  constructor(private readonly account: EsewaAccount) { this.environment = account.environment; }

  async start(p: PaymentStart) {
    // Every developer shares eSewa's test account, so our own reference alone could already be taken there.
    const uuid = `${p.merchantReference}-${randomUUID().slice(0, 8)}`, total = rupees(p.amountMinor), { productCode, secretKey, formBase } = this.account;
    const fields = {
      amount: total, tax_amount: '0', product_service_charge: '0', product_delivery_charge: '0', total_amount: total, transaction_uuid: uuid, product_code: productCode, success_url: p.returnUrl, failure_url: p.cancelUrl,
      signed_field_names: SIGNED, signature: sign(secretKey, `total_amount=${total},transaction_uuid=${uuid},product_code=${productCode}`),
    };
    return { action: { kind: 'form' as const, url: `${formBase}/api/epay/main/v2/form`, fields }, gatewayReference: uuid, expiresAt: new Date(Date.now() + HOLD_MS) };
  }

  private async look(p: PaymentRef): Promise<GatewayStatus | { state: 'unpaid' }> {
    if (!p.gatewayReference) return { state: 'failed' };
    const { status, body } = await ask(`${this.account.statusBase}/api/epay/transaction/status/?${new URLSearchParams({ product_code: this.account.productCode, total_amount: rupees(p.amountMinor), transaction_uuid: p.gatewayReference })}`);
    if (status !== 200 || body?.transaction_uuid !== p.gatewayReference || body.product_code !== this.account.productCode) throw new Error(`eSewa answered ${status}`);
    switch (body.status) {
      case 'COMPLETE':
        if (!body.ref_id) throw new Error('eSewa gave no transaction number');
        return { state: 'complete', transactionId: String(body.ref_id), amountMinor: toMinor(body.total_amount), currency: 'NPR', feeMinor: 0 }; // eSewa does not say what it charged us.
      case 'FULL_REFUND': case 'PARTIAL_REFUND': return { state: 'check', reason: `eSewa says this payment was ${body.status === 'FULL_REFUND' ? 'refunded' : 'partly refunded'}` };
      case 'CANCELED': return { state: 'cancelled' };
      case 'NOT_FOUND': case 'PENDING': return { state: 'unpaid' };
      default: return { state: 'pending' }; // AMBIGUOUS, or a word we do not know. A person looks if it never ends.
    }
  }
  /**
   * "Not found" and "pending" both mean the customer has not paid yet. An abandoned payment may stay that way for ever, so when time is up it counts as over.
   * Payments asks twice more after that, in case someone paid late.
   */
  async verify(p: PaymentRef): Promise<GatewayStatus> {
    const s = await this.look(p);
    return s.state !== 'unpaid' ? s : { state: p.expiresAt && p.expiresAt.getTime() < Date.now() ? 'expired' : 'pending' };
  }
  async cancel(p: PaymentRef): Promise<GatewayStatus> {
    const s = await this.look(p);
    return s.state === 'unpaid' ? { state: 'cancelled' } : s;
  }
}
