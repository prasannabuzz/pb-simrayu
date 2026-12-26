'use client';
import { QRCodeSVG } from 'qrcode.react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useOrder } from '@simrayu/storefront/order';
import { dayMonth, tripDays } from '@simrayu/mock-data';
import { activation } from '@/components/bits';
import { TripSheet } from '@/components/calendar';
import { Page, Split } from '@/components/chrome';
import { DataLeft } from '@/components/data-left';
import { InstallSteps } from '@/components/install';
import { Button, ButtonLink, Empty, Notice, Rows, textLink, useToast } from '@/components/kit';
import { covers, installDay, useTrips } from '@/lib/trip';

export default function OrderPage() {
  const { id } = useParams<{ id: string }>(), { ready, view: v, update } = useOrder(id), toast = useToast(), { tripOf } = useTrips();
  if (!ready) return <Page narrow><p className="text-muted">Loading your order</p></Page>;
  if (!v) return <Page narrow><Empty page title="We can’t find that order" action={<ButtonLink href="/track">Find my order</ButtonLink>}>Prototype orders are kept only in the browser that made them.</Empty></Page>;
  const { o, p, d, parent } = v, trip = tripOf(parent?.id ?? o.id), live = v.done && !parent;
  const demo = (label: string, patch: Parameters<typeof update>[0]) => <div className="mt-6 border-2 border-dashed border-forest/50 p-4"><p className="mb-2 text-sm text-muted">Prototype control</p><Button size="sm" variant="secondary" onClick={() => update(patch)}>{label}</Button></div>;
  return (
    <Split title={v.head} sub={v.say} sideLast={live} side={<>
      <p className="border-b-2 border-pine pb-3"><strong className="block font-display text-2xl text-pine">{d.name}</strong>{p.name}, {p.days} days</p>
      {trip && <div className="mt-4"><TripSheet trip={trip} lasts={p.days} install={installDay(p, trip)} held={!v.done} /><p className="mt-3 text-pine">{v.done ? (o.usedGb || parent ? covers(p, tripDays(trip.from, trip.to)).say : `Install on ${dayMonth(installDay(p, trip), true)}, on Wi-Fi.`) : 'The days fill in when your eSIM is ready.'}</p></div>}
      {live && <section className="mt-7"><h2 className="text-2xl">{v.left === null ? 'Unlimited data' : `${v.left} GB left`}</h2>{v.left !== null && <DataLeft left={v.left} total={v.total!} />}<p className="mt-2 text-[15px] text-pine">{v.left !== null && 'Usage can take a while to update. '}Days start: {activation(p).toLowerCase()}.</p>{p.topUp && <ButtonLink href={`/orders/${o.id}/top-up`} variant="secondary" className="mt-4">Add data</ButtonLink>}</section>}</>}>
      {v.waiting && (o.payment === 'processing' ? demo('Confirm the payment', { payment: 'paid', fulfilment: 'queued' }) : <div className="flex flex-wrap gap-2"><ButtonLink href={`/pay/${o.id}`}>{o.payment === 'pending' ? 'Pay now' : 'Try again'}</ButtonLink><ButtonLink href={`/plans/${p.id}`} variant="secondary">Back to the plan</ButtonLink></div>)}
      {v.slow && demo('Let the supplier reply', { fulfilment: 'fulfilled', delivery: 'delivered' })}
      {v.soldOut && <div className="flex flex-wrap gap-2"><Button onClick={() => update({ payment: 'refund_pending', fulfilment: 'cancelled' })}>Refund {v.amount}</Button><ButtonLink href="/contact" variant="secondary">Ask about another plan</ButtonLink></div>}
      {v.done && parent && <ButtonLink href={`/orders/${parent.id}`}>View your eSIM</ButtonLink>}
      {live && <><section className="grid items-center gap-6 sm:grid-cols-[auto_1fr]"><h2 className="sr-only">Your code</h2><div className="mx-auto border-2 border-pine p-3"><QRCodeSVG value="SIMRAYU PROTOTYPE. NOT A REAL ESIM." size={208} fgColor="#003522" title="Sample QR code, not a real eSIM" /></div><div><p className="font-semibold text-pine">Sample code. It will not install.</p><Button size="lg" className="mt-4 w-full" onClick={() => toast('On the live site, this opens your phone’s eSIM settings')}>Install on this phone</Button><p className="mt-3 text-[15px] text-muted">Reading this on another screen? Point your phone’s camera at the code.</p></div></section>
        <details className="mt-6 border-y border-pine/25"><summary className="min-h-13 content-center font-semibold text-forest">Enter it by hand</summary><Rows className="pb-3" items={[['Server address', 'sample.simrayu.invalid'], ['Activation code', 'SAMPLE-CODE'], ['Confirmation code', 'Not needed']]} /></details>
        <div className="mt-9"><InstallSteps title="Install it" /></div></>}
      <section className="mt-10"><h2 className="text-2xl">Order {o.id}</h2><Rows className="mt-2" items={v.facts} /><div className="mt-4 flex flex-wrap items-center gap-2"><ButtonLink href={`/contact?order=${o.id}`} variant="secondary" size="sm">Get help with this order</ButtonLink>{v.canRefund && <Button size="sm" variant="quiet" onClick={() => { update({ refundRequested: true }); toast('Refund request sent'); }}>Request a refund</Button>}</div>
        {o.refundRequested && <Notice tone="warn" className="mt-4" title="Refund requested">Please don’t install or use the eSIM while we check.</Notice>}{v.done && o.usedGb > 0 && <p className="mt-4 text-sm text-muted">This plan has been used, so it can’t be refunded. <Link href="/policies/refunds" className={textLink}>Refund policy</Link></p>}</section>
    </Split>
  );
}
