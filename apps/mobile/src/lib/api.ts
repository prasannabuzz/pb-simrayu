import { ApiError, toPlace, toPlan, sections, type ApiPlace, type ApiPlacePage, type ApiPlan, type AppConfig, type Currency, type Customer, type Device, type Esim, type EsimLine, type Friends, type Listed, type Method, type Order, type OrderLine, type Placed, type Quote, type SignedIn, type Started, type Usage, type Words } from '@simrayu/shop';
import { randomUUID } from 'expo-crypto';
import { apiUrl } from './config';
import { dropOrder, forgetKeys, keepOrder, keepSession, useKeys } from './keys';

export { ApiError, messageOf } from '@simrayu/shop';
const OFFLINE = 'We can’t reach SIMrayu right now. Check your connection and try again.', WAIT = 20_000, MOST = 100;
interface Ask { method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; body?: unknown; /** Send who is signed in. */ mine?: boolean; /** The key to one order. */ order?: string; key?: string }

/** Every request goes through here. Addresses never hold a key, an email or a code. */
async function ask<T>(path: string, o: Ask = {}): Promise<T> {
  const session = o.mine ? useKeys.getState().session : null, stop = new AbortController(), timer = setTimeout(() => stop.abort(), WAIT);
  let status: number, ok: boolean, data;
  try {
    const r = await fetch(`${apiUrl}/v1${path}`, {
      method: o.method ?? (o.body === undefined ? 'GET' : 'POST'), credentials: 'omit', signal: stop.signal, body: o.body === undefined ? undefined : JSON.stringify(o.body),
      headers: { accept: 'application/json', 'x-client': 'app', ...(o.body !== undefined && { 'content-type': 'application/json' }), ...(session && { authorization: `Bearer ${session.token}` }), ...(o.order && { 'x-order-token': o.order }), ...(o.key && { 'idempotency-key': o.key }) },
    });
    ({ status, ok } = r); const text = await r.text(); try { data = text ? JSON.parse(text) : undefined; } catch { /* not our answer, such as a hotel's Wi-Fi page */ ok = false; }
  } catch { throw new ApiError(0, 'offline', OFFLINE); } finally { clearTimeout(timer); }
  if (ok) return data as T;
  const e = data?.error ?? {};
  // Only if it is still the same session: a late answer must not end a newer one.
  if (status === 401 && e.code === 'signed_out' && session && session.token === useKeys.getState().session?.token) void forgetKeys(true);
  throw new ApiError(status, e.code ?? 'unknown', e.message ?? 'Something went wrong on our side. Please try again.', e.fields);
}
/** One order: as its owner, or with a key kept on this phone. When the full key has lapsed, the one that shows progress is tried. */
async function forOrder<T>(number: string, path = '', o: Ask = {}): Promise<T> {
  const k = useKeys.getState().orders[number], keys = [k?.full, k?.follow].filter((x) => !!x);
  for (let i = 0; ; i++) {
    try { return await ask<T>(`/orders/${encodeURIComponent(number)}${path}`, { ...o, mine: true, order: keys[i] }); }
    catch (e) { if (i < keys.length - 1 && e instanceof ApiError && e.status === 404) continue; throw e; }
  }
}
async function everyPage<T>(path: string): Promise<T[]> {
  const all: T[] = [];
  for (let page = 1; page <= 20; page++) { const next = await ask<T[]>(`${path}?page=${page}&size=${MOST}`, { mine: true }); all.push(...next); if (next.length < MOST) break; }
  return all;
}

