'use client';
import type { ApiPlan, Currency } from './plans';

/** An answer the page can act on. `code` is stable; `message` can be shown as it is. */
export class ApiError extends Error {
  constructor(readonly status: number, readonly code: string, message: string, readonly fields: Record<string, string> = {}) { super(message); }
}
export interface Customer { name: string; email: string; phone: string | null; marketing: boolean }
export interface Friends { on: boolean; friendPercent: number; rewardPercent: number; holdDays: number; maxPerYear: number; code: string | null; friends: number; rewards: { code: string; percent: number; endsAt: string; state: 'ready' | 'used' | 'ended' }[] }
export interface Session { customer: Customer | null; csrfToken: string | null }
interface Options { method?: 'GET' | 'POST' | 'PATCH'; body?: unknown; token?: string; key?: string }

let base = '', csrf: string | null = null, session: Promise<Session> | null = null;
export const setApi = (url: string) => { base = url; };
export const setCsrf = (token: string | null) => { csrf = token; };

/** Who is signed in. Asked once for each visit. */
export const getSession = () => (session ??= api<Session>('/auth/session').then((s) => { csrf = s.csrfToken; return s; }, (e) => { session = null; throw e; }));

/** Asks the API from the browser. The sign-in cookie goes along by itself. */
export async function api<T>(path: string, o: Options = {}, again = true): Promise<T> {
  const method = o.method ?? (o.body === undefined ? 'GET' : 'POST');
  // A page can act before it knows who is signed in, and a signed-in customer's request needs the token. If this fails, so will the request, which then explains it.
  if (method !== 'GET') await getSession().catch(() => {});
  const headers: Record<string, string> = { ...(o.body !== undefined && { 'content-type': 'application/json' }), ...(o.token && { 'x-order-token': o.token }), ...(o.key && { 'idempotency-key': o.key }), ...(method !== 'GET' && csrf && { 'x-csrf-token': csrf }) };
  let r: Response;
  try { r = await fetch(`${base}/v1${path}`, { method, headers, credentials: 'include', body: o.body === undefined ? undefined : JSON.stringify(o.body) }); }
  catch { throw new ApiError(0, 'offline', 'We can’t reach SIMrayu right now. Check your connection and try again.'); }
  const data = await r.json().catch(() => undefined);
  if (r.ok) return data as T;
  const e = data?.error ?? {};
  // Signing in on another tab changes the token. Get the new one and ask once more.
  if (e.code === 'bad_csrf' && again) { csrf = (await api<Session>('/auth/session')).csrfToken; return api(path, o, false); }
  throw new ApiError(r.status, e.code ?? 'unknown', e.message ?? 'Something went wrong on our side. Please try again.', e.fields);
}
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
