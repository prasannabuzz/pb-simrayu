import type { Tone } from '@simrayu/ui';

// The parts of the API's answers that these pages use. The full list is in apps/api/openapi.json.
export interface Paged<T> { items: T[]; total: number }
export interface OrderRow { id: string; number: string; environment: string; createdAt: string; name: string; email: string; label: string; payment: string; fulfilment: string; delivery: string; method: string | null; plan: string; quantity: number; totalMinor: number; currency: string }
export interface OrderRef { id: string; number: string; name: string; paymentStatus: string }
export interface Payment { id: string; orderId: string; gateway: string; environment: string; merchantReference: string; gatewayTransactionId: string | null; status: string; amountMinor: number; currency: string; receivedMinor: number | null; receivedCurrency: string | null; gatewayFeeMinor: number; submittedReference: string | null; submittedByStaffId: string | null; reviewReason: string | null; paidAt: string | null; createdAt: string }
export type PaymentRow = Payment & { order: OrderRef };
export interface Refund { id: string; orderId: string; amountMinor: number; currency: string; reason: string; status: 'requested' | 'rejected' | 'processing' | 'manual' | 'completed'; requestedBy: string; requestedByStaffId: string | null; decisionNote: string | null; gatewayRefundId: string | null; createdAt: string; completedAt: string | null }
export type RefundRow = Refund & { order: { id: string; number: string; name: string; fulfilmentStatus: string; deliveryStatus: string }; payment: { gateway: string; status: string } };
export interface SupplierRefund { id: string; status: 'sending' | 'unknown' | 'requested' | 'refused' | 'approved' | 'declined'; reason: string; notes: string | null; creditAmount?: string | null; outcomeNote: string | null; requestedBy: string; createdAt: string }
export interface Esim { id: string; iccid: string; activatedAt: string | null; expiresAt: string | null; supplierRefunds: SupplierRefund[] }
export interface SupplierOrder { id: string; attempt: number; ourReference: string; externalOrderId: string | null; status: string; reason: string | null; searches: number; submittedAt: string; supplier: { name: string; environment: string }; esims: Esim[] }
export interface OrderItem { id: string; kind: 'sim' | 'topup'; quantity: number; unitPriceMinor: number; packageSnapshot: { title: string; days?: number; validityDays?: number; destination?: { name: string } }; cost?: { net: string; currency: string }; supplierOrders: SupplierOrder[] }
export interface Order {
  id: string; number: string; name: string; email: string; phone: string; environment: string; createdAt: string; label: string; currency: string; fxRateSnapshot: string;
  paymentStatus: string; fulfilmentStatus: string; deliveryStatus: string; subtotalMinor: number; discountMinor: number; taxMinor: number; feeMinor: number; totalMinor: number;
  items: OrderItem[]; payments: Payment[]; refunds: Refund[]; events: { id: string; dimension: string; from: string | null; to: string; actor: string; detail: string | null; at: string }[];
  notes: { id: string; author: string; text: string; at: string }[]; notifications: { template: string; status: string; attempts: number; sentAt: string | null; createdAt: string }[]; redemption: { coupon: { code: string; percent: string; kind: 'promotion' | 'referral' | 'reward' } } | null;
}
export interface Usage { status: string; unlimited: boolean; totalMb: number | null; remainingMb: number | null; checkedAt: string }
export interface RefundFacts { readyAt: string | null; daysSinceReady: number | null; openedAt: string | null; esims: { id: string; iccid: string; usage: Usage | null }[] }
export interface Summary { days: number; orders: number; needsAttention: number; urgentAlerts: number; transfersWaiting: number; refundsWaiting: number; ticketsOpen: number }
export interface Alert { id: string; kind: string; severity: 'urgent' | 'normal'; message: string; orderId: string | null; createdAt: string }
interface Total { name: string; orders: number; receivedMinor: number }
export interface Sales { orders: number; receivedMinor: number; feesMinor: number; discountMinor: number; refunds: number; refundedMinor: number; testOrders: number; costMinor?: number; leftMinor?: number; days: { day: string; orders: number; receivedMinor: number }[]; places: Total[]; plans: Total[]; methods: Total[] }
export interface Price { currency: 'NPR' | 'USD'; amountMinor: number; manualOverrideMinor: number | null; marginPercent?: number }
export interface Plan { id: string; title: string; kind: 'sim' | 'topup'; dataMb: number | null; validityDays: number; network: string | null; visible: boolean; featured: boolean; fairUse: string | null; prices: Price[]; cost?: { net: string; minimum: string | null; currency: string }; destination: { slug: string; name: string; iso2: string | null; _count: { covers: number } }; supplier?: { name: string; externalId: string; availability: string; soldOutAt: string | null } }
export interface Destination { id: string; slug: string; name: string; kind: string; iso2: string | null; note: string; popular: number | null; visible: boolean; _count: { packages: number } }
export interface Supplier { id: string; code: string; name: string; environment: string; enabled: boolean; orderingPaused: boolean; pausedReason: string | null; connected: boolean; creditBalance?: string | null; creditCurrency?: string | null; creditCheckedAt: string | null; _count: { packages: number }; syncRuns: { id: string; status: string; seen: number; added: number; changed: number; missing: number; detail: string | null; startedAt: string }[] }
export interface Location { id: string; name: string; kind: string; iso2: string | null; externalId: string; destination: { id: string; name: string } | null }
export interface SupplierPackage { id: string; title: string; externalId: string; kind: string; operator: string; availability: string; location: { name: string; destination: { id: string; name: string } | null }; costs?: { netCost: string; currency: string }[] }
export interface Rule { id: string; scope: 'global' | 'supplier' | 'destination' | 'package'; targetId: string | null; markupPercent: string; markupFixed: string }
export interface Rate { id: string; rate: string; source: string; status: string; reason: string | null; expiresAt: string | null; effectiveAt: string }
export interface Rates { current: Rate; history: Rate[] }
export interface Settings { pricing: { minMarginPercent: string; fxBufferPercent: string; includedTaxPercent: string }; fx: { holdAbovePercent: string; staleAfterHours: number }; suppliers: { lowCreditUsd: number }; feedback: { emails: boolean }; app: { oldest: { ios: string; android: string }; notices: { id: string; title: string; body: string }[] }; payment_methods: Record<string, boolean>; bank_account: { bank: string; name: string; number: string; branch: string; hours: string } | null }
export interface Preview { checked: number; changed: number; lifted: number; items: { id: string; title: string; days: number; nowMinor: number; nprMinor: number; usdMinor: number; marginPercent: number; lifted: boolean }[] }
export interface Coupon { id: string; code: string; percent: string; active: boolean; startsAt: string; endsAt: string; maxUses: number | null; perEmail: number; destinations: string[]; _count: { redemptions: number } }
export interface FriendSettings { on: boolean; friendPercent: number; rewardPercent: number; holdDays: number; maxPerYear: number; validDays: number }
type Named = { id: string; number: string; name: string };
interface Found { order: Named; number: string; status: string; oursMinor: number | null; currency: string; at: string }
export interface Comparison { matched: number; matchedMinor: number; skipped: number; problems: number; amounts: (Found & { theirsMinor: number })[]; unrecorded: (Found & { theirsMinor: number })[]; unknown: { number: string; amountMinor: number }[]; missing: Found[]; paidNoEsim: Named[]; esimNoPayment: Named[] }
export interface Friends { settings: FriendSettings; codes: number; friends: number; given: number; used: number; discounts: { currency: string; amountMinor: number }[] }
export interface FriendCode { id: string; code: string; active: boolean; since: string; name: string; email?: string; friends: number; rewards: number }
export interface GroupRules { minOrders?: number; maxOrders?: number; places?: string[]; boughtWithinDays?: number; quietForDays?: number; joinedWithinDays?: number }
export interface GroupSize { people: number; reachable: number }
export type Group = GroupSize & { id: string; name: string; rules: GroupRules; createdBy: string; updatedAt: string };
export interface Ticket { id: string; number: string; topic: string; email: string; orderNumber: string | null; status: 'open' | 'waiting' | 'resolved'; staffId: string | null; staffName: string | null; createdAt: string; updatedAt: string; _count: { messages: number } }
export type TicketDetail = Ticket & { order: { id: string; number: string; name: string } | null; messages: { id: string; kind: 'customer' | 'reply' | 'note'; author: string; text: string; at: string }[] };
export interface Customer { id: string; name: string; email: string; phone: string | null; status: 'active' | 'restricted'; createdAt: string; _count: { orders: number } }
export interface Role { id: string; name: string; permissions: string[] }
export interface Person { id: string; name: string; email: string; active: boolean; twoFactor: boolean; roles: { id: string; name: string }[] }
export interface AuditEntry { id: string; actor: string; action: string; entity: string; entityId: string; before: unknown; after: unknown; at: string }

