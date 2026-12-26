// A pretend server, used only until the app is connected to the API in M3. It answers in the API's own shapes.
// Every plan, price, order and code here is invented. No supplier, payment company or real server is contacted.
import { destinations, discounted, planById, plans as all, devices as phones } from '@simrayu/mock-data';
import { ApiError, BANK, toPlan, type ApiPlan, type Customer, type Currency, type Device, type Esim, type Friends, type Method, type Order, type Place, type Plan, type Quote, type Snapshot, type Stage, type Started, type Usage } from '@simrayu/shop';
import { faqs, policies } from '@simrayu/storefront/content';
import { create } from 'zustand';
import type { EsimLine } from '../features/esims/status';

const DAY = 86_400_000, ago = (days: number) => new Date(Date.now() - days * DAY).toISOString();

// ── What is on sale ──
const country = (code: string) => { const c = destinations.find((d) => d.code === code)!; return { slug: c.slug, name: c.name, code }; };
const mbOf = (gb: number) => gb * 1024;
const apiPlans: ApiPlan[] = all.map((p, i) => {
  const d = destinations.find((x) => x.slug === p.destination)!;
  return {
    slug: p.id, title: p.name, destination: { slug: d.slug, name: d.name, kind: d.kind, iso2: d.code ?? null }, dataMb: p.dataGb === null ? null : mbOf(p.dataGb), unlimited: p.dataGb === null, days: p.days, voiceMinutes: p.voiceMin, sms: p.sms,
    network: p.network, has5g: p.tech === '4G/5G' ? true : null, hotspot: i % 4 === 3 ? null : p.hotspot, rechargeable: p.topUp, activation: i % 9 === 8 ? null : p.activation, fairUse: p.fairUse, price: p.price,
  };
});
const plansOf = (slug: string) => apiPlans.filter((p) => p.destination.slug === slug);
const cheapest = (slug: string) => plansOf(slug).map((p) => p.price!).sort((a, b) => a.USD - b.USD)[0] ?? null;
const places: Place[] = destinations.map((d) => ({ slug: d.slug, name: d.name, kind: d.kind, code: d.code, note: d.note, tags: d.tags ?? [], popular: d.popular ?? null, covers: d.covers?.map(country), from: cheapest(d.slug) }));
const snapshot = (id: string): Snapshot => { const { price: _, ...rest } = apiPlans.find((p) => p.slug === id)!; return rest; };

// ── The pretend customer ──
export const customer: Customer = { name: 'Sample Customer', email: 'customer.a@example.com', phone: '+977 9800000000', marketing: false };
export interface Message { id: string; title: string; body: string; at: string; to: string; read: boolean }
type Pay = 'none' | 'open' | 'submitted' | 'checking' | 'paid' | 'failed' | 'cancelled';
interface Kept { number: string; at: string; plan: string; total: number; discount: number; shown: Currency; shownTotal: number; form: { name: string; email: string; phone: string }; mine: boolean; method: string | null; pay: Pay; paidAt: number; fixed?: Stage; usage?: Usage; topUpFor?: string; refund?: 'requested' }
const kept = (number: string, plan: string, days: number, x: Partial<Kept> = {}): Kept => { const price = planById(plan)!.price; return { number, at: ago(days), plan, total: price.NPR, discount: 0, shown: 'NPR', shownTotal: price.NPR, form: { name: customer.name, email: customer.email, phone: customer.phone! }, mine: true, method: 'khalti', pay: 'paid', paidAt: 0, ...x }; };
const used = (status: string, total: number, left: number | null, days: number | null): Usage => ({ status, unlimited: false, totalMb: mbOf(total), remainingMb: left === null ? null : mbOf(left), expiresAt: days === null ? null : new Date(Date.now() + days * DAY).toISOString(), checkedAt: new Date(Date.now() - 5 * 60_000).toISOString() });
const start = (): Kept[] => [
  kept('SR-DEMO1001', 'thailand-5gb-30d', 18, { usage: used('active', 5, 3.2, 12) }),
  kept('SR-DEMO1002', 'japan-3gb-15d', 1, { method: 'esewa', usage: used('not_active', 3, 3, null) }),
  kept('SR-DEMO1003', 'malaysia-5gb-30d', 0.1, { pay: 'none', method: null }),
  kept('SR-DEMO1004', 'india-1gb-7d', 4, { usage: used('finished', 1, 0, 3) }),
  kept('SR-DEMO1005', 'singapore-10gb-30d', 6, { fixed: 'cannot_deliver' }),
  kept('SR-DEMO1006', 'united-arab-emirates-3gb-15d', 60, { usage: used('expired', 3, 0.4, -40) }),
  kept('SR-DEMO1007', 'qatar-5gb-30d', 75, { fixed: 'refunded' }),
];
const news = (): Message[] => [
  { id: 'm1', title: 'Your Japan eSIM is ready', body: 'Install it on Wi-Fi before you leave.', at: ago(1), to: '/orders/SR-DEMO1002', read: false },
  { id: 'm2', title: 'India: your data is used up', body: 'Add data to the same eSIM. There is nothing new to install.', at: ago(1.5), to: '/esims/SR-DEMO1004-1', read: false },
  { id: 'm3', title: 'We sent your refund', body: 'Your wallet may take a few days to show it.', at: ago(70), to: '/orders/SR-DEMO1007', read: true },
];

