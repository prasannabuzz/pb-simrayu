'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, getSession, setApi, setCsrf, type Customer, type Session } from './api';
import { firstStop, formatMoney, toPlan, type ApiPlan, type Currency, type Place, type Plan, type Price } from './plans';

interface Store {
  places: Place[]; first: string; testInbox: string | null;
  currency: Currency; setCurrency: (c: Currency) => void; money: (p: Price) => string;
  /** False until the browser's own settings and the session are known. */
  ready: boolean; customer: Customer | null; signIn: (s: Session) => void; update: (c: Customer) => void; signOut: () => Promise<void>;
  /** The account no longer exists, so there is nothing to sign out of. */
  forget: () => void;
}
const Ctx = createContext<Store | null>(null);
const CURRENCY = 'simrayu-currency', TOKENS = 'simrayu-orders';
const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* storage blocked: carry on without it */ } };

export function StoreProvider({ apiUrl, places, children }: { apiUrl: string; places: Place[]; children: ReactNode }) {
  setApi(apiUrl);
  const [currency, set] = useState<Currency>('NPR'), [customer, setCustomer] = useState<Customer | null>(null), [ready, setReady] = useState(false);
  const signIn = useCallback((s: Session) => { setCsrf(s.csrfToken); setCustomer(s.customer); if (s.customer?.currency) { set(s.customer.currency); write(CURRENCY, s.customer.currency); } }, []);
  useEffect(() => {
    if (read(CURRENCY) === 'USD') set('USD');
    getSession().then(signIn, () => {}).finally(() => setReady(true));
  }, [signIn]);
  const value = useMemo<Store>(() => ({
    places, first: firstStop(places), testInbox: /^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(apiUrl) ? `${apiUrl}/v1/mock/inbox` : null,
    // The choice also goes with the account, so the phone app shows the same.
    currency, setCurrency: (c) => { set(c); write(CURRENCY, c); if (customer) api<{ customer: Customer }>('/auth/me', { method: 'PATCH', body: { currency: c } }).then((r) => setCustomer(r.customer), () => {}); }, money: (p) => formatMoney(p[currency], currency),
    ready, customer, signIn, update: setCustomer,
    // Order tokens go too, so the next person at this computer cannot open the QR codes.
    signOut: async () => { await api('/auth/logout', { method: 'POST' }); forgetTokens(); signIn({ customer: null, csrfToken: null }); },
    forget: () => { forgetTokens(); signIn({ customer: null, csrfToken: null }); },
  }), [places, apiUrl, currency, ready, customer, signIn]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useStore = () => { const v = useContext(Ctx); if (!v) throw new Error('StoreProvider is missing'); return v; };
export const usePlace = (slug: string) => useStore().places.find((p) => p.slug === slug);

// ── The keys to orders placed or opened in this browser. The API lets each one lapse: after a day, or 30 minutes for an emailed code. ──
const tokens = (): Record<string, string> => { try { return JSON.parse(read(TOKENS) ?? '{}'); } catch { return {}; } };
let memory: Record<string, string> = {};
export const tokenFor = (number: string): string | undefined => memory[number] ?? tokens()[number];
export function keepToken(number: string, token: string) { memory[number] = token; write(TOKENS, JSON.stringify(Object.fromEntries([...Object.entries(tokens()).filter(([n]) => n !== number), [number, token]].slice(-30)))); }
// ── A friend's code from a shared link, kept until the first order. It lapses after 30 days. ──
const FRIEND = 'simrayu-friend-code';
export const friendCode = (): string => { try { const f = JSON.parse(read(FRIEND) ?? 'null'); return f && Date.now() - f.at < 30 * 86_400_000 ? String(f.code) : ''; } catch { return ''; } };
export const keepFriendCode = (code: string) => write(FRIEND, JSON.stringify({ code, at: Date.now() }));
export const dropFriendCode = () => { try { localStorage.removeItem(FRIEND); } catch { /* storage blocked */ } };
function forgetTokens() { memory = {}; try { localStorage.removeItem(TOKENS); } catch { /* storage blocked */ } }

interface Loaded { slug: string; plans: Plan[] }
/** Plans for one place. Starts with what the server sent, and asks the API when the place changes. `shown` stays on the last place meanwhile. */
export function usePlans(slug: string, start: Loaded | null) {
  const [shown, setShown] = useState(start), [failed, setFailed] = useState(false), [tries, setTries] = useState(0), current = shown?.slug === slug;
  useEffect(() => {
    if (current || !slug) return;
    let on = true;
    setFailed(false);
    api<{ packages: ApiPlan[] }>(`/destinations/${slug}`).then((d) => { if (on) setShown({ slug, plans: d.packages.map(toPlan) }); }, () => { if (on) setFailed(true); });
    return () => { on = false; };
  }, [slug, current, tries]);
  return { shown, loading: !current && !failed, failed: failed && !current, retry: () => setTries((n) => n + 1) };
}
