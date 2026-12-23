'use client';
import { useEffect } from 'react';
import { destinationBySlug, formatMoney } from '@simrayu/mock-data';
import { planOf, useStore, type WebOrder } from './store';

/** Everything an order page needs to say, without a layout. Also plays the supplier's part in the prototype. */
export function useOrder(id: string) {
  const { order, updateOrder, ready } = useStore();
  const o = order(id), parent = o?.topUpFor ? order(o.topUpFor) : undefined;
  useEffect(() => {
    if (!o || o.payment !== 'paid' || o.fulfilment !== 'queued') return;
    const t = setTimeout(() => {
      updateOrder(o.id, { fulfilment: 'fulfilled', delivery: 'delivered' });
      if (parent) updateOrder(parent.id, { extraGb: parent.extraGb + (planOf(o).dataGb ?? 0) });
    }, 2200);
    return () => clearTimeout(t);
  }, [o?.id, o?.payment, o?.fulfilment]);
  return { ready, view: o && describe(o, parent), update: (patch: Partial<WebOrder>) => updateOrder(id, patch) };
}
export type OrderView = ReturnType<typeof describe>;
function describe(o: WebOrder, parent?: WebOrder) {
  const p = planOf(o), d = destinationBySlug(p.destination)!;
  const done = o.fulfilment === 'fulfilled', paid = o.payment === 'paid', refund = o.payment === 'refund_pending', soldOut = o.fulfilment === 'failed' && !refund, bank = o.method === 'Bank transfer';
  const total = p.dataGb === null ? null : p.dataGb + o.extraGb, left = total === null ? null : Math.max(0, total - o.usedGb), amount = formatMoney(o.amount, o.currency);
  const [head, say] = refund ? ['Your refund is on its way', `We’ll return ${amount} to your ${o.method} payment and email you when it’s sent.`]
    : done ? (parent ? ['Data added', `${p.dataGb} GB is now on your ${d.name} eSIM. There is nothing to install.`] : ['Your eSIM is ready', `Install it on Wi-Fi before you leave. We also sent it to ${o.email}.`])
    : soldOut ? ['We can’t deliver this plan', 'Your payment arrived, but the supplier has run out. Choose a refund, or talk to us about another plan.']
    : paid ? ['Getting your eSIM ready', o.fulfilment === 'submitted' ? 'This is taking longer than usual. Your payment is safe. You can close this page and we’ll email you.' : 'Payment confirmed. This usually takes a moment.']
    : o.payment === 'processing' ? (bank ? ['We’re checking your transfer', 'A person compares it with our bank statement. We’ll email you when it’s done.'] : ['We’re confirming your payment', `${o.method} hasn’t confirmed yet. Please don’t pay again. We’ll keep checking and email you.`])
    : o.payment === 'failed' ? ['The payment didn’t go through', 'You have not been charged. Your order is saved, so you can try again.'] : o.payment === 'cancelled' ? ['You cancelled the payment', 'You have not been charged. Your order is saved, so you can try again.'] : ['This order is waiting for payment', 'Your plan is ready when you are.'];
  const canRefund = done && o.usedGb === 0 && !o.refundRequested && !parent;
  const facts: [string, string][] = [['Placed', o.created], ['Paid with', o.method], ['Amount charged', paid || refund ? amount : 'Nothing yet'], ...(o.shown.startsWith('USD') ? [['Shown as', o.shown] as [string, string]] : [])];
  return { o, p, d, parent, done, paid, refund, soldOut, waiting: !paid && !refund, slow: paid && o.fulfilment === 'submitted', total, left, amount, head, say, canRefund, facts };
}
