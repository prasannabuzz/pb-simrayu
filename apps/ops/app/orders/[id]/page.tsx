'use client';
import Link from 'next/link';
import { Building2, CreditCard, Smartphone } from 'lucide-react';
import { useParams } from 'next/navigation';
import { Badge, Button, ButtonLink, Card, ConfirmButton, Empty, Notice, PageHead, Rows, cx, useToast } from '@simrayu/kit/portal';
import { deliveryTone, formatMoney, fulfilmentTone, paymentTone, words } from '@simrayu/mock-data';
import { Label, npr } from '@/components/order-table';
import { useOps } from '@/lib/store';

export default function OrderDetail() {
  const { id } = useParams<{ id: string }>();
  const { orders, act, audit } = useOps();
  const toast = useToast();
  const o = orders.find((x) => x.id === id);
  if (!o) return <Empty page title="No order with that number" action={<ButtonLink href="/orders">All orders</ButtonLink>} />;
  const supplied = o.fulfilment === 'fulfilled';
  const events = [['Order placed', `${o.date}, ${o.time}`], ...(o.payment !== 'pending' ? [[`Payment: ${words(o.payment).toLowerCase()}`, o.gateway]] : []), ...(o.fulfilment !== 'not_started' ? [[`Supplier: ${words(o.fulfilment).toLowerCase()}`, o.supplierRef ?? 'No reference yet']] : []), ...(o.delivery !== 'not_ready' ? [[`Customer: ${words(o.delivery).toLowerCase()}`, o.customer.email]] : [])];
  return (
    <><nav aria-label="Breadcrumb" className="mb-2 text-[15px] text-pine"><Link href="/orders" className="underline-offset-4 hover:underline">Orders</Link> <span aria-hidden>›</span> <strong>{o.id}</strong></nav>
      <PageHead title={`Order ${o.id}`} actions={<Label o={o} />}>{o.date}, {o.time}</PageHead>
      {o.note && <Notice tone="warn" className="mb-5" title="Check this">{o.note}</Notice>}
      <Card className="mb-5 p-5 sm:p-7"><ol aria-label="Progress" className="grid gap-5 sm:grid-cols-3 sm:gap-0">{([['Payment', o.payment, paymentTone[o.payment], CreditCard], ['Supplier', o.fulfilment, fulfilmentTone[o.fulfilment], Building2], ['Customer', o.delivery, deliveryTone[o.delivery], Smartphone]] as const).map(([l, s, t, Icon], i) => <li key={l} className="relative flex items-center gap-4 sm:flex-col sm:items-start sm:gap-3">{i < 2 && <span aria-hidden className={cx('absolute max-sm:top-12 max-sm:left-[23px] max-sm:h-5 max-sm:w-0.5 sm:top-[23px] sm:right-0 sm:left-12 sm:h-0.5', t === 'good' ? 'bg-forest' : 'bg-mint')} />}<span aria-hidden className={cx('relative grid size-12 shrink-0 place-items-center rounded-full', t === 'good' ? 'bg-forest text-white' : 'bg-mint text-pine')}><Icon size={22} /></span><span className="flex flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-1.5 sm:flex-none"><strong className="font-display text-lg text-pine">{l}</strong><Badge tone={t}>{words(s)}</Badge></span></li>)}</ol></Card>
      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-5">
          <Card className="p-5 sm:p-7"><h2 className="text-2xl">Actions</h2><div className="mt-3 flex flex-wrap gap-2">
            {o.fulfilment === 'unknown' && <ConfirmButton label="Search at supplier" title="Search by our reference?" confirm="Search" onConfirm={() => { act(o.id, { fulfilment: 'fulfilled', delivery: 'available', supplierRef: 'MOCK-FOUND', iccid: 'MOCK-ICCID-FOUND', note: undefined }, 'Found order at supplier', 'Matched by reference'); toast('Order found. The eSIM is ready to send'); }}>This looks for the order without buying a second eSIM.</ConfirmButton>}
            {o.fulfilment === 'failed' && o.payment === 'paid' && <ConfirmButton label="Try supplier again" title="Order this eSIM again?" confirm="Try again" onConfirm={() => { act(o.id, { fulfilment: 'queued', note: undefined }, 'Retried fulfilment'); toast('Back in the queue'); }}>The supplier confirmed that the first attempt failed, so this won’t create a duplicate.</ConfirmButton>}
            {supplied && <ConfirmButton variant="secondary" label="Send eSIM email" title="Send the eSIM again?" confirm="Send" onConfirm={() => { act(o.id, { delivery: 'delivered', note: undefined }, 'Resent eSIM email', o.customer.email); toast('Marked as sent. No email leaves the prototype'); }}>It goes to {o.customer.email}.</ConfirmButton>}
            {['paid', 'partially_refunded'].includes(o.payment) && !o.refundRequested && <ConfirmButton variant="secondary" label="Request refund" title="Request a refund?" confirm="Request" reason onConfirm={(r) => { act(o.id, { refundRequested: true, note: r }, 'Requested refund', r); toast('Sent for approval'); }}>{supplied ? 'The eSIM has been issued. Someone must confirm that no data was used.' : 'A manager must approve it.'}</ConfirmButton>}
            {o.refundRequested && <ButtonLink href="/refunds">Review refund</ButtonLink>}
            {['pending', 'failed'].includes(o.payment) && <ConfirmButton variant="danger" label="Cancel order" title="Cancel this order?" confirm="Cancel order" reason onConfirm={(r) => { act(o.id, { payment: 'cancelled', note: undefined }, 'Cancelled order', r); toast('Order cancelled'); }}>No money was taken.</ConfirmButton>}
            {o.payment === 'review' && <ConfirmButton label="Refund the payment" title="Return the unmatched payment?" confirm="Start refund" reason onConfirm={(r) => { act(o.id, { payment: 'refund_pending', note: undefined }, 'Started refund', r); toast('Refund started'); }}>The amount paid did not match the order, so nothing was supplied.</ConfirmButton>}
            <Button variant="quiet" onClick={() => print()}>Print</Button></div></Card>
          <Card className="p-5 sm:p-7"><h2 className="text-2xl">Plan</h2><Rows items={[['Plan', o.plan.name], ['Quantity', o.quantity], ['Lasts', `${o.plan.days} days`], ['Supplier', o.plan.supplier], ['Supplier reference', o.supplierRef ?? 'None yet'], ['eSIM number (ICCID)', o.iccid ?? 'None yet']]} /></Card>
          <Card className="p-5 sm:p-7"><h2 className="text-2xl">Money</h2><Rows items={[['Customer pays', formatMoney(o.totalNpr, 'NPR')], ['Supplier cost', npr(o.costNpr)], ['Payment fee (sample 2%)', npr(o.feeNpr)], ['Expected profit before tax', npr(o.totalNpr - o.costNpr - o.feeNpr)], ['Rate used', `1 USD = NPR ${o.fxRate.toFixed(2)}`]]} /><p className="mt-2 text-sm text-muted">The rate and cost are saved with the order and don’t change later.</p></Card>
        </div>
        <div className="space-y-5"><Card className="p-5 sm:p-7"><h2 className="text-2xl">Customer</h2><Rows items={[['Name', o.customer.name], ['Email', o.customer.email], ['Phone', o.customer.phone]]} /></Card>
          <Card className="p-5 sm:p-7"><h2 className="text-2xl">History</h2><ol className="mt-3 space-y-4">{[...events, ...audit.filter((a) => a.item === o.id).map((a) => [a.what, `${a.at}, ${a.who}${a.detail ? `. ${a.detail}` : ''}`])].map(([a, b], i) => <li key={i} className="border-l-4 border-mint pl-4"><p className="text-[15px] font-semibold">{a}</p><p className="text-sm text-muted [overflow-wrap:anywhere]">{b}</p></li>)}</ol></Card></div>
      </div></>
  );
}
