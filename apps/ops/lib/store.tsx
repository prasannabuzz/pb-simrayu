'use client';
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { auditLog, orders as seed, type Order } from '@simrayu/mock-data';

type Audit = (typeof auditLog)[number];
interface Ops { orders: Order[]; audit: Audit[]; act: (id: string, patch: Partial<Order>, what: string, detail?: string) => void; log: (what: string, item: string, detail?: string) => void }
const Ctx = createContext<Ops | null>(null);
/** Changes live in memory and disappear on reload. */
export function OpsProvider({ children }: { children: ReactNode }) {
  const [orders, setOrders] = useState(seed);
  const [audit, setAudit] = useState<Audit[]>(auditLog);
  const v = useMemo<Ops>(() => {
    const log: Ops['log'] = (what, item, detail = '') => setAudit((a) => [{ at: 'Just now', who: 'Demo Administrator', what, item, detail }, ...a]);
    return { orders, audit, log, act: (id, patch, what, detail) => { setOrders((l) => l.map((o) => (o.id === id ? { ...o, ...patch } : o))); log(what, id, detail); } };
  }, [orders, audit]);
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>;
}
export const useOps = () => useContext(Ctx)!;
