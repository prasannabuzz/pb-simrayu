import type { Db } from '../db/db.service.ts';
import type { GatewayStatus, PaymentGateway, PaymentRef, RefundResult } from './gateway.ts';

export interface MockPayment { status: GatewayStatus | { state: 'down' }; refund?: RefundResult['state'] }

/** Its own server is the database, and /v1/mock/pay is its payment page. Nothing here moves money. */
export class MockGateway implements PaymentGateway {
  readonly code = 'mock';
  readonly name = 'Test payment (no money moves)';
  readonly environment = 'mock' as const;
  readonly currencies = ['NPR' as const, 'USD' as const];
  readonly refunds = 'partial' as const;
  constructor(private readonly db: Db, private readonly payPage: string) {}

  async read(reference: string) { return (await this.db.mockState.findUnique({ where: { key: `pay:${reference}` } }))?.value as unknown as MockPayment | undefined; }
  async write(reference: string, value: MockPayment) { await this.db.mockState.upsert({ where: { key: `pay:${reference}` }, create: { key: `pay:${reference}`, value: value as object }, update: { value: value as object } }); }

  async start(p: PaymentRef) {
    await this.write(p.merchantReference, { status: { state: 'pending' } });
    return { action: { kind: 'redirect' as const, url: `${this.payPage}/${p.merchantReference}` }, gatewayReference: `MOCKPAY-${p.merchantReference}`, expiresAt: new Date(Date.now() + 60 * 60_000) };
  }
  identify(query: Record<string, string>) { return query.reference ?? null; }
  async verify(p: PaymentRef): Promise<GatewayStatus> {
    const s = (await this.read(p.merchantReference))?.status ?? { state: 'failed' };
    if (s.state === 'down') throw new Error('The mock gateway is down');
    return s;
  }
  async refund(r: { refundId: string; transactionId: string }): Promise<RefundResult> {
    const state = ((await this.db.mockState.findUnique({ where: { key: `refund:${r.transactionId}` } }))?.value as { state: RefundResult['state'] } | null)?.state ?? 'done';
    if (state === 'refused') return { state, reason: 'Refused by the mock gateway' };
    return state === 'unknown' ? { state } : { state: 'done', gatewayRefundId: `MOCKREFUND-${r.refundId}` };
  }
}
