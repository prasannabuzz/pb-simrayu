import type { ApiPlan, Currency } from './plans.ts';

/** An answer the page can act on. `code` is stable; `message` can be shown as it is. */
export class ApiError extends Error {
  constructor(readonly status: number, readonly code: string, message: string, readonly fields: Record<string, string> = {}) { super(message); }
}
export interface Customer { name: string; email: string; phone: string | null; marketing: boolean }
export interface Friends { on: boolean; friendPercent: number; rewardPercent: number; holdDays: number; maxPerYear: number; code: string | null; friends: number; rewards: { code: string; percent: number; endsAt: string; state: 'ready' | 'used' | 'ended' }[] }
export const messageOf = (e: unknown) => (e instanceof ApiError ? e.message : 'Something went wrong. Please try again.');

// ── Shapes ──
export type Stage = 'awaiting_payment' | 'checking_payment' | 'payment_not_completed' | 'expired' | 'refund_in_progress' | 'refunded' | 'cannot_deliver' | 'preparing' | 'ready';
export type Snapshot = Omit<ApiPlan, 'price'>;
export interface Order {
  number: string; environment: 'mock' | 'sandbox' | 'production'; createdAt: string; access: 'link' | 'full'; stage: Stage; payment: string; fulfilment: string; email: string; name?: string; phone?: string; esims?: { id: string }[];
  kind: 'sim' | 'topup'; topUpFor: { order: string } | null; package: Snapshot; quantity: number; currency: Currency; discountMinor: number; totalMinor: number; display: { currency: Currency; totalMinor: number }; priceHeldUntil: string;
  payments: { reference: string; method: string; status: string }[]; refunds: { status: 'requested' | 'processing' | 'manual' | 'completed' | 'rejected'; amountMinor: number; currency: Currency }[];
}
export interface OrderLine { number: string; createdAt: string; stage: Stage; kind: 'sim' | 'topup'; package: Snapshot; totalMinor: number; currency: Currency; esims: { id: string }[] }
export interface Esim { id: string; iccid: string; installation: { activationCode: string | null; smdpAddress: string | null; confirmationCode: string | null; iosUrl: string | null; androidUrl: string | null } | null }
export interface Usage { status: string; unlimited: boolean; totalMb: number | null; remainingMb: number | null; expiresAt: string | null; checkedAt: string }
export interface Quote { id: string; package: Snapshot; currency: Currency; subtotalMinor: number; discountMinor: number; totalMinor: number; coupon: { code: string; percent: number; reduced: boolean } | null; display: { currency: Currency; totalMinor: number }; expiresAt: string }
export interface Method { code: string; name: string; environment: string; automatic: boolean }
export interface BankAccount { bank: string; name: string; number: string; branch: string; hours: string }
export interface Started { reference: string; action: { kind: 'redirect'; url: string } | { kind: 'form'; url: string; fields: Record<string, string> } | { kind: 'bank_transfer'; account: BankAccount; reference: string }; expiresAt: string }

export const BANK = 'bank_transfer';
export const methodName = (code: string) => ({ mock: 'a test payment', [BANK]: 'bank transfer', khalti: 'Khalti', esewa: 'eSewa', stripe: 'card' })[code] ?? code;
/** How a customer reads each stage in a list. */
export const stageLabel: Record<Stage, { label: string; tone: 'good' | 'info' | 'warn' | 'bad' | 'neutral' }> = {
  awaiting_payment: { label: 'Waiting for payment', tone: 'warn' }, checking_payment: { label: 'Checking payment', tone: 'info' }, payment_not_completed: { label: 'Not paid', tone: 'warn' }, expired: { label: 'Closed', tone: 'neutral' },
  refund_in_progress: { label: 'Refund on its way', tone: 'warn' }, refunded: { label: 'Refunded', tone: 'neutral' }, cannot_deliver: { label: 'Can’t be delivered', tone: 'bad' }, preparing: { label: 'Getting ready', tone: 'info' }, ready: { label: 'Ready', tone: 'good' },
};

/** The headline of an order page: what is happening now, in a sentence. */
export function orderTitle(o: Pick<Order, 'stage' | 'payment' | 'payments' | 'kind'>): string {
  const last = o.payments[0], bank = last?.method === BANK, person = o.payment === 'review' || (bank && last.status === 'submitted');
  return { awaiting_payment: 'This order is waiting for payment', checking_payment: bank ? 'We’re checking your transfer' : person ? 'We’re checking your payment' : 'We’re confirming your payment', payment_not_completed: o.payment === 'cancelled' ? 'You cancelled the payment' : 'The payment didn’t go through', expired: 'This order has closed', refund_in_progress: 'Your refund is on its way', refunded: 'We sent your refund', cannot_deliver: 'We can’t deliver this plan', preparing: 'Getting your eSIM ready', ready: o.kind === 'topup' ? 'Data added' : 'Your eSIM is ready' }[o.stage];
}

// ── Paying ──
const known: Record<string, [string, string]> = {
  mock: ['Test payment', 'For trying the website. No money moves.'],
  khalti: ['Khalti', 'Wallet or mobile banking. Charged in NPR.'], esewa: ['eSewa', 'Wallet. Charged in NPR.'], stripe: ['Card', 'Visa or Mastercard. Charged in NPR.'],
  [BANK]: ['Bank transfer', 'A person checks each transfer, so delivery is not instant.'],
};
export const methodNote = (m: Pick<Method, 'code'>) => known[m.code]?.[1];
export const methodLabel = (m: Pick<Method, 'code' | 'name'>) => known[m.code]?.[0] ?? m.name;
export const payLabel = (m?: Method) => (!m ? 'Pay' : m.code === BANK ? 'Get bank details' : m.code === 'mock' ? 'Pay with a test payment' : m.code === 'stripe' ? 'Pay by card' : `Pay with ${methodLabel(m)}`);

// ── What a customer types ──
export const fields = { name: 'Name', email: 'Email', phone: 'Phone' } as const;
export type Field = keyof typeof fields;
/** What is wrong with one answer, or an empty string. The API checks again. */
export const problem = (k: Field, v: string) => k === 'name' ? (v.trim().length < 2 ? 'Enter your name' : '') : k === 'email' ? (/^\S+@\S+\.\S+$/.test(v.trim()) ? '' : 'Enter an email address like name@example.com') : v.replace(/\D/g, '').length < 7 ? 'Enter a phone number we can reach you on' : '';