interface Sample { customer: Customer | null; offline: boolean; orders: Kept[]; news: Message[]; quotes: Record<string, { plan: string; quote: Quote; topUpFor?: string }>; set: (s: Partial<Sample>) => void; reset: () => void }
export const useSample = create<Sample>((set) => ({ customer: null, offline: false, orders: start(), news: news(), quotes: {}, set: (s) => set(s), reset: () => set({ customer: null, offline: false, orders: start(), news: news(), quotes: {} }) }));
const db = () => useSample.getState();
const change = (number: string, x: Partial<Kept>) => db().set({ orders: db().orders.map((o) => (o.number === number ? { ...o, ...x } : o)) });

// ── Answers ──
const CHECKING = 2500, PREPARING = 6500;
export function stageOf(o: Pick<Kept, 'fixed' | 'pay' | 'paidAt'>, now = Date.now()): Stage {
  if (o.fixed) return o.fixed;
  if (o.pay === 'checking' || o.pay === 'submitted') return 'checking_payment';
  if (o.pay === 'failed' || o.pay === 'cancelled') return 'payment_not_completed';
  if (o.pay !== 'paid') return 'awaiting_payment';
  return now - o.paidAt < CHECKING ? 'checking_payment' : now - o.paidAt < PREPARING ? 'preparing' : 'ready';
}
const status = { none: 'pending', open: 'pending', submitted: 'processing', checking: 'processing', paid: 'paid', failed: 'failed', cancelled: 'cancelled' } as const;
function toOrder(o: Kept): Order {
  const stage = stageOf(o), back = { amountMinor: o.total, currency: 'NPR' as const };
  return {
    number: o.number, environment: 'mock', createdAt: o.at, access: 'full', stage, payment: o.fixed === 'refunded' ? 'refunded' : status[o.pay], fulfilment: stage === 'ready' ? 'fulfilled' : stage === 'cannot_deliver' ? 'failed' : stage === 'preparing' ? 'queued' : 'not_started',
    ...o.form, esims: stage === 'ready' && !o.topUpFor ? [{ id: `${o.number}-1` }] : [], kind: o.topUpFor ? 'topup' : 'sim', topUpFor: o.topUpFor ? { order: o.topUpFor } : null, package: snapshot(o.plan), quantity: 1,
    currency: 'NPR', discountMinor: o.discount, totalMinor: o.total, display: { currency: o.shown, totalMinor: o.shownTotal }, priceHeldUntil: new Date(Date.parse(o.at) + 15 * 60_000).toISOString(),
    payments: o.method ? [{ reference: `SAMPLE-${o.number}`, method: o.method, status: o.pay }] : [], refunds: o.fixed === 'refunded' ? [{ status: 'completed', ...back }] : o.refund ? [{ status: 'requested', ...back }] : [],
  };
}
const usageOf = (o: Kept): Usage => {
  const base = o.usage ?? { ...used('not_active', planById(o.plan)!.dataGb ?? 0, planById(o.plan)!.dataGb, null), unlimited: planById(o.plan)!.dataGb === null, checkedAt: new Date().toISOString() };
  const more = db().orders.filter((t) => t.topUpFor === o.number && stageOf(t) === 'ready').reduce((n, t) => n + mbOf(planById(t.plan)!.dataGb ?? 0), 0);
  return more ? { ...base, status: base.status === 'finished' ? 'active' : base.status, totalMb: (base.totalMb ?? 0) + more, remainingMb: (base.remainingMb ?? 0) + more } : base;
};
/** Like the API, a guest sees only the orders this phone holds a key for. */
const visible = () => db().orders.filter((o) => (o.mine ? !!db().customer : true));
const find = (number: string) => { const o = visible().find((x) => x.number === number); if (!o) throw new ApiError(404, 'not_found', 'We can’t find that order.'); return o; };
const wait = (ms = 350) => new Promise<void>((ok, no) => setTimeout(() => (db().offline ? no(new ApiError(0, 'offline', 'We can’t reach SIMrayu right now. Check your connection and try again.')) : ok()), process.env.NODE_ENV === 'test' ? 0 : ms));
const answer = async <T,>(f: () => T, ms?: number): Promise<T> => { await wait(ms); return f(); };

