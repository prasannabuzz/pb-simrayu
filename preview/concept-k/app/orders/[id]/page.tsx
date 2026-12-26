'use client';
import { QRCodeSVG } from 'qrcode.react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { destinationBySlug, formatMoney } from '@simrayu/mock-data';
import { Page } from '@/components/chrome';
import { InstallSteps } from '@/components/install';
import { Button, ButtonLink, Card, Empty, Notice, Rows, cx, useToast } from '@/components/kit';
import { PlaceMark, activation } from '@/components/bits';
import { DataLeft } from '@/components/data-left';
import { Scene } from '@/components/scene';
import { planOf, useStore } from '@/lib/store';

/** The whole order as one line from payment to landing, with the current stop open. */
function Stop({ state, title, children }: { state: 'done' | 'now' | 'later' | 'bad'; title: string; children?: ReactNode }) {
  return <li aria-current={state === 'now' || state === 'bad' ? 'step' : undefined} className={cx('relative border-l-4 pb-10 pl-7 last:pb-0 before:absolute before:top-1 before:-left-3 before:size-5 before:rounded-[6px]', state === 'done' ? 'border-emerald before:bg-emerald' : state === 'now' ? 'border-blush before:bg-rose before:ring-4 before:ring-charcoal' : state === 'bad' ? 'border-blush before:bg-danger' : 'border-blush before:bg-blush')}><h2 className={cx('text-2xl leading-tight', state === 'later' && 'text-stone!')}>{title}{state === 'done' && <span className="sr-only"> (done)</span>}</h2>{children && <div className="mt-3">{children}</div>}</li>;
}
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
  if (!ready) return <Page narrow><p className="text-stone">Loading your order</p></Page>;
  if (!o) return <Page narrow><Empty page title="We can’t find that order" action={<ButtonLink href="/track">Find my order</ButtonLink>}>Prototype orders are kept only in the browser that made them.</Empty></Page>;
  const p = planOf(o), d = destinationBySlug(p.destination)!;
  const done = o.fulfilment === 'fulfilled', paid = o.payment === 'paid', refund = o.payment === 'refund_pending';
  const total = p.dataGb === null ? null : p.dataGb + o.extraGb, left = total === null ? null : Math.max(0, total - o.usedGb);
  const demo = (label: string, patch: Parameters<typeof updateOrder>[1]) => <div className="mt-5 border-l-4 border-rose pl-4"><p className="mb-2 text-sm text-stone">Prototype control</p><Button size="sm" variant="secondary" onClick={() => updateOrder(o.id, patch)}>{label}</Button></div>;
  const bank = o.method === 'Bank transfer';
  const head = refund ? 'Your refund is on its way' : done ? (parent ? 'Data added' : 'Your eSIM is ready') : paid ? (o.fulfilment === 'failed' ? 'We can’t deliver this plan' : 'Getting your eSIM ready') : o.payment === 'processing' ? (bank ? 'We’re checking your transfer' : 'We’re confirming your payment') : o.payment === 'failed' ? 'The payment didn’t go through' : o.payment === 'cancelled' ? 'You cancelled the payment' : 'This order is waiting for payment';
  const say = 'text-lg text-stone';
  return (
    <Page>
      <div className="overflow-hidden rounded-[24px] bg-white shadow-soft md:grid md:grid-cols-[1.3fr_1fr]"><Scene place={d.code ?? d.slug} className="h-32 md:order-2 md:h-full" /><div className="p-6 sm:p-10"><h1 className="text-4xl leading-[1.05] sm:text-5xl">{head}</h1><p className="mt-4 flex items-center gap-3 text-xl text-stone"><PlaceMark d={d} size={32} />{p.name}, {p.days} days</p></div></div>
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1.7fr_1fr]">
        <Card>
        <ol className="ml-3">
          {paid || refund ? <Stop state="done" title={`Paid ${formatMoney(o.amount, o.currency)} with ${o.method}`} />
            : <Stop state={o.payment === 'failed' ? 'bad' : 'now'} title="Payment">{o.payment === 'processing'
              ? <><p className={say}>{bank ? 'A person compares it with our bank statement. We’ll email you when it’s done.' : `${o.method} hasn’t confirmed yet. Please don’t pay again. We’ll keep checking and email you.`}</p>{demo('Confirm the payment', { payment: 'paid', fulfilment: 'queued' })}</>
              : <><p className={say}>{o.payment === 'pending' ? 'Your plan is ready when you are.' : 'You have not been charged. Your order is saved, so you can try again.'}</p><div className="mt-5 flex flex-wrap gap-2"><ButtonLink href={`/pay/${o.id}`}>{o.payment === 'pending' ? 'Pay now' : 'Try again'}</ButtonLink><ButtonLink href={`/plans/${p.id}`} variant="secondary">Back to the plan</ButtonLink></div></>}</Stop>}
          {refund ? <Stop state="now" title="Refund started"><p className={say}>We’ll return {formatMoney(o.amount, o.currency)} to your {o.method} payment and email you when it’s sent.</p></Stop>
            : !paid ? <Stop state="later" title="We order your eSIM" />
            : done ? <Stop state="done" title={parent ? `${p.dataGb} GB added` : `Sent to ${o.email}`}>{parent && <><p className={say}>It’s now on your {d.name} eSIM. There is nothing to install.</p><ButtonLink href={`/orders/${parent.id}`} className="mt-5">View your eSIM</ButtonLink></>}</Stop>
            : o.fulfilment === 'failed' ? <Stop state="bad" title="The supplier has run out"><p className={say}>Your payment arrived, but this plan is gone. Choose a refund, or talk to us about another plan.</p><div className="mt-5 flex flex-wrap gap-2"><Button onClick={() => updateOrder(o.id, { payment: 'refund_pending', fulfilment: 'cancelled' })}>Refund {formatMoney(o.amount, o.currency)}</Button><ButtonLink href="/contact" variant="secondary">Ask about another plan</ButtonLink></div></Stop>
            : <Stop state="now" title="We order your eSIM"><p role="status" className={say}>{o.fulfilment === 'submitted' ? 'This is taking longer than usual. Your payment is safe. You can close this page and we’ll email you.' : 'Payment confirmed. This usually takes a moment.'}</p>{o.fulfilment === 'submitted' && demo('Let the supplier reply', { fulfilment: 'fulfilled', delivery: 'delivered' })}</Stop>}
          {!refund && !parent && o.fulfilment !== 'failed' && (done ? <Stop state="now" title="Install it on Wi-Fi">
            <div className="grid gap-6 sm:grid-cols-[auto_1fr]"><div className="w-fit rounded-card bg-blush p-5"><div className="bg-white p-3"><QRCodeSVG value="SIMRAYU PROTOTYPE. NOT A REAL ESIM." size={196} fgColor="#1e2126" title="Sample QR code, not a real eSIM" /></div></div>
              <div className="min-w-0"><p className="font-semibold text-warning">Sample code. It will not install.</p><p className="mt-2 text-lg">Reading this on another screen? Point your phone’s camera at the code.</p><Button className="mt-4" onClick={() => toast('On the live site, this opens your phone’s eSIM settings')}>Install on this phone</Button><details className="mt-3"><summary className="min-h-11 content-center font-semibold text-rhododendron">Enter it by hand</summary><Rows items={[['Server address', 'sample.simrayu.invalid'], ['Activation code', 'SAMPLE-CODE'], ['Confirmation code', 'Not needed']]} /></details></div></div>
            <div className="mt-6"><InstallSteps title="Step by step" /></div></Stop> : <Stop state="later" title="Install it on Wi-Fi" />)}
          {!refund && !parent && o.fulfilment !== 'failed' && <Stop state="later" title={`Land in ${d.name} and connect`}>{done && <p className={say}>Choose the eSIM for mobile data and switch on its roaming.</p>}</Stop>}
        </ol></Card>
        <aside className="space-y-6">
          {done && !parent && <Card as="section" className="sm:p-7!"><h2 className="text-2xl">{left === null ? 'Unlimited data' : `${left} GB left`}</h2>{left !== null && <><p className="mt-1 mb-4 text-stone">of {total} GB. Usage can take a while to update.</p><DataLeft left={left} total={total!} /></>}{p.topUp && <ButtonLink href={`/orders/${o.id}/top-up`} variant="secondary" className="mt-5">Add data</ButtonLink>}<Rows className="mt-5" items={[['Days start', activation(p)], ['Network', p.network]]} /></Card>}
          <Card as="section" className="sm:p-7!"><h2 className="text-2xl">Order {o.id}</h2><Rows className="mt-2" items={[['Placed', o.created], ['Paid with', o.method], ['Amount charged', paid || refund ? formatMoney(o.amount, o.currency) : 'Nothing yet'], ...(o.shown.startsWith('USD') ? [['Shown as', o.shown] as [string, string]] : [])]} /></Card>
          <Card as="section" className="sm:p-7!"><h2 className="text-2xl">Need a hand?</h2><p className="mt-2 text-stone">Tell us your order number and we’ll look it up.</p><div className="mt-4 flex flex-wrap gap-2"><ButtonLink href={`/contact?order=${o.id}`} variant="secondary" size="sm">Contact us</ButtonLink>{done && o.usedGb === 0 && !o.refundRequested && !parent && <Button size="sm" variant="quiet" onClick={() => { updateOrder(o.id, { refundRequested: true }); toast('Refund request sent'); }}>Request a refund</Button>}</div>{o.refundRequested && <Notice tone="warn" className="mt-4" title="Refund requested">Please don’t install or use the eSIM while we check.</Notice>}{done && o.usedGb > 0 && <p className="mt-3 text-sm text-stone">This plan has been used, so it can’t be refunded. <Link href="/policies/refunds" className="underline">Refund policy</Link></p>}</Card>
        </aside>
      </div>
    </Page>
  );
}
