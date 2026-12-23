'use client';
import { useSyncExternalStore } from 'react';
import { DEMO_ID } from '@simrayu/storefront/store';
import { addDays, isDate, tripDays, type Plan } from '@simrayu/mock-data';

export interface Trip { from: string; to: string }
interface Saved { now: Trip | null; orders: Record<string, Trip> }
export const LONGEST = 90;
const KEY = 'simrayu-trip-v1';
const none: Saved = { now: null, orders: {} };
// The sample order needs sample dates, so its calendar has something to show.
const sample: Record<string, Trip> = { [DEMO_ID]: { from: '2026-12-19', to: '2027-01-02' } };
const good = (t: unknown): t is Trip => { const x = t as Trip | null; return !!x && isDate(x.from) && isDate(x.to) && x.to >= x.from && tripDays(x.from, x.to) <= LONGEST; };

let state: Saved | null = null;
const listeners = new Set<() => void>();
function get(): Saved {
  if (state) return state;
  state = none;
  try { const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (raw) state = { now: good(raw.now) ? raw.now : null, orders: Object.fromEntries(Object.entries(raw.orders ?? {}).filter((e): e is [string, Trip] => good(e[1]))) }; } catch { /* storage blocked or damaged: start empty */ }
  return state;
}
function set(next: Saved) { state = next; try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* keep in memory */ } listeners.forEach((f) => f()); }
const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };

/** The dates being planned, and the dates each order was bought for. Kept in this browser only. */
export function useTrips() {
  const s = useSyncExternalStore(subscribe, get, () => none);
  return { trip: s.now, days: s.now ? tripDays(s.now.from, s.now.to) : 0, setTrip: (now: Trip | null) => set({ ...get(), now }), tripOf: (id: string): Trip | undefined => s.orders[id] ?? sample[id], keep: (id: string, t: Trip) => set({ ...get(), orders: { ...get().orders, [id]: t } }) };
}
/** Today on the customer's own clock. */
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/** Plans that start counting on installation must wait until the day you leave. */
export const installDay = (p: Plan, t: Trip) => (p.activation === 'installation' ? t.from : addDays(t.from, -1));
export const nDays = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;
export const covers = (p: Plan, days: number) => { const bare = Math.max(0, days - p.days); return { bare, say: bare ? `${nDays(bare)} without data` : days === 1 ? 'Covers your day' : `Covers all ${days} days` }; };
/** What the plan works out to for each day it is used on this trip. */
export const perDay = (p: Plan, days: number) => { if (p.dataGb === null) return null; const gb = p.dataGb / Math.min(p.days, days); return gb >= 1 ? `${Math.round(gb * 10) / 10} GB a day` : `${Math.round(gb * 100) * 10} MB a day`; };
