'use client';
import { ApiError, type Customer } from '@simrayu/shop/orders';
export * from '@simrayu/shop/orders';

export interface Session { customer: Customer | null; csrfToken: string | null }
interface Options { method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; body?: unknown; token?: string; key?: string }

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