// ── A guest's orders. The server has no list for them, so each is asked for with its own key. ──
let asking: { of: string; answer: Promise<Order[]> } | null = null;
/** The orders and eSIMs lists open together, so they share the answers. */
function kept(): Promise<Order[]> {
  const numbers = Object.keys(useKeys.getState().orders), of = numbers.join();
  if (asking?.of === of) return asking.answer;
  const answer = (async () => {
    const got = await Promise.allSettled(numbers.map((n) => forOrder<Order>(n)));
    got.forEach((g, i) => { if (g.status === 'rejected' && g.reason instanceof ApiError && g.reason.status === 404) dropOrder(numbers[i]!); });
    const bad = got.find((g) => g.status === 'rejected' && !(g.reason instanceof ApiError && g.reason.status === 404));
    if (bad?.status === 'rejected') throw bad.reason;
    return got.flatMap((g) => (g.status === 'fulfilled' ? [g.value] : []));
  })();
  const mine = { of, answer }; asking = mine;
  const over = () => { if (asking === mine) asking = null; }; answer.then(over, over);
  return answer;
}
export const toLine = (o: Order): OrderLine => ({ number: o.number, environment: o.environment, createdAt: o.createdAt, stage: o.stage, payment: o.payment, delivery: o.delivery, kind: o.kind, package: o.package, quantity: o.quantity, totalMinor: o.totalMinor, currency: o.currency, esims: o.esims ?? [] });
/** The same rule as the server's own list. A line without an id is still being prepared, or needs the emailed code first. */
export const toEsims = (o: Order): EsimLine[] => {
  if (o.kind !== 'sim' || !['paid', 'refund_pending', 'partially_refunded', 'refunded'].includes(o.payment) || ['failed', 'cancelled'].includes(o.fulfilment)) return [];
  const line = { order: o.number, environment: o.environment, package: o.package, orderedAt: o.createdAt, stage: o.stage, usage: null };
  return o.stage === 'preparing' || !o.esims?.length ? [{ id: null, ...line }] : o.esims.map((e) => ({ id: e.id, ...line }));
};
const newest = <T,>(list: T[], at: (x: T) => string) => list.sort((a, b) => at(b).localeCompare(at(a)));
/** Mine from the account, and any guest order this phone still holds a key for. */
async function both<T>(path: string, number: (x: T) => string, from: (o: Order) => T[], at: (x: T) => string): Promise<T[]> {
  const [mine, guest] = await Promise.all([useKeys.getState().session ? everyPage<T>(path) : [], kept()]), known = new Set(mine.map(number));
  return newest([...mine, ...guest.filter((o) => !known.has(o.number)).flatMap(from)], at);
}

const enter = async (a: SignedIn) => { await keepSession({ token: a.token!, since: Date.now(), customer: a.customer }); };
const update = (customer: Customer) => { const s = useKeys.getState().session; if (s) void keepSession({ ...s, customer }); };
/** eSewa needs a form sent from a web page. The app can offer it once our server has a page for that (M4). */
const LATER = ['esewa'];
const DAY = 86_400_000;
let fresh = 0, checking = false;