const methods: Method[] = [{ code: 'khalti', name: 'Khalti', environment: 'mock', automatic: true }, { code: 'esewa', name: 'eSewa', environment: 'mock', automatic: true }, { code: BANK, name: 'Bank transfer', environment: 'mock', automatic: false }];
let count = 2000;
const makeQuote = (planId: string, shown: Currency, coupon = '', topUpFor?: string): Quote => {
  const p = planById(planId); if (!p) throw new ApiError(404, 'not_found', 'This plan isn’t on sale now.');
  const code = coupon.trim().toUpperCase(); if (code && code !== 'FIRSTTRIP') throw new ApiError(422, 'bad_coupon', 'That code doesn’t work for this order.');
  const cut = (c: Currency) => (code ? discounted(p.price, 10, p.costCents, p.floorCents, c) : { amount: p.price[c], limited: false }), npr = cut('NPR');
  const quote: Quote = { id: `quote-${++count}`, package: snapshot(planId), currency: 'NPR', subtotalMinor: p.price.NPR, discountMinor: p.price.NPR - npr.amount, totalMinor: npr.amount, coupon: code ? { code, percent: 10, reduced: npr.limited } : null, display: { currency: shown, totalMinor: cut(shown).amount }, expiresAt: new Date(Date.now() + 15 * 60_000).toISOString() };
  db().set({ quotes: { ...db().quotes, [quote.id]: { plan: planId, quote, topUpFor } } });
  return quote;
};
const placed: Record<string, string> = {};

