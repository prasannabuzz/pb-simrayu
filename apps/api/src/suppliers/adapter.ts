// The contract in docs/05-suppliers-and-airalo.md. Supplier field names never leave an adapter.
import type { DestinationKind, Environment, PackageKind } from '../generated/prisma/client.ts';

export interface PlanAttributes {
  dataMb: number | null; unlimited: boolean; days: number; voiceMinutes: number | null; sms: number | null;
  /** null means the supplier did not say. */
  has5g: boolean | null; hotspot: boolean | null; rechargeable: boolean | null; activation: string | null; fairUse: string | null;
}
export interface NormalizedPackage {
  externalId: string; kind: PackageKind; parentExternalIds: string[];
  location: { externalId: string; name: string; kind: DestinationKind };
  title: string; operator: string; attributes: PlanAttributes;
  /** Decimal text, so no amount passes through floating point. */
  netCost: string; recommendedRetail: string | null; minimumPrice: string | null; currency: 'USD';
  raw: unknown;
}
export interface SupplierOrderRequest { ourReference: string; externalPackageId: string; quantity: number; topUpIccid?: string }
export interface Installation { activationCode: string; smdpAddress: string; confirmationCode?: string; iosUrl?: string; androidUrl?: string }
export interface SupplierEsim { iccid: string; installation: Installation | null }
/** `esims` holds the new eSIMs. A top-up order has none. */
export interface SupplierOrderInfo { externalOrderId: string; ourReference: string; esims: SupplierEsim[] }
export type RejectReason = 'no_credit' | 'maintenance' | 'low_stock' | 'out_of_stock' | 'invalid' | 'blocked' | 'rate_limited' | 'other';
export type SupplierOrderResult =
  | { state: 'fulfilled'; order: SupplierOrderInfo }
  | { state: 'accepted'; externalRequestId: string }
  | { state: 'rejected'; reason: RejectReason; retryable: boolean; retryAfterMs?: number }
  /** A timeout or an unclear answer: the order may or may not exist. Never treat this as a failure. */
  | { state: 'unknown'; detail: string };
export interface Usage { status: 'not_active' | 'active' | 'finished' | 'expired' | 'unavailable'; unlimited: boolean; totalMb: number | null; remainingMb: number | null; expiresAt: Date | null }
export interface SupplierEvent { dedupeKey: string; kind: 'order' | 'low_data' | 'low_credit' | 'other'; ourReference?: string; iccid?: string }

export interface SupplierAdapter {
  readonly code: string;
  readonly name: string;
  readonly environment: Environment;
  syncCatalogue(): AsyncIterable<NormalizedPackage>;
  createOrder(r: SupplierOrderRequest): Promise<SupplierOrderResult>;
  /** Must match the whole reference. Throws if the supplier cannot be asked, which is not the same as "no such order". */
  findOrderByReference(ourReference: string): Promise<SupplierOrderInfo | null>;
  getInstallation(iccid: string): Promise<Installation | null>;
  getUsage?(iccid: string): Promise<Usage>;
  verifyWebhook?(rawBody: Buffer, headers: Record<string, string | string[] | undefined>): boolean;
  parseWebhook?(rawBody: Buffer): SupplierEvent;
}
