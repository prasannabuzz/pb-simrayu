'use client';
import { QRCodeSVG } from 'qrcode.react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useOrder } from '@simrayu/storefront/order';
import { PlaceMark, activation } from '@/components/bits';
import { Page } from '@/components/chrome';
import { DataLeft } from '@/components/data-left';
import { InstallSteps } from '@/components/install';
import { Button, ButtonLink, Card, Empty, Notice, Rows, textLink, useToast } from '@/components/kit';
import { Scene } from '@/components/scene';

export default function OrderPage() {
  const { id } = useParams<{ id: string }>(), { ready, view: v, update } = useOrder(id), toast = useToast();
  if (!ready) return <Page narrow><p className="text-muted">Loading your order</p></Page>;
  if (!v) return <Page narrow><Empty page title="We can’t find that order" action={<ButtonLink href="/track">Find my order</ButtonLink>}>Prototype orders are kept only in the browser that made them.</Empty></Page>;
  const { o, p, d, parent } = v, live = v.done && !parent;
  const demo = (label: string, patch: Parameters<typeof update>[0]) => <div className="mt-6 rounded-[14px] border-2 border-dashed border-forest/50 p-4"><p className="mb-2 text-sm text-muted">Prototype control</p><Button size="sm" variant="secondary" onClick={() => update(patch)}>{label}</Button></div>;
  return (
    <Page narrow className="grid gap-6">
      <div className="overflow-hidden rounded-[24px] bg-white shadow-soft"><Scene place={d.code ?? d.slug} className="h-32 sm:h-52" /><div className="relative -mt-6 rounded-t-[24px] bg-white p-5 sm:p-8"><div role="status"><h1 className="text-4xl sm:text-5xl">{v.head}</h1><p className="mt-3 text-lg">{v.say}</p></div>
        <div className="mt-5 flex items-center gap-3 border-t border-pine/20 pt-5"><PlaceMark d={d} /><p className="leading-tight"><strong className="block font-display text-xl text-pine">{p.name}</strong>{p.days} days</p></div>
        {v.waiting && (o.payment === 'processing' ? demo('Confirm the payment', { payment: 'paid', fulfilment: 'queued' }) : <div className="mt-6 flex flex-wrap gap-2"><ButtonLink href={`/pay/${o.id}`}>{o.payment === 'pending' ? 'Pay now' : 'Try again'}</ButtonLink><ButtonLink href={`/plans/${p.id}`} variant="secondary">Back to the plan</ButtonLink></div>)}
        {v.slow && demo('Let the supplier reply', { fulfilment: 'fulfilled', delivery: 'delivered' })}
        {v.soldOut && <div className="mt-6 flex flex-wrap gap-2"><Button onClick={() => update({ payment: 'refund_pending', fulfilment: 'cancelled' })}>Refund {v.amount}</Button><ButtonLink href="/contact" variant="secondary">Ask about another plan</ButtonLink></div>}
        {v.done && parent && <ButtonLink href={`/orders/${parent.id}`} className="mt-6">View your eSIM</ButtonLink>}
      </div></div>
      {live && <><Card as="section" className="grid items-center gap-6 sm:grid-cols-[auto_1fr]"><h2 className="sr-only">Your code</h2><div className="mx-auto rounded-[18px] bg-white p-4 shadow-[0_0_0_2px_var(--color-pine)]"><QRCodeSVG value="SIMRAYU PROTOTYPE. NOT A REAL ESIM." size={196} fgColor="#003522" title="Sample QR code, not a real eSIM" /></div><div><p className="font-semibold text-pine">Sample code. It will not install.</p><Button size="lg" className="mt-4 w-full" onClick={() => toast('On the live site, this opens your phone’s eSIM settings')}>Install on this phone</Button><p className="mt-3 text-[15px] text-muted">Reading this on another screen? Point your phone’s camera at the code.</p><details className="mt-2"><summary className="min-h-11 content-center font-semibold text-forest">Enter it by hand</summary><Rows items={[['Server address', 'sample.simrayu.invalid'], ['Activation code', 'SAMPLE-CODE'], ['Confirmation code', 'Not needed']]} /></details></div></Card>
        <Card as="section"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl">{v.left === null ? 'Unlimited data' : `${v.left} GB left`}</h2>{p.topUp && <ButtonLink href={`/orders/${o.id}/top-up`} variant="secondary" size="sm">Add data</ButtonLink>}</div>{v.left !== null && <DataLeft left={v.left} total={v.total!} />}<p className="mt-2 text-[15px] text-muted">{v.left !== null && 'Usage can take a while to update. '}Days start: {activation(p).toLowerCase()}.</p></Card>
        <Card as="section"><InstallSteps title="Install it" /></Card></>}
      <Card as="section"><h2 className="text-2xl">Order {o.id}</h2><Rows className="mt-2" items={v.facts} /><div className="mt-4 flex flex-wrap items-center gap-2"><ButtonLink href={`/contact?order=${o.id}`} variant="secondary" size="sm">Get help with this order</ButtonLink>{v.canRefund && <Button size="sm" variant="quiet" onClick={() => { update({ refundRequested: true }); toast('Refund request sent'); }}>Request a refund</Button>}</div>
        {o.refundRequested && <Notice tone="warn" className="mt-4" title="Refund requested">Please don’t install or use the eSIM while we check.</Notice>}{v.done && o.usedGb > 0 && <p className="mt-4 text-sm text-muted">This plan has been used, so it can’t be refunded. <Link href="/policies/refunds" className={textLink}>Refund policy</Link></p>}</Card>
    </Page>
  );
}