export const server = {
  places: () => answer(() => places),
  plans: (slug: string) => answer((): Plan[] => { if (!places.some((p) => p.slug === slug)) throw new ApiError(404, 'not_found', 'We don’t have that place.'); return plansOf(slug).map(toPlan); }),
  plan: (id: string) => answer((): Plan => { const p = apiPlans.find((x) => x.slug === id); if (!p) throw new ApiError(404, 'not_found', 'This plan isn’t on sale now.'); return toPlan(p); }),
  devices: () => answer((): Device[] => phones.map((d) => ({ ...d, note: d.note ?? null }))),
  offers: () => answer(() => [{ id: 'first', title: '10% off your first eSIM', body: 'Use the sample code FIRSTTRIP at checkout.', code: 'FIRSTTRIP' }]),
  faqs: () => answer(() => faqs),
  policy: (slug: string) => answer(() => { const p = policies[slug]; if (!p) throw new ApiError(404, 'not_found', 'We can’t find that page.'); return p; }),

  methods: () => answer(() => methods),
  quote: (planId: string, shown: Currency, coupon?: string, topUpFor?: string) => answer(() => makeQuote(planId, shown, coupon, topUpFor)),
  /** The same key always gives the same order, as in the API. */
  order: (quoteId: string, form: Kept['form'], key: string) => answer(() => {
    if (placed[key]) return { number: placed[key] };
    const q = db().quotes[quoteId]; if (!q || Date.parse(q.quote.expiresAt) < Date.now()) throw new ApiError(409, 'quote_expired', 'The price we held has run out.');
    const number = `SR-DEMO${++count}`; placed[key] = number;
    db().set({ orders: [{ ...kept(number, q.plan, 0), total: q.quote.totalMinor, discount: q.quote.discountMinor, shown: q.quote.display.currency, shownTotal: q.quote.display.totalMinor, form, mine: !!db().customer, method: null, pay: 'none', topUpFor: q.topUpFor }, ...db().orders] });
    return { number };
  }),
  startPayment: (number: string, method: string) => answer((): Started => {
    find(number); change(number, { method, pay: 'open' });
    const reference = `SAMPLE-${number}`, expiresAt = new Date(Date.now() + DAY).toISOString();
    return method === BANK ? { reference, expiresAt, action: { kind: 'bank_transfer', reference, account: { bank: 'Sample Bank (not real)', branch: 'Sample branch', name: 'Sample account', number: '0000 0000 0000', hours: 'Sunday to Friday, 10:00 to 17:00' } } } : { reference, expiresAt, action: { kind: 'redirect', url: 'https://sample.invalid/pay' } };
  }),
  sendTransfer: (number: string, _transaction: string) => answer(() => { find(number); change(number, { pay: 'submitted' }); }),
  /** Stands in for the payment company's own page. The real app never decides this: the API asks the company. */
  pretend: (number: string, pay: 'paid' | 'failed' | 'cancelled' | 'checking') => change(number, { pay, paidAt: Date.now() }),

  orders: () => answer(() => visible().map(toOrder).sort((a, b) => b.createdAt.localeCompare(a.createdAt))),
  oneOrder: (number: string) => answer(() => toOrder(find(number)), 150),
  askRefund: (number: string, _why: string) => answer(() => { find(number); change(number, { refund: 'requested' }); }),
  esims: () => answer((): EsimLine[] => visible().filter((o) => !o.topUpFor && ['ready', 'preparing', 'refunded'].includes(stageOf(o)) && o.pay === 'paid').map((o) => ({ id: `${o.number}-1`, order: o.number, environment: 'mock', package: snapshot(o.plan), orderedAt: o.at, stage: stageOf(o), usage: stageOf(o) === 'ready' ? usageOf(o) : null }))),
  /** Asked only by the install screen, because the real API marks the order as delivered when it answers. */
  codes: (id: string) => answer((): Esim => { find(id.replace(/-1$/, '')); return { id, iccid: '', installation: { activationCode: 'LPA:1$sample.invalid$SAMPLE-CODE-DOES-NOT-INSTALL', smdpAddress: 'sample.invalid', confirmationCode: null, iosUrl: 'https://sample.invalid/ios', androidUrl: 'https://sample.invalid/android' } }; }),
  topUps: (id: string) => answer((): Plan[] => { const o = find(id.replace(/-1$/, '')), p = snapshot(o.plan); return p.rechargeable ? plansOf(p.destination.slug).filter((x) => !x.unlimited && x.voiceMinutes === null).map(toPlan) : []; }),

  signIn: () => answer(() => { db().set({ customer }); }),
  signOut: () => { db().set({ customer: null, orders: start(), news: news() }); },
  saveCustomer: (c: Partial<Customer>) => answer(() => { const now = db().customer; if (now) db().set({ customer: { ...now, ...c } }); }),
  messages: () => answer(() => (db().customer ? db().news : [])),
  readAll: () => { db().set({ news: db().news.map((n) => ({ ...n, read: true })) }); },
  friends: () => answer((): Friends => ({ on: true, friendPercent: 10, rewardPercent: 10, holdDays: 7, maxPerYear: 10, code: 'SAMPLE-FRIEND', friends: 1, rewards: [{ code: 'SAMPLE-THANKS', percent: 10, endsAt: ago(-60), state: 'ready' }] })),
  contact: () => answer(() => ({ number: 'T-SAMPLE1' })),
  lookup: () => answer(() => undefined),
};
