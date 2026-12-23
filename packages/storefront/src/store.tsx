'use client';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { formatMoney, planById, type Currency, type DeliveryStatus, type FulfilmentStatus, type PaymentStatus, type Plan, type Price } from '@simrayu/mock-data';

export type Method = 'Khalti' | 'eSewa' | 'Bank transfer';
export interface WebOrder {
  id: string; planId: string; name: string; email: string; phone: string; method: Method; amount: number; currency: Currency; shown: string; created: string;
  payment: PaymentStatus; fulfilment: FulfilmentStatus; delivery: DeliveryStatus; usedGb: number; extraGb: number; topUpFor?: string; reference?: string; refundRequested?: boolean;
}
export const DEMO_ID = 'SR-DEMO';
const demo: WebOrder = { id: DEMO_ID, planId: 'india-5gb-30d', name: 'Sample Customer', email: 'sample@example.com', phone: '', method: 'Khalti', amount: planById('india-5gb-30d')!.price.NPR, currency: 'NPR', shown: formatMoney(planById('india-5gb-30d')!.price.NPR, 'NPR'), created: '2026-12-18', payment: 'paid', fulfilment: 'fulfilled', delivery: 'delivered', usedGb: 3, extraGb: 0 };

interface Saved { currency: Currency; compare: string[]; orders: WebOrder[]; signedIn: boolean }
interface Store extends Saved {
  ready: boolean; money: (p: Price) => string; setCurrency: (c: Currency) => void; toggleCompare: (id: string) => boolean; clearCompare: () => void;
  addOrder: (o: WebOrder) => void; updateOrder: (id: string, patch: Partial<WebOrder>) => void; order: (id: string) => WebOrder | undefined; setSignedIn: (v: boolean) => void;
}
const initial: Saved = { currency: 'NPR', compare: [], orders: [demo], signedIn: false };
const KEY = 'simrayu-prototype-v1';
const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [s, set] = useState(initial);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try { const raw = localStorage.getItem(KEY); if (raw) set({ ...initial, ...JSON.parse(raw) }); } catch { /* storage blocked: carry on in memory */ }
    setReady(true);
  }, []);
  useEffect(() => { if (ready) try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* same */ } }, [s, ready]);
  const value = useMemo<Store>(() => ({
    ...s, ready, money: (p) => formatMoney(p[s.currency], s.currency),
    setCurrency: (currency) => set((x) => ({ ...x, currency })),
    toggleCompare: (id) => {
      if (!s.compare.includes(id) && s.compare.length >= 3) return false;
      set((x) => ({ ...x, compare: x.compare.includes(id) ? x.compare.filter((c) => c !== id) : [...x.compare, id] }));
      return true;
    },
    clearCompare: () => set((x) => ({ ...x, compare: [] })),
    addOrder: (o) => set((x) => ({ ...x, orders: [o, ...x.orders] })),
    updateOrder: (id, patch) => set((x) => ({ ...x, orders: x.orders.map((o) => (o.id === id ? { ...o, ...patch } : o)) })),
    order: (id) => s.orders.find((o) => o.id === id),
    setSignedIn: (signedIn) => set((x) => ({ ...x, signedIn })),
  }), [s, ready]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useStore = () => { const v = useContext(Ctx); if (!v) throw new Error('StoreProvider is missing'); return v; };
export const planOf = (o: WebOrder): Plan => planById(o.planId)!;