// ── Words and colours for statuses ──
const LABEL: Record<string, Tone> = { 'Delivery completed': 'good', 'Fulfilment successful': 'good', 'Payment successful': 'good', 'Supplier processing': 'info', 'Payment processing': 'info', 'Pending payment': 'neutral', 'Fulfilment failed': 'bad', 'Refund requested': 'warn', 'Refund processing': 'warn', 'Partially refunded': 'neutral', Refunded: 'neutral', Cancelled: 'neutral' };
export const labelTone = (l: string): Tone => LABEL[l] ?? 'neutral';
const TONE: Record<string, Tone> = {
  paid: 'good', fulfilled: 'good', delivered: 'good', available: 'good', sent: 'good', completed: 'good', approved: 'good', done: 'good', resolved: 'good',
  processing: 'info', queued: 'info', submitted: 'info', running: 'info', sending: 'info', requested: 'warn', manual: 'warn', open: 'neutral', waiting: 'neutral',
  review: 'bad', unknown: 'warn', failed: 'bad', send_failed: 'bad', held: 'bad', refund_pending: 'warn', duplicate: 'warn', declined: 'bad', refused: 'bad', rejected: 'bad', not_found: 'neutral',
};
export const tone = (s: string): Tone => TONE[s] ?? 'neutral';
const METHODS: Record<string, string> = { mock: 'Test payment', bank_transfer: 'Bank transfer', khalti: 'Khalti', esewa: 'eSewa', stripe: 'Card (Stripe)' };
export const method = (code: string | null) => (code ? METHODS[code] ?? code : 'None yet');
export const methodOptions = Object.entries(METHODS).map(([value, label]) => ({ value, label }));
export const options = (list: readonly string[], say: (s: string) => string) => list.map((value) => ({ value, label: say(value) }));
