'use client';
import { useState } from 'react';
import { Can, Card, ConfirmButton, Input, Rows, Segmented, api, cx, day, dayTime, money, useApi, useToast } from '@simrayu/kit/portal';
import { method, type Order, type Payment, type RefundFacts, type Usage } from '@/lib/types';
import { OrderLink } from './order-table';

/** "1,250.50" as 125050. Null when it isn't an amount above zero. */
export function minor(text: string): number | null {
  const t = text.replaceAll(',', '').trim();
  return /^\d{1,8}(\.\d{1,2})?$/.test(t) && Number(t) > 0 ? Math.round(Number(t) * 100) : null;
}
/** Something is wrong with this payment and only a person can say what happens to it. */
export function PaymentReview({ p, order, className }: { p: Payment; order?: { id: string; number: string; name: string }; className?: string }) {
  const toast = useToast(), got = p.gatewayTransactionId ? p.receivedMinor : null;
  const decide = (decision: string, done: string) => async (note: string) => { await api(`/ops/payments/${p.id}/review`, { decision, note }); toast(done); };
  return <Card className={cx('border-2 border-danger/40 p-5 sm:p-7', className)}><h2 className="text-2xl">{order ? <OrderLink order={order} /> : 'This payment needs a decision'}</h2><p className="mt-1">{p.reviewReason ?? 'The payment doesn’t match the order.'}</p>
    <Rows className="mt-2" items={[...(order ? [['Customer', order.name] as [string, string]] : []), ['Paid with', method(p.gateway)], ['Expected', money(p.amountMinor, p.currency)], ['Received', got ? money(got, p.receivedCurrency ?? p.currency) : 'Nothing we could match'], ['Reference', p.gatewayTransactionId ?? p.submittedReference ?? p.merchantReference]]} />
    <Can do="finance.edit"><div className="mt-5 flex flex-wrap gap-2">
      {got ? <><ConfirmButton label="Accept the payment" title="Accept this payment as it is?" confirm="Accept" reason onConfirm={decide('accept', 'Accepted. The eSIM is being ordered')}>The order counts as paid, and the eSIM is ordered straight away.</ConfirmButton><ConfirmButton variant="secondary" label="Give the money back" title="Return this money?" confirm="Ask for the refund" reason onConfirm={decide('refund', 'Asked. Someone else must approve it')}>This asks for a refund of {money(got, p.receivedCurrency ?? p.currency)}. A different person must approve it.</ConfirmButton></>
        : <ConfirmButton variant="danger" label="Close without payment" title="Did no money arrive?" confirm="Close it" reason onConfirm={decide('close', 'Closed')}>Check the bank or payment company first. The customer can then try to pay again.</ConfirmButton>}
    </div></Can></Card>;
}

const usage = (u: Usage | null) => (!u || u.status === 'unavailable' ? 'The supplier can’t say right now' : u.status === 'not_active' ? 'None. Not started yet' : u.unlimited ? 'Started. Unlimited plan, so no figure' : u.totalMb !== null && u.remainingMb !== null ? `${Math.max(0, u.totalMb - u.remainingMb).toLocaleString()} MB of ${u.totalMb.toLocaleString()} MB` : 'The supplier gives no figure');
/** What the refund rules in the policy depend on, looked up instead of guessed. */
export function Facts({ orderId }: { orderId: string }) {
  const { data, error } = useApi<RefundFacts>(`/ops/orders/${orderId}/refund-facts`);
  if (error) return <p className="text-danger">The facts about this order could not be loaded.</p>;
  if (!data) return <p className="text-muted">Checking with the supplier</p>;
  return <Rows items={[['eSIM ready', data.readyAt ? `${day(data.readyAt)} (${data.daysSinceReady} days ago)` : 'Never delivered'], ['Customer opened it', data.openedAt ? dayTime(data.openedAt) : 'No'], ...data.esims.map((e, i) => [data.esims.length > 1 ? `Data used, eSIM ${i + 1}` : 'Data used', usage(e.usage)] as [string, string])]} />;
}
export function AskRefund({ o }: { o: Order }) {
  const toast = useToast(), [part, setPart] = useState<'all' | 'part'>('all'), [text, setText] = useState(''), amount = minor(text);
  return <ConfirmButton variant="secondary" label="Request refund" title="Request a refund?" confirm="Request" reason ready={part === 'all' || !!amount} onConfirm={async (reason) => { await api(`/ops/orders/${o.id}/refunds`, { reason, ...(part === 'part' && { amountMinor: amount }) }); toast('Sent for approval'); }}><p>A different person must approve it.</p><div className="mt-3 text-ink"><Facts orderId={o.id} /></div><div className="mt-4"><Segmented label="How much" value={part} onChange={setPart} options={[{ value: 'all', label: 'Everything left' }, { value: 'part', label: 'Part of it' }]} /></div>{part === 'part' && <Input className="mt-4" label={`Amount in ${o.currency}`} inputMode="decimal" value={text} error={text && !amount ? 'Enter an amount such as 500' : undefined} onChange={(e) => setText(e.target.value)} />}</ConfirmButton>;
}
/** Suppliers answer these requests by email, so a person records it. */
export function SupplierAnswer({ id }: { id: string }) {
  const toast = useToast(), [credit, setCredit] = useState(''), ok = /^\d{1,6}(\.\d{1,4})?$/.test(credit.trim());
  const record = async (approved: boolean, note: string) => { await api(`/ops/supplier-refunds/${id}/outcome`, { approved, note, ...(approved && { creditAmount: credit.trim() }) }); toast('Recorded'); };
  return <div className="flex flex-wrap gap-2"><ConfirmButton size="sm" label="They agreed" title="Record the credit?" confirm="Save" ready={ok} reason reasonLabel="How did they answer?" onConfirm={(note) => record(true, note)}><p>Enter what the supplier added to our credit.</p><Input className="mt-4" label="Amount in US dollars" inputMode="decimal" value={credit} error={credit && !ok ? 'Enter an amount such as 4.50' : undefined} onChange={(e) => setCredit(e.target.value)} /></ConfirmButton><ConfirmButton size="sm" variant="secondary" label="They said no" title="Record that they said no?" confirm="Save" reason reasonLabel="How did they answer?" onConfirm={(note) => record(false, note)}>This doesn’t change the customer’s refund.</ConfirmButton></div>;
}
