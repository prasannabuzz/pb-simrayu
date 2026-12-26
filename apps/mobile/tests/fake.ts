import type { ApiPlace, ApiPlan, Esim, Order } from '../../../packages/shop/src/api';

/** A small stand-in for the API. The shapes are the API's own, so a changed answer breaks the build here. */
export const me = { name: 'Asha Rai', email: 'asha@example.com', phone: '9800000000', marketing: false, currency: null };
const country = { slug: 'thailand', name: 'Thailand', kind: 'country' as const, iso2: 'TH' };
export const plan: ApiPlan = { id: 'p1', slug: 'thailand-5gb-30d', title: 'Thailand 5 GB', kind: 'sim', destination: country, dataMb: 5120, unlimited: false, days: 30, voiceMinutes: null, sms: null, network: 'AIS', has5g: true, hotspot: true, rechargeable: true, activation: 'first-use', fairUse: null, featured: true, price: { NPR: 150000, USD: 1100 } };
const { price: _, ...snapshot } = plan;
const place: ApiPlace = { ...country, note: '', tags: [], covers: [], popular: 1, fromPrice: plan.price };
export const E1 = '01a2b0d7-0000-7000-8000-000000000001';
const base = { environment: 'mock' as const, createdAt: '2026-12-25T10:00:00.000Z', kind: 'sim' as const, package: snapshot, quantity: 1, currency: 'NPR' as const, totalMinor: 150000 };
export const order = (x: Partial<Order> = {}): Order => ({ ...base, number: 'SR-WEB1', access: 'full', stage: 'ready', payment: 'paid', fulfilment: 'fulfilled', delivery: 'available', email: me.email, name: me.name, phone: me.phone, esims: [{ id: E1 }], topUpFor: null, subtotalMinor: 150000, discountMinor: 0, taxIncludedMinor: 0, display: { currency: 'NPR', totalMinor: 150000 }, priceHeldUntil: base.createdAt, payments: [{ reference: 'r', method: 'mock', status: 'paid', amountMinor: 150000, currency: 'NPR', createdAt: base.createdAt }], refunds: [], ...x });
const codes: Esim = { id: E1, iccid: '89000', installation: { activationCode: 'LPA:1$smdp.example$SECRET-CODE', smdpAddress: 'smdp.example', confirmationCode: null, iosUrl: 'https://esimsetup.apple.com/x', androidUrl: null } };

interface Call { method: string; path: string; headers: Record<string, string>; body?: Record<string, unknown> }
interface World { offline: boolean; /** Orders of the account. */ mine: Order[]; /** Guest orders, by number, with the keys that open them. */ guests: { order: Order; full: string[]; follow: string[] }[]; token: string; oldest: string; notices: { id: string; title: string; body: string }[]; banners: object[]; calls: Call[]; usage: 'not_active' | 'active' | 503 }
const start = (): World => ({ offline: false, mine: [], guests: [], token: 'T1', oldest: '0.0.0', notices: [], banners: [], calls: [], usage: 'not_active' });
export const world = start();
export const reset = () => { Object.assign(world, start()); };
export const called = (method: string, path: RegExp) => world.calls.filter((c) => c.method === method && path.test(c.path));
const no = (status: number, code: string, message = code) => ({ status, body: { error: { code, message } } }), yes = (body: unknown, status = 200) => ({ status, body });

