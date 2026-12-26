import { useQuery } from '@tanstack/react-query';
import type { Order, Stage } from '@simrayu/shop';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

export const useOrders = () => useQuery({ queryKey: ['orders'], queryFn: api.orders });
const moving = (s?: Stage) => s === 'checking_payment' || s === 'preparing' || s === 'refund_in_progress';
/** Often at first, then less and less, while something is happening to the order. */
export const pause = (asked: number) => (asked < 15 ? 1000 : asked < 60 ? 5000 : 20_000);
export function useOrder(number: string) {
  const [slow, setSlow] = useState(false);
  const q = useQuery({ queryKey: ['order', number], queryFn: () => api.oneOrder(number), enabled: !!number, staleTime: 0, refetchInterval: ({ state }) => (moving(state.data?.stage) ? pause(state.dataUpdateCount) : false) });
  const stage = q.data?.stage, busy = moving(stage);
  useEffect(() => { setSlow(false); if (!busy) return; const t = setTimeout(() => setSlow(true), 12_000); return () => clearTimeout(t); }, [busy, stage]);
  return { ...q, slow };
}
export const paidStage = (o: Order) => ['ready', 'preparing', 'cannot_deliver', 'refund_in_progress', 'refunded'].includes(o.stage);
/** What the list says about delivery, beside the payment. */
export const deliveryText = (o: Order) => o.stage === 'ready' ? (o.kind === 'topup' ? 'Data added' : 'Delivered') : o.stage === 'preparing' ? 'Being prepared' : o.stage === 'cannot_deliver' ? 'Can’t be delivered' : o.stage === 'refunded' || o.stage === 'refund_in_progress' ? 'Cancelled' : 'Not yet';
export const paymentText = (o: Order) => o.stage === 'refunded' ? 'Refunded' : o.stage === 'refund_in_progress' ? 'Refund on its way' : paidStage(o) ? 'Paid' : o.stage === 'checking_payment' ? 'Being checked' : o.stage === 'expired' ? 'Not charged' : 'Not paid';