export const api = {
  config: () => ask<AppConfig>('/app-config'),
  places: async () => (await ask<ApiPlace[]>('/destinations')).map(toPlace),
  plans: async (slug: string) => (await ask<ApiPlacePage>(`/destinations/${encodeURIComponent(slug)}`)).packages.map(toPlan),
  plan: async (id: string) => toPlan(await ask<ApiPlan>(`/packages/${encodeURIComponent(id)}`)),
  featured: async () => (await ask<ApiPlan[]>('/packages?featured=true')).map(toPlan),
  devices: () => ask<Device[]>('/devices'),
  /** Banners made for the app in the CMS. `home` is the website's own headline. */
  offers: async () => (await ask<Listed[]>('/content/banner')).filter((b) => b.slug !== 'home').map((b) => ({ id: b.slug, title: b.title, body: b.summary, picture: b.picture, link: b.link })),
  faqs: async () => (await ask<Listed[]>('/content/faq')).map((f) => ({ q: f.title, a: f.body ?? '' })),
  policy: async (slug: string) => { const p = await ask<Words>(`/content/policy/${encodeURIComponent(slug)}`); return { title: p.title, intro: p.summary, sections: sections(p.body) }; },

  methods: async () => (await ask<Method[]>('/payment-methods')).filter((m) => !LATER.includes(m.code)),
  quote: (planId: string, shown: Currency, coupon = '', topUp?: { order: string; esim: string }) => {
    const body = { packageSlug: planId, currency: 'NPR', displayCurrency: shown, coupon: coupon || undefined };
    return topUp ? forOrder<Quote>(topUp.order, `/esims/${topUp.esim}/top-up-quotes`, { body }) : ask<Quote>('/quotes', { body, mine: true });
  },
  /** For one checkout. Sending the same key again gives the same order. */
  newKey: () => randomUUID(),
  order: async (quoteId: string, form: { name: string; email: string; phone: string }, key: string) => {
    const guest = !useKeys.getState().session, o = await ask<Placed>('/orders', { body: { quoteId, ...form, phoneSupportsEsim: true, acceptsTerms: true }, key, mine: true });
    if (guest) await keepOrder(o.number, { full: o.accessToken, follow: o.followToken }); // Saved before paying, so closing the app loses nothing.
    return { number: o.number };
  },
  startPayment: (number: string, method: string) => forOrder<Started>(number, '/payments', { body: { method } }),
  sendTransfer: (number: string, transactionNumber: string) => forOrder<unknown>(number, '/bank-transfer', { body: { transactionNumber } }),

  orders: () => both<OrderLine>('/orders', (o) => o.number, (o) => [toLine(o)], (o) => o.createdAt),
  oneOrder: (number: string) => forOrder<Order>(number),
  askRefund: (number: string, reason: string) => forOrder<unknown>(number, '/refund-request', { body: { reason } }),
  sendOrderCode: (number: string) => forOrder<unknown>(number, '/code', { body: {} }),
  openWithCode: async (number: string, code: string) => { const { accessToken } = await forOrder<{ accessToken: string }>(number, '/code/verify', { body: { code } }); await keepOrder(number, { full: accessToken }); },
  esims: () => both<EsimLine>('/esims', (e) => e.order, toEsims, (e) => e.orderedAt),
  usage: (order: string, id: string) => forOrder<Usage>(order, `/esims/${id}/usage`),
  /** Asked only by the install screen, because the server marks the order as delivered when it answers. */
  codes: async (order: string, id: string) => { const e = (await forOrder<Esim[]>(order, '/esims')).find((x) => x.id === id); if (!e) throw new ApiError(404, 'not_found', 'We can’t find that eSIM.'); return e; },
  topUps: async (order: string, id: string) => (await forOrder<ApiPlan[]>(order, `/esims/${id}/top-ups`)).map(toPlan),

  register: async (f: { name: string; email: string; password: string; marketing: boolean }) => (await ask<{ signUpId: string }>('/auth/register', { body: f })).signUpId,
  verify: async (signUpId: string, email: string, code: string) => enter(await ask<SignedIn>('/auth/verify-email', { body: { signUpId, email, code } })),
  signIn: async (email: string, password: string) => enter(await ask<SignedIn>('/auth/login', { body: { email, password } })),
  /** This phone forgets everything, even when the server can't be told. */
  signOut: async () => { const told = ask('/auth/logout', { body: {}, mine: true }).catch(() => {}); await forgetKeys(); await told; },
  forgot: (email: string) => ask<unknown>('/auth/forgot-password', { body: { email } }),
  changePassword: (current: string, password: string) => ask<void>('/auth/change-password', { body: { current, password }, mine: true }),
  deleteAccount: async (password: string) => { await ask<void>('/auth/me', { method: 'DELETE', body: { password }, mine: true }); await forgetKeys(); },
  saveCustomer: async (c: Partial<Omit<Customer, 'email'>>) => update((await ask<{ customer: Customer }>('/auth/me', { method: 'PATCH', body: c, mine: true })).customer),
  /** When the app opens: once a day the token is swapped, and otherwise we ask whether the details changed elsewhere. */
  keepFresh: async () => {
    const s = useKeys.getState().session; if (!s || checking || Date.now() - fresh < 10 * 60_000) return;
    checking = true;
    try {
      if (Date.now() - s.since > DAY) {
        const { token } = await ask<{ token: string }>('/auth/refresh', { body: {}, mine: true }), now = useKeys.getState().session;
        if (now?.token === s.token) await keepSession({ ...now, token, since: Date.now() });
      }
      const { customer } = await ask<{ customer: Customer | null }>('/auth/me', { mine: true }); if (customer) update(customer);
      fresh = Date.now();
    } catch { /* next time */ }
    checking = false;
  },
  friends: () => ask<Friends>('/referrals/mine', { mine: true }),
  startFriends: () => ask<Friends>('/referrals/mine', { body: {}, mine: true }),
  contact: (f: { topic: string; email: string; orderNumber: string; message: string }) => ask<{ number: string }>('/support', { body: f }),
  /** The answer is always the same, whether or not there is such an order. */
  lookup: (number: string, email: string) => ask<unknown>('/orders/lookup', { body: { number, email } }),
};
export type Offer = Awaited<ReturnType<typeof api.offers>>[number];
