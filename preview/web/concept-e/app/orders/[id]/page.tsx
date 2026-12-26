'use client';
import { QRCodeSVG } from 'qrcode.react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useOrder } from '@simrayu/storefront/order';
import { activation } from '@/components/bits';
import { Big, Chat, Me, Us, chip, go } from '@/components/chat';
import { DataLeft } from '@/components/data-left';
import { InstallSteps } from '@/components/install';
import { Button, Rows, textLink, useToast } from '@/components/kit';
import { OrderList, Shell } from '@/components/shell';

export default function OrderPage() {
  const { id } = useParams<{ id: string }>(), { ready, view: v, update } = useOrder(id), toast = useToast();
  if (!ready) return <Shell side={null}><Chat step="load" reply={null}><Us><p>Loading your order</p></Us></Chat></Shell>;
  if (!v) return <Shell side={<OrderList />}><Chat step="none" reply={<Link href="/track" className={go}>Find my order</Link>}><Us><Big>We can’t find that order</Big><p className="mt-2">Prototype orders are kept only in the browser that made them.</p></Us></Chat></Shell>;
  const { o, p, d, parent } = v, help = <Link href={`/contact?order=${o.id}`} className={chip}>Get help with this order</Link>;
  const test = (label: string, patch: Parameters<typeof update>[0]) => <span className="rounded-[20px] border-2 border-dashed border-mint/60 p-2 text-sm text-mint"><span className="mb-1 block px-2">Prototype control</span><button type="button" className={chip} onClick={() => update(patch)}>{label}</button></span>;
  const reply = <div className="flex flex-wrap items-end gap-2">
    {v.waiting && (o.payment === 'processing' ? test('Confirm the payment', { payment: 'paid', fulfilment: 'queued' }) : <><Link href={`/pay/${o.id}`} className={go}>{o.payment === 'pending' ? 'Pay now' : 'Try again'}</Link><Link href={`/plans/${p.id}`} className={chip}>Back to the plan</Link></>)}
    {v.slow && test('Let the supplier reply', { fulfilment: 'fulfilled', delivery: 'delivered' })}
    {v.soldOut && <><button type="button" className={go} onClick={() => update({ payment: 'refund_pending', fulfilment: 'cancelled' })}>Refund {v.amount}</button><Link href="/contact" className={chip}>Ask about another plan</Link></>}
    {v.done && parent && <Link href={`/orders/${parent.id}`} className={go}>View your eSIM</Link>}
    {v.done && !parent && p.topUp && <Link href={`/orders/${o.id}/top-up`} className={go}>Add data</Link>}
    {help}{v.canRefund && <button type="button" className={chip} onClick={() => { update({ refundRequested: true }); toast('Refund request sent'); }}>Request a refund</button>}</div>;
  return (
    <Shell side={<OrderList active={o.id} />}>
      <Chat step={v.head + o.refundRequested} reply={reply}>
        <Us><p className="font-semibold text-pine">Order {o.id}</p><Rows items={v.facts} /></Us>
        <Me>{v.paid || v.refund ? `I paid ${v.amount} for ${p.name}, ${p.days} days` : `${p.name}, ${p.days} days`}</Me>
        <Us><Big>{v.head}</Big><p className="mt-2">{v.say}</p></Us>
        {v.done && !parent && <>
          <Us wide><h2 className="sr-only">Your code</h2><div className="grid items-center gap-5 sm:grid-cols-[auto_1fr]"><div className="mx-auto rounded-[12px] border-2 border-mint p-3"><QRCodeSVG value="SIMRAYU PROTOTYPE. NOT A REAL ESIM." size={188} fgColor="#003522" title="Sample QR code, not a real eSIM" /></div><div><p className="font-semibold text-pine">Sample code. It will not install.</p><Button className="mt-3 w-full" onClick={() => toast('On the live site, this opens your phone’s eSIM settings')}>Install on this phone</Button><p className="mt-3 text-[15px] text-muted">Reading this on another screen? Point your phone’s camera at the code.</p></div></div>
            <details className="mt-3 border-t border-mint"><summary className="min-h-12 content-center font-semibold text-forest">Enter it by hand</summary><Rows items={[['Server address', 'sample.simrayu.invalid'], ['Activation code', 'SAMPLE-CODE'], ['Confirmation code', 'Not needed']]} /></details></Us>
          <Us wide><InstallSteps title="How to install it" /></Us>
          <Us wide><h2 className="text-2xl">{v.left === null ? 'Unlimited data' : `${v.left} GB left`}</h2>{v.left !== null && <DataLeft left={v.left} total={v.total!} />}<p className="mt-2 text-[15px] text-muted">{v.left !== null && 'Usage can take a while to update. '}Days start: {activation(p).toLowerCase()}.</p></Us></>}
        {o.refundRequested && <Us><p className="font-semibold">Refund requested</p><p>Please don’t install or use the eSIM while we check.</p></Us>}
        {v.done && o.usedGb > 0 && <Us><p>This plan has been used, so it can’t be refunded. <Link href="/policies/refunds" className={textLink}>Refund policy</Link></p></Us>}
      </Chat>
    </Shell>
  );
}
