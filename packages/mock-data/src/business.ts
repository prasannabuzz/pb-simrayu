import { countryByCode, planById, plans, type Plan } from './catalogue.ts';
import type { DeliveryStatus, FulfilmentStatus, PaymentStatus } from './orders.ts';
import { defaultSettings, type Currency } from './pricing.ts';

// Everything here is invented. Email addresses use example.com on purpose.
export const TODAY = '2026-12-22';
const seeded = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const rnd = seeded(42);
const pick = <T,>(a: readonly T[]) => a[Math.floor(rnd() * a.length)];
const dayBefore = (n: number) => new Date(Date.UTC(2026, 11, 22 - n)).toISOString().slice(0, 10);

export interface Customer { id: string; name: string; email: string; phone: string; country: string; joined: string; status: 'active' | 'restricted'; segment: 'New' | 'Repeat' | 'Business' }
const names = ['Sample Customer A', 'Sample Customer B', 'Sample Customer C', 'Sample Customer D', 'Sample Customer E', 'Sample Customer F', 'Sample Customer G', 'Sample Customer H', 'Sample Customer I', 'Sample Customer J', 'Sample Customer K', 'Sample Customer L'];
export const customers: Customer[] = names.map((name, i) => ({ id: `C-${1001 + i}`, name, email: `customer.${String.fromCharCode(97 + i)}@example.com`, phone: `+977 98000000${String(i).padStart(2, '0')}`, country: i % 5 === 4 ? 'Australia' : 'Nepal', joined: dayBefore(i * 9 + 2), status: i === 10 ? 'restricted' : 'active', segment: i % 4 === 3 ? 'Business' : i % 2 ? 'Repeat' : 'New' }));

export type Gateway = 'Khalti' | 'eSewa' | 'Bank transfer';
export interface Order {
  id: string; date: string; time: string; customer: Customer; plan: Plan; quantity: number; gateway: Gateway; currency: Currency; total: number; costNpr: number; feeNpr: number; totalNpr: number;
  payment: PaymentStatus; fulfilment: FulfilmentStatus; delivery: DeliveryStatus; refundRequested?: boolean; supplierRef: string | null; iccid: string | null; fxRate: number; note?: string;
}
type State = [PaymentStatus, FulfilmentStatus, DeliveryStatus, string?, boolean?];
const special: State[] = [
  ['paid', 'unknown', 'not_ready', 'The supplier timed out. Search by reference before doing anything else.'],
  ['paid', 'failed', 'not_ready', 'The supplier reported this package as out of stock.'],
  ['review', 'not_started', 'not_ready', 'The amount received does not match the order.'],
  ['pending', 'not_started', 'not_ready', 'Bank transfer waiting for Finance.'],
  ['paid', 'queued', 'not_ready'], ['paid', 'fulfilled', 'send_failed', 'The email address rejected the message.'],
  ['paid', 'fulfilled', 'delivered', 'Customer says the phone is not supported.', true], ['refund_pending', 'cancelled', 'not_ready'],
  ['paid', 'fulfilled', 'available'], ['processing', 'not_started', 'not_ready'], ['failed', 'not_started', 'not_ready'], ['refunded', 'fulfilled', 'delivered'], ['expired', 'not_started', 'not_ready'], ['cancelled', 'not_started', 'not_ready'],
  ['pending', 'not_started', 'not_ready', 'Bank transfer waiting for Finance.'], ['partially_refunded', 'fulfilled', 'delivered'],
];
const popular = plans.filter((p) => ['india', 'thailand', 'united-arab-emirates', 'malaysia', 'japan', 'qatar', 'saudi-arabia', 'asia', 'australia'].includes(p.destination));
export const orders: Order[] = Array.from({ length: 160 }, (_, i) => {
  const age = i < 10 ? 0 : Math.floor((i - 10) / 5.1) + 1;
  const s: State = i < special.length ? special[i] : rnd() < 0.93 ? ['paid', 'fulfilled', 'delivered'] : pick<State>([['cancelled', 'not_started', 'not_ready'], ['failed', 'not_started', 'not_ready'], ['refunded', 'fulfilled', 'delivered']]);
  const plan = popular[Math.floor(rnd() ** 1.6 * popular.length)];
  const quantity = rnd() < 0.12 ? 2 : 1;
  const gateway: Gateway = s[3]?.startsWith('Bank') ? 'Bank transfer' : pick(['Khalti', 'eSewa', 'Khalti', 'eSewa', 'eSewa', 'Bank transfer'] as const);
  const totalNpr = plan.price.NPR * quantity;
  return {
    id: `SR-${26412 - i}`, date: dayBefore(age), time: `${String(20 - (i % 12)).padStart(2, '0')}:${String((i * 17) % 60).padStart(2, '0')}`,
    customer: pick(customers), plan, quantity, gateway, currency: 'NPR', total: totalNpr, totalNpr, costNpr: Math.round(plan.costCents * quantity * defaultSettings.fxRate),
    feeNpr: gateway === 'Bank transfer' ? 0 : Math.round(totalNpr * 0.02), payment: s[0], fulfilment: s[1], delivery: s[2], note: s[3], refundRequested: s[4],
    supplierRef: s[1] === 'fulfilled' ? `MOCK-${88210 - i}` : null, iccid: s[1] === 'fulfilled' ? `MOCK-ICCID-${String(100000 + i)}` : null, fxRate: defaultSettings.fxRate,
  };
});
export const orderById = (id: string) => orders.find((o) => o.id === id);
/** Money we have kept: paid and not refunded. */
export const isRevenue = (o: Pick<Order, 'payment'>) => o.payment === 'paid' || o.payment === 'partially_refunded';

