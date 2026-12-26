import { useQuery } from '@tanstack/react-query';
import type { Order, OrderLine, PaymentStatus, Stage } from '@simrayu/shop';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

export const useOrders = () => useQuery({ queryKey: ['orders'], queryFn: api.orders, staleTime: 30_000 });
const moving = (s?: Stage) => s === 'checking_payment' || s === 'preparing' || s === 'refund_in_progress';
/** The payment page is open in the browser, and we have no answer yet. */
export const paying = (o?: Pick<Order, 'stage' | 'payments'>) => o?.stage === 'awaiting_payment' && o.payments[0]?.status === 'open';
/** Often at first, then less and less, while something is happening to the order. */
export const pause = (asked: number) => (asked < 15 ? 2000 : asked < 60 ? 5000 : 20_000);
export function useOrder(number: string) {
  const [slow, setSlow] = useState(false);
  const q = useQuery({ queryKey: ['order', number], queryFn: () => api.oneOrder(number), enabled: !!number, staleTime: 0, refetchInterval: ({ state }) => (moving(state.data?.stage) ? pause(state.dataUpdateCount) : paying(state.data) ? 5000 : false) });
  const stage = q.data?.stage, busy = moving(stage);
  useEffect(() => { setSlow(false); if (!busy) return; const t = setTimeout(() => setSlow(true), 12_000); return () => clearTimeout(t); }, [busy, stage]);
  return { ...q, slow };
}
export const paidStage = (o: Pick<OrderLine, 'stage'>) => ['ready', 'preparing', 'cannot_deliver', 'refund_in_progress', 'refunded'].includes(o.stage);
/** What the list says about delivery, beside the payment. */
export const deliveryText = (o: Pick<OrderLine, 'stage' | 'kind' | 'delivery'>) => o.stage === 'preparing' ? 'Being prepared' : o.stage === 'cannot_deliver' ? 'Can’t be delivered' : o.stage === 'refunded' || o.stage === 'refund_in_progress' ? 'Cancelled' : o.stage !== 'ready' ? 'Not yet' : o.kind === 'topup' ? 'Data added'
  : { not_ready: 'Being prepared', available: 'Ready in the app', sent: 'Sent by email', send_failed: 'Ready in the app', delivered: 'Delivered' }[o.delivery];
const pay: Record<PaymentStatus, string> = { pending: 'Not paid', processing: 'Being checked', review: 'Being checked', paid: 'Paid', failed: 'Didn’t go through', cancelled: 'Cancelled', expired: 'Not charged', refund_pending: 'Refund on its way', partially_refunded: 'Partly refunded', refunded: 'Refunded' };
export const paymentText = (o: Pick<OrderLine, 'payment'>) => pay[o.payment];
/** Orders made while we test are marked everywhere they appear. */
export const isTest = (o: Pick<OrderLine, 'environment'>) => o.environment !== 'production';
