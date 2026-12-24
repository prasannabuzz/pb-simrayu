// The contract in docs/06-payments.md.
import type { IncomingHttpHeaders } from 'node:http';
import type { Currency, Environment } from '../generated/prisma/client.ts';

export type PayAction =
  | { kind: 'redirect'; url: string }
  | { kind: 'form'; url: string; fields: Record<string, string> }
  | { kind: 'bank_transfer'; account: { bank: string; name: string; number: string; branch: string; hours: string }; reference: string };
export interface PaymentRef { merchantReference: string; gatewayReference: string | null; amountMinor: number; currency: Currency; expiresAt: Date | null }
/** Where the gateway sends the browser afterwards. Both addresses already say which payment they are about. */
export interface PaymentStart extends PaymentRef { id: string; orderNumber: string; returnUrl: string; cancelUrl: string }
/** What the gateway's own server says. Amounts are already in paisa or cents. */
export type GatewayStatus =
  | { state: 'complete'; transactionId: string; amountMinor: number; currency: string; feeMinor: number }
  /** Something only a person can judge, such as money that already went back. */
  | { state: 'check'; reason: string }
  | { state: 'pending' }
  | { state: 'failed' | 'cancelled' | 'expired' };
/** `unknown` means the refund may have happened. It is never sent again without a person checking. */
export type RefundResult = { state: 'done'; gatewayRefundId: string } | { state: 'refused'; reason: string } | { state: 'unknown'; reason?: string };
/** News from a gateway. It only says where to look. We still ask the gateway itself. */
export interface GatewayEvent { dedupeKey: string; reference?: string; failedRefundId?: string }

export interface PaymentGateway {
  readonly code: string;
  readonly name: string;
  readonly environment: Environment;
  readonly currencies: Currency[];
  readonly refunds: 'none' | 'full' | 'partial';
  /** The smallest payment it takes. */
  readonly minimum?: Partial<Record<Currency, number>>;
  start(p: PaymentStart): Promise<{ action: PayAction; gatewayReference: string | null; expiresAt: Date }>;
  /** Throws if the gateway cannot be reached, which is not the same as "failed". */
  verify(p: PaymentRef): Promise<GatewayStatus>;
  /** The customer pressed cancel. Closes the attempt if it can, and says what is true now, which may be that they paid. */
  cancel?(p: PaymentRef): Promise<GatewayStatus>;
  refund?(r: { refundId: string; transactionId: string; amountMinor: number; currency: Currency; full: boolean }): Promise<RefundResult>;
  verifyWebhook?(raw: Buffer, headers: IncomingHttpHeaders): boolean;
  parseWebhook?(raw: Buffer): GatewayEvent;
}
export const GATEWAYS = Symbol('payment gateways');