export interface Totals { orders: number; delivered: number; attention: number; revenue: number; cost: number; fees: number; profit: number; refunds: number }
export function totals(list: Order[]): Totals {
  const kept = list.filter(isRevenue);
  const sum = (k: 'totalNpr' | 'costNpr' | 'feeNpr') => kept.reduce((a, o) => a + o[k], 0);
  // Supplier cost counts only once the supplier has actually supplied something.
  const cost = kept.filter((o) => o.fulfilment === 'fulfilled').reduce((a, o) => a + o.costNpr, 0);
  const revenue = sum('totalNpr'), fees = sum('feeNpr');
  return { orders: list.length, delivered: list.filter((o) => o.delivery === 'delivered').length, attention: list.filter(needsAttention).length, revenue, cost, fees, profit: revenue - cost - fees, refunds: list.filter((o) => ['refunded', 'refund_pending', 'partially_refunded'].includes(o.payment)).length };
}
export const needsAttention = (o: Order) => o.payment === 'review' || o.fulfilment === 'unknown' || o.fulfilment === 'failed' || o.delivery === 'send_failed' || !!o.refundRequested || (o.gateway === 'Bank transfer' && o.payment === 'pending');
export const ordersSince = (days: number) => orders.filter((o) => o.date > dayBefore(days));
export const dayList = (days: number) => Array.from({ length: days }, (_, i) => dayBefore(days - 1 - i));

export const roles = ['Super Administrator', 'Operations Manager', 'Operations Staff', 'Finance Manager', 'Finance Staff', 'Customer Support', 'Marketing Manager', 'Content Manager'] as const;
export const permissionAreas = ['Orders', 'Refunds', 'Suppliers', 'Pricing', 'Finance', 'Marketing', 'Content', 'Users'] as const;
export const rolePermissions: Record<(typeof roles)[number], string[]> = {
  'Super Administrator': ['Full', 'Approve', 'Full', 'Full', 'Full', 'Full', 'Full', 'Full'],
  'Operations Manager': ['Full', 'Approve', 'Manage', 'Edit', 'View', 'View', 'View', '–'],
  'Operations Staff': ['Edit', 'Request', 'View', '–', '–', '–', '–', '–'],
  'Finance Manager': ['View', 'Approve', 'Costs', 'Edit', 'Full', '–', '–', '–'],
  'Finance Staff': ['View', 'Request', 'Costs', 'View', 'Edit', '–', '–', '–'],
  'Customer Support': ['View, resend', 'Request', '–', '–', '–', '–', '–', '–'],
  'Marketing Manager': ['–', '–', '–', 'Promotions', '–', 'Full', 'Edit', '–'],
  'Content Manager': ['–', '–', '–', '–', '–', 'Banners', 'Publish', '–'],
};
export const coupons = [
  { code: 'FIRSTTRIP', percent: 10, status: 'Active', used: 34, limit: 200, ends: '2027-01-31', applies: 'All destinations' },
  { code: 'GULF5', percent: 5, status: 'Active', used: 12, limit: 100, ends: '2027-02-28', applies: 'Gulf countries' },
  { code: 'LOSAR15', percent: 15, status: 'Scheduled', used: 0, limit: 150, ends: '2027-03-15', applies: 'All destinations' },
  { code: 'DASHAIN', percent: 12, status: 'Ended', used: 188, limit: 200, ends: '2026-10-31', applies: 'All destinations' },
];
export const tickets = [
  { id: 'T-310', subject: 'QR code will not scan', customer: customers[1], order: 'SR-26396', status: 'Open', priority: 'High', age: '25 min' },
  { id: 'T-309', subject: 'Paid twice by mistake', customer: customers[4], order: 'SR-26394', status: 'Open', priority: 'High', age: '1 h' },
  { id: 'T-308', subject: 'Can I use this on my father’s phone?', customer: customers[2], order: null, status: 'Waiting for customer', priority: 'Normal', age: '3 h' },
  { id: 'T-307', subject: 'Need an invoice with our PAN number', customer: customers[3], order: 'SR-26391', status: 'Open', priority: 'Normal', age: '5 h' },
  { id: 'T-306', subject: 'No signal after landing', customer: customers[7], order: 'SR-26388', status: 'Solved', priority: 'High', age: '1 day' },
];
export const auditLog = [
  { at: '22 Dec, 15:41', who: 'Demo Finance Manager', what: 'Approved bank transfer', item: 'SR-26371', detail: 'Statement line checked' },
  { at: '22 Dec, 14:20', who: 'Demo Operations Manager', what: 'Changed price', item: 'Thailand 5 GB', detail: 'NPR 1,150 to NPR 1,170' },
  { at: '22 Dec, 11:05', who: 'System', what: 'Catalogue sync finished', item: 'Airalo (mock)', detail: '4 new, 2 missing' },
  { at: '22 Dec, 09:00', who: 'System', what: 'Exchange rate updated', item: 'USD to NPR', detail: '148.00 to 148.10' },
  { at: '21 Dec, 17:32', who: 'Demo Support', what: 'Resent eSIM email', item: 'SR-26380', detail: 'Customer request' },
  { at: '21 Dec, 16:10', who: 'Demo Administrator', what: 'Changed role', item: 'Demo Finance Staff', detail: 'Added refund requests' },
];
export { countryByCode, planById };
