'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useToast } from '../index';

/** An answer the page can act on. `code` is stable; `message` can be shown as it is. */
export class ApiError extends Error {
  constructor(readonly status: number, readonly code: string, message: string, readonly fields: Record<string, string> = {}) { super(message); }
}
export interface Me { id: string; name: string; email: string; environment: 'local' | 'test' | 'staging' | 'production'; twoFactor: boolean; permissions: string[]; csrfToken: string }
type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

let base = '', csrf = '';
const signedOut = new Set<() => void>(), changed = new Set<() => void>();
export const setApi = (url: string) => { base = url; };
export const setCsrf = (token: string) => { csrf = token; };
const listen = (set: Set<() => void>, f: () => void) => { set.add(f); return () => { set.delete(f); }; };
export const onSignedOut = (f: () => void) => listen(signedOut, f);
/** Something was saved, so what is on the screen may be old. */
const refreshAll = () => changed.forEach((f) => f());

/** Asks the API as the signed-in member of staff. The sign-in cookie goes along by itself. After a change, everything on the screen is read again. */
export async function api<T = void>(path: string, body?: unknown, method: Method = body === undefined ? 'GET' : 'POST', { again = true, quiet = false } = {}): Promise<T> {
  let r: Response;
  try { r = await fetch(`${base}/v1${path}`, { method, credentials: 'include', headers: { ...(body !== undefined && { 'content-type': 'application/json' }), ...(method !== 'GET' && csrf && { 'x-csrf-token': csrf }) }, body: body === undefined ? undefined : JSON.stringify(body) }); }
  catch { throw new ApiError(0, 'offline', 'The server isn’t answering. Check your connection and try again.'); }
  const data = await r.json().catch(() => undefined);
  if (r.ok) { if (method !== 'GET' && !quiet) refreshAll(); return data as T; }
  const e = data?.error ?? {};
  // Signing in to the other portal changes the token. Get the new one and ask once more.
  if (e.code === 'bad_csrf' && again) { csrf = (await api<Me>('/staff/me')).csrfToken; return api<T>(path, body, method, { again: false, quiet }); }
  if (e.code === 'signed_out' || e.code === 'mfa_required') signedOut.forEach((f) => f());
  throw new ApiError(r.status, e.code ?? 'unknown', e.message ?? 'Something went wrong on our side. Please try again.', e.fields);
}
/** For questions that need a body but save nothing. */
export const ask = <T,>(path: string, body: unknown) => api<T>(path, body, 'POST', { quiet: true });
export const messageOf = (e: unknown) => (e instanceof ApiError ? Object.values(e.fields)[0] ?? e.message : 'Something went wrong. Please try again.');

export interface Loaded<T> { data?: T; error?: unknown; loading: boolean; reload: () => void }
/** Reads one address and keeps it fresh: after every change, and when someone comes back to this tab. Null reads nothing. */
export function useApi<T>(path: string | null): Loaded<T> {
  const [s, set] = useState<{ path: string | null; data?: T; error?: unknown }>({ path: null }), [n, bump] = useState(0);
  const reload = useCallback(() => bump((x) => x + 1), []);
  useEffect(() => {
    if (path === null) return;
    let live = true;
    api<T>(path).then((data) => { if (live) set({ path, data }); }, (error) => { if (live) set((old) => ({ path, error, data: old.path === path ? old.data : undefined })); });
    return () => { live = false; };
  }, [path, n]);
  useEffect(() => { const back = () => { if (document.visibilityState === 'visible') reload(); }, stop = listen(changed, reload); document.addEventListener('visibilitychange', back); return () => { stop(); document.removeEventListener('visibilitychange', back); }; }, [reload]);
  const mine = s.path === path;
  return { data: s.data, error: mine ? s.error : undefined, loading: path !== null && !mine, reload };
}

/** For buttons that act at once. Says what happened, and ignores a second click while the first is on its way. */
export function useAct() {
  const toast = useToast(), [busy, setBusy] = useState(false), now = useRef(false);
  const act = async (work: () => Promise<unknown>, done?: string) => {
    if (now.current) return false;
    now.current = true; setBusy(true);
    try { await work(); if (done) toast(done); return true; } catch (e) { toast(messageOf(e)); return false; } finally { now.current = false; setBusy(false); }
  };
  return { act, busy };
}
export const query = (q: Record<string, string | number | boolean | null | undefined>) => { const s = new URLSearchParams(Object.entries(q).filter(([, v]) => v !== '' && v !== null && v !== undefined).map(([k, v]) => [k, String(v)])).toString(); return s && `?${s}`; };

// ── Dates are shown in Nepal time, wherever the browser is ──
const zone = { timeZone: 'Asia/Kathmandu' } as const;
const dateOnly = new Intl.DateTimeFormat('en-GB', { ...zone, day: 'numeric', month: 'short', year: 'numeric' }), clock = new Intl.DateTimeFormat('en-GB', { ...zone, hour: '2-digit', minute: '2-digit' });
type When = string | null | undefined;
export const day = (d: When) => (d ? dateOnly.format(new Date(d)) : '–');
export const dayTime = (d: When) => (d ? `${day(d)}, ${clock.format(new Date(d))}` : '–');
/** The date in Nepal as 2026-12-24, some days from now. */
export const isoDay = (offset = 0) => new Date(Date.now() + 345 * 60_000 + offset * 86_400_000).toISOString().slice(0, 10);
export function ago(d: string) { const m = Math.round((Date.now() - Date.parse(d)) / 60_000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : day(d); }

export function money(minor: number, currency: string = 'NPR') {
  const digits = currency === 'NPR' && minor % 100 === 0 ? 0 : 2;
  return `${currency} ${(minor / 100).toLocaleString(currency === 'NPR' ? 'en-IN' : 'en-US', { minimumFractionDigits: digits, maximumFractionDigits: 2 })}`;
}
/** Whole rupees, for tables and totals. */
export const rounded = (minor: number) => money(Math.round(minor / 100) * 100);
export const words = (s: string) => { const t = s.replaceAll('_', ' '); return t[0].toUpperCase() + t.slice(1); };
