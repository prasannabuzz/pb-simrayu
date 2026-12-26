'use client';
import { QRCodeSVG } from 'qrcode.react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect } from 'react';
import { destinationBySlug, formatMoney } from '@simrayu/mock-data';
import { Page } from '@/components/chrome';
import { InstallSteps } from '@/components/install';
import { Button, ButtonLink, Empty, Notice, Rows, textLink, useToast } from '@/components/kit';
import { DataLine } from '@/components/data-line';
import { MapPage } from '@/components/map';
import { PlaceIcon, activation } from '@/components/trip';
import { planOf, useStore } from '@/lib/store';

export default function OrderPage() {
  const { id } = useParams<{ id: string }>();
  const { order, updateOrder, ready } = useStore();
  const toast = useToast();
  const o = order(id);
  const parent = o?.topUpFor ? order(o.topUpFor) : undefined;
  useEffect(() => {
    if (!o || o.payment !== 'paid' || o.fulfilment !== 'queued') return;
    const t = setTimeout(() => {
      updateOrder(o.id, { fulfilment: 'fulfilled', delivery: 'delivered' });
      if (parent) updateOrder(parent.id, { extraGb: parent.extraGb + (planOf(o).dataGb ?? 0) });
    }, 2200);
    return () => clearTimeout(t);
  }, [o?.id, o?.payment, o?.fulfilment]);
  if (!ready) return <Page narrow><p className="text-muted">Loading your order</p></Page>;
  if (!o) return <Page narrow><Empty page title="We can’t find that order" action={<ButtonLink href="/track">Find my order</ButtonLink>}>Prototype orders are kept only in the browser that made them.</Empty></Page>;
  const p = planOf(o), d = destinationBySlug(p.destination)!;
  const done = o.fulfilment === 'fulfilled', paid = o.payment === 'paid', refund = o.payment === 'refund_pending', soldOut = o.fulfilment === 'failed' && !refund, bank = o.method === 'Bank transfer';
  const total = p.dataGb === null ? null : p.dataGb + o.extraGb, left = total === null ? null : Math.max(0, total - o.usedGb);
  const paidText = formatMoney(o.amount, o.currency);
  const demo = (label: string, patch: Parameters<typeof updateOrder>[1]) => <div className="mt-5 rounded-card border-2 border-dashed border-forest/40 p-4"><p className="mb-2 text-sm text-muted">Prototype control</p><Button size="sm" variant="secondary" onClick={() => updateOrder(o.id, patch)}>{label}</Button></div>;
  const [head, say] = refund ? ['Your refund is on its way', `We’ll return ${paidText} to your ${o.method} payment and email you when it’s sent.`]
    : done ? (parent ? ['Data added', `${p.dataGb} GB is now on your ${d.name} eSIM. There is nothing to install.`] : ['Your eSIM is ready', `Install it on Wi-Fi before you leave. We also sent it to ${o.email}.`])
    : soldOut ? ['We can’t deliver this plan', 'Your payment arrived, but the supplier has run out. Choose a refund, or talk to us about another plan.']
    : paid ? ['Getting your eSIM ready', o.fulfilment === 'submitted' ? 'This is taking longer than usual. Your payment is safe. You can close this page and we’ll email you.' : 'Payment confirmed. This usually takes a moment.']
    : o.payment === 'processing' ? (bank ? ['We’re checking your transfer', 'A person compares it with our bank statement. We’ll email you when it’s done.'] : ['We’re confirming your payment', `${o.method} hasn’t confirmed yet. Please don’t pay again. We’ll keep checking and email you.`])
    : o.payment === 'failed' ? ['The payment didn’t go through', 'You have not been charged. Your order is saved, so you can try again.'] : o.payment === 'cancelled' ? ['You cancelled the payment', 'You have not been charged. Your order is saved, so you can try again.'] : ['This order is waiting for payment', 'Your plan is ready when you are.'];
  // The line on the map fills as the order moves along, and arrives when the eSIM is ready.
  const progress = done ? 1 : refund || soldOut ? 0 : paid ? 0.7 : o.payment === 'processing' ? 0.35 : 0;
  return (
    <MapPage small {...(d.code ? { route: [d.slug], progress } : { places: d.covers })}>
      <div role="status"><h1 className="text-4xl leading-[1.05] sm:text-5xl">{head}</h1><p className="mt-3 text-lg text-muted">{say}</p></div>
      <p className="mt-5 flex items-center gap-3 border-y-2 border-pine py-3 font-display text-xl font-bold text-pine"><PlaceIcon d={d} size={32} /><span>{p.name}, {p.days} days</span></p>
      {!paid && !refund && (o.payment === 'processing' ? demo('Confirm the payment', { payment: 'paid', fulfilment: 'queued' }) : <div className="mt-6 flex flex-wrap gap-2"><ButtonLink href={`/pay/${o.id}`}>{o.payment === 'pending' ? 'Pay now' : 'Try again'}</ButtonLink><ButtonLink href={`/plans/${p.id}`} variant="secondary">Back to the plan</ButtonLink></div>)}
      {paid && o.fulfilment === 'submitted' && demo('Let the supplier reply', { fulfilment: 'fulfilled', delivery: 'delivered' })}
      {soldOut && <div className="mt-6 flex flex-wrap gap-2"><Button onClick={() => updateOrder(o.id, { payment: 'refund_pending', fulfilment: 'cancelled' })}>Refund {paidText}</Button><ButtonLink href="/contact" variant="secondary">Ask about another plan</ButtonLink></div>}
      {done && parent && <ButtonLink href={`/orders/${parent.id}`} className="mt-6">View your eSIM</ButtonLink>}
      {done && !parent && !refund && <>
        <section className="mt-6 rounded-card bg-mint p-5 text-center"><h2 className="sr-only">Your code</h2><div className="mx-auto w-fit rounded-[12px] bg-white p-4"><QRCodeSVG value="SIMRAYU PROTOTYPE. NOT A REAL ESIM." size={208} fgColor="#003522" title="Sample QR code, not a real eSIM" /></div><p className="mt-3 font-semibold text-pine">Sample code. It will not install.</p>
          <Button size="lg" className="mt-4 w-full" onClick={() => toast('On the live site, this opens your phone’s eSIM settings')}>Install on this phone</Button><p className="mt-3 text-[15px] text-pine">Reading this on another screen? Point your phone’s camera at the code.</p></section>
        <details className="border-b border-pine/20"><summary className="min-h-13 content-center font-semibold text-forest">Enter it by hand</summary><Rows className="pb-3" items={[['Server address', 'sample.simrayu.invalid'], ['Activation code', 'SAMPLE-CODE'], ['Confirmation code', 'Not needed']]} /></details>
        <section className="mt-9"><h2 className="text-2xl">{left === null ? 'Unlimited data' : `${left} GB left`}</h2>{left !== null && <DataLine left={left} total={total!} />}<p className="mt-2 text-[15px] text-muted">{left !== null && 'Usage can take a while to update. '}Days start: {activation(p).toLowerCase()}.</p>{p.topUp && <ButtonLink href={`/orders/${o.id}/top-up`} variant="secondary" className="mt-4">Add data</ButtonLink>}</section>
        <div className="mt-10"><InstallSteps title="Install it" /></div>
      </>}
      <section className="mt-10"><h2 className="text-2xl">Order {o.id}</h2><Rows className="mt-2" items={[['Placed', o.created], ['Paid with', o.method], ['Amount charged', paid || refund ? paidText : 'Nothing yet'], ...(o.shown.startsWith('USD') ? [['Shown as', o.shown] as [string, string]] : [])]} />
        <div className="mt-4 flex flex-wrap items-center gap-2"><ButtonLink href={`/contact?order=${o.id}`} variant="secondary" size="sm">Get help with this order</ButtonLink>{done && o.usedGb === 0 && !o.refundRequested && !parent && <Button size="sm" variant="quiet" onClick={() => { updateOrder(o.id, { refundRequested: true }); toast('Refund request sent'); }}>Request a refund</Button>}</div>
        {o.refundRequested && <Notice tone="warn" className="mt-4" title="Refund requested">Please don’t install or use the eSIM while we check.</Notice>}{done && o.usedGb > 0 && <p className="mt-4 text-sm text-muted">This plan has been used, so it can’t be refunded. <Link href="/policies/refunds" className={textLink}>Refund policy</Link></p>}</section>
    </MapPage>
  );
}