function answer({ method, path, headers, body }: Call): { status: number; body?: unknown } {
  const signedIn = headers.authorization === `Bearer ${world.token}`, [url = ''] = path.split('?'), at = `${method} ${url}`;
  if (headers.authorization && !signedIn) return no(401, 'signed_out');
  switch (at) {
    case 'GET /app-config': return yes({ oldest: { ios: world.oldest, android: world.oldest }, notices: world.notices });
    case 'GET /destinations': return yes([place]);
    case 'GET /destinations/thailand': return yes({ ...place, seoTitle: null, seoText: null, alsoCoveredBy: [], packages: [plan] });
    case 'GET /packages': return yes([plan]);
    case 'GET /packages/thailand-5gb-30d': return yes(plan);
    case 'GET /devices': case 'GET /content/faq': return yes([]);
    case 'GET /content/banner': return yes(world.banners);
    case 'GET /payment-methods': return yes([{ code: 'mock', name: 'Test', environment: 'mock', automatic: true }, { code: 'esewa', name: 'eSewa', environment: 'sandbox', automatic: true }]);
    case 'POST /quotes': return yes({ id: 'q1', package: snapshot, quantity: 1, currency: 'NPR', subtotalMinor: 150000, discountMinor: 0, taxIncludedMinor: 0, totalMinor: 150000, coupon: null, display: { currency: 'NPR', totalMinor: 150000 }, expiresAt: new Date(Date.now() + 900_000).toISOString() }, 201);
    case 'POST /orders': { const o = order({ number: 'SR-APP1', stage: 'awaiting_payment', payment: 'pending', fulfilment: 'not_started', delivery: 'not_ready', esims: [], payments: [] }); if (signedIn) world.mine = [o]; else world.guests = [{ order: o, full: ['F1'], follow: ['W1'] }]; return yes({ number: o.number, accessToken: 'F1', followToken: 'W1' }, 201); }
    case 'POST /auth/login': return body?.password === 'right-password' ? yes({ customer: me, csrfToken: null, token: world.token }) : no(401, 'bad_sign_in', 'That email and password don’t match.');
    case 'POST /auth/logout': return yes(undefined, 204);
    case 'GET /auth/me': return yes({ customer: signedIn ? me : null, csrfToken: null });
    case 'PATCH /auth/me': return yes({ customer: { ...me, ...body } });
    case 'GET /orders': return signedIn ? yes(world.mine.map((o) => ({ ...o, esims: o.esims ?? [] }))) : no(401, 'sign_in');
    case 'GET /esims': return signedIn ? yes(world.mine.filter((o) => o.stage === 'ready').map((o) => ({ id: E1, order: o.number, environment: o.environment, package: o.package, orderedAt: o.createdAt, stage: o.stage, usage: null }))) : no(401, 'sign_in');
  }
  const m = /^\/orders\/([^/]+)(.*)$/.exec(url); if (!m) return no(404, 'not_found');
  const key = headers['x-order-token'] ?? '', guest = world.guests.find((g) => g.order.number === m[1]), own = signedIn ? world.mine.find((o) => o.number === m[1]) : undefined, full = !!own || !!guest?.full.includes(key), found = own ?? (full || guest?.follow.includes(key) ? guest?.order : undefined);
  if (!found) return no(404, 'not_found');
  const { esims: __, name: ___, ...less } = found;
  if (method === 'GET' && !m[2]) return yes(full ? found : { ...less, access: 'link', email: 'a•••@example.com' });
  if (m[2] === '/payments') return yes({ reference: 'r', expiresAt: base.createdAt, action: { kind: 'redirect', url: 'http://localhost:3000/pay/r' } }, 201);
  if (m[2] === '/code') return yes({ next: 'check_email' }, 202);
  if (m[2] === '/code/verify') { if (body?.code !== '123456') return no(400, 'bad_code', 'That code is wrong.'); guest!.full.push('F2'); return yes({ accessToken: 'F2' }); }
  if (!full) return no(403, 'code_required');
  if (m[2] === '/esims') return yes([codes]);
  if (m[2]!.endsWith('/usage')) return world.usage === 503 ? no(503, 'supplier') : yes({ status: world.usage, unlimited: false, totalMb: 5120, remainingMb: 5120, expiresAt: null, checkedAt: new Date().toISOString() });
  return no(404, 'not_found');
}
global.fetch = (async (url: string, init: RequestInit) => {
  if (world.offline) throw new TypeError('Network request failed');
  const c: Call = { method: init.method!, path: url.replace(/^.*\/v1/, ''), headers: init.headers as Record<string, string>, body: init.body ? JSON.parse(String(init.body)) : undefined };
  world.calls.push(c); const { status, body } = answer(c);
  return { status, ok: status < 400, text: async () => (body === undefined ? '' : JSON.stringify(body)) };
}) as never;
