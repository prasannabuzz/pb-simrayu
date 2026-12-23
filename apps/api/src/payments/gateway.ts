// The contract in docs/06-payments.md.
import type { Currency, Environment } from '../generated/prisma/client.ts';

export type PayAction =
  | { kind: 'redirect'; url: string }
  | { kind: 'form'; url: string; fields: Record<string, string> }
  | { kind: 'bank_transfer'; account: { bank: string; name: string; number: string; branch: string; hours: string }; reference: string };
export interface PaymentRef { merchantReference: string; gatewayReference: string | null; amountMinor: number; currency: Currency }
/** What the gateway's own server says. Amounts are already in paisa or cents. */
export type GatewayStatus =
  | { state: 'complete'; transactionId: string; amountMinor: number; currency: string; feeMinor: number }
  | { state: 'pending' | 'failed' | 'cancelled' | 'expired' };
/** `unknown` means the refund may have happened. It is never sent again without a person checking. */
export type RefundResult = { state: 'done'; gatewayRefundId: string } | { state: 'refused'; reason: string } | { state: 'unknown' };

export interface PaymentGateway {
  readonly code: string;
  readonly name: string;
  readonly environment: Environment;
  readonly currencies: Currency[];
  readonly refunds: 'none' | 'full' | 'partial';
  start(p: PaymentRef & { orderNumber: string; returnUrl: string }): Promise<{ action: PayAction; gatewayReference: string | null; expiresAt: Date }>;
  /** Reads which payment a returning browser is talking about. It proves nothing about the money. */
  identify(query: Record<string, string>): string | null;
  /** Throws if the gateway cannot be reached, which is not the same as "failed". */
  verify(p: PaymentRef): Promise<GatewayStatus>;
  refund?(r: { refundId: string; transactionId: string; amountMinor: number; currency: Currency; full: boolean }): Promise<RefundResult>;
}
export const GATEWAYS = Symbol('payment gateways');
