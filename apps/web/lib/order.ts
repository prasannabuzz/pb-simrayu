'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError, messageOf, type Esim, type Order, type Usage } from './api';
import { keepToken, tokenFor, useStore } from './store';

const MOVING = ['checking_payment', 'preparing', 'refund_in_progress'];
/** One order, kept up to date while something is happening to it. */
export function useOrder(number: string) {
  const { ready, customer } = useStore();
  const [order, setOrder] = useState<Order | null>(null), [missing, setMissing] = useState(false), [error, setError] = useState(''), [slow, setSlow] = useState(false);
  const load = useCallback(async () => {
    try { const o = await api<Order>(`/orders/${encodeURIComponent(number)}`, { token: tokenFor(number) }); setOrder(o); setMissing(false); setError(''); return o; }
    catch (e) { if (e instanceof ApiError && e.status === 404) setMissing(true); else setError(messageOf(e)); }
  }, [number]);

  useEffect(() => {
    if (!ready) return;
    let on = true;
    (async () => {
      // The emailed link carries its key after "#", which never reaches a server. Take it, then clear it from the address bar.
      const linked = new URLSearchParams(location.hash.slice(1)).get('access');
      if (linked) {
        history.replaceState(null, '', location.pathname + location.search);
        // This browser may already hold a better key, from placing the order. Keep that one while it works.
        const has = tokenFor(number) ? await api<Order>(`/orders/${encodeURIComponent(number)}`, { token: tokenFor(number) }).then((o) => o.access === 'full', () => false) : false;
        if (!has) keepToken(number, linked);
      }
      if (on || linked) await load();
    })();
    return () => { on = false; };
  }, [ready, customer?.email, number, load]);

  const moving = !!order && MOVING.includes(order.stage), stage = order?.stage, retrying = !!error && !missing;
  useEffect(() => {
    if (!moving && !retrying) return;
    let timer: ReturnType<typeof setTimeout>, n = 0, on = true;
    setSlow(false);
    // Often at first, then less and less.
    const next = () => { timer = setTimeout(async () => { if (document.visibilityState === 'visible') { n++; if (n === 10) setSlow(true); await load(); } if (on) next(); }, n < 15 ? 1000 : n < 60 ? 5000 : 20_000); };
    next();
    return () => { on = false; clearTimeout(timer); };
  }, [moving, stage, retrying, load]);
  return { ready, order, missing, error, slow, reload: load };
}

export interface Line { id: string; esim: Esim | null; usage: Usage | null; noUsage: boolean }
/** The QR codes and the data left. Asking for the QR codes tells the API that the customer has them. */
export function useEsims(order: Order | null, codes = true) {
  const [lines, setLines] = useState<Line[] | null>(null), [error, setError] = useState(''), [tries, setTries] = useState(0), asked = useRef('');
  const show = order?.stage === 'ready' && order.access === 'full' && order.kind === 'sim' && order.esims?.length ? order.number : '';
  useEffect(() => {
    if (!show || asked.current === `${show}/${tries}`) return;
    asked.current = `${show}/${tries}`;
    const token = tokenFor(show), at = `/orders/${show}/esims`;
    setError('');
    (codes ? api<Esim[]>(at, { token }) : Promise.resolve([])).then((esims) => {
      const ids = order!.esims!.map((e) => e.id);
      setLines(ids.map((id) => ({ id, esim: esims.find((e) => e.id === id) ?? null, usage: null, noUsage: false })));
      for (const id of ids) api<Usage>(`${at}/${id}/usage`, { token }).then((usage) => usage, () => null).then((usage) => setLines((l) => l && l.map((x) => (x.id === id ? { ...x, usage, noUsage: !usage } : x))));
    }, (e) => setError(messageOf(e)));
  }, [show, tries, codes, order]);
  return { lines, error, retry: () => setTries((n) => n + 1) };
}
