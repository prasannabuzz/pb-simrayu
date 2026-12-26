'use client';
import { QRCodeSVG } from 'qrcode.react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect } from 'react';
import { BarSteps, Button, ButtonLink, Card, Empty, Notice, Rows, useToast } from '@simrayu/ui';
import { destinationBySlug, formatMoney } from '@simrayu/mock-data';
import { Page } from '@/components/chrome';
import { DestinationIcon, activation } from '@/components/shop';
import { InstallSteps } from '@/components/install';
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
  const done = o.fulfilment === 'fulfilled';
  const total = p.dataGb === null ? null : p.dataGb + o.extraGb;
  const left = total === null ? null : Math.max(0, total - o.usedGb);
  const demo = (label: string, patch: Parameters<typeof updateOrder>[1]) => <div className="mt-5 rounded-[12px] border border-dashed border-forest/40 p-4"><p className="mb-2 text-sm text-muted">Prototype control</p><Button size="sm" variant="secondary" onClick={() => updateOrder(o.id, patch)}>{label}</Button></div>;
  let head = '', body: React.ReactNode = null;
  if (o.payment === 'processing') { head = o.method === 'Bank transfer' ? 'We’re checking your transfer' : 'We’re confirming your payment'; body = <><p className="text-lg text-muted">{o.method === 'Bank transfer' ? 'A person compares it with our bank statement. We’ll email you when it’s done.' : `${o.method} hasn’t confirmed yet. Please don’t pay again. We’ll keep checking and email you.`}</p>{demo('Confirm the payment', { payment: 'paid', fulfilment: 'queued' })}</>; }
  else if (o.payment === 'failed' || o.payment === 'cancelled' || o.payment === 'pending') { head = o.payment === 'failed' ? 'The payment didn’t go through' : o.payment === 'cancelled' ? 'You cancelled the payment' : 'This order is waiting for payment'; body = <><p className="text-lg text-muted">{o.payment === 'pending' ? 'Your plan is ready when you are.' : 'You have not been charged. Your order is saved, so you can try again.'}</p><div className="mt-6 flex flex-wrap gap-2"><ButtonLink href={`/pay/${o.id}`}>{o.payment === 'pending' ? 'Pay now' : 'Try again'}</ButtonLink><ButtonLink href={`/plans/${p.id}`} variant="secondary">Back to the plan</ButtonLink></div></>; }
  else if (o.payment === 'refund_pending') { head = 'Your refund is on its way'; body = <p className="text-lg text-muted">We’ll return {formatMoney(o.amount, o.currency)} to your {o.method} payment and email you when it’s sent.</p>; }
  else if (o.fulfilment === 'failed') { head = 'We can’t deliver this plan'; body = <><p className="text-lg text-muted">Your payment arrived, but the supplier has run out. Choose a refund, or talk to us about another plan.</p><div className="mt-6 flex flex-wrap gap-2"><Button onClick={() => updateOrder(o.id, { payment: 'refund_pending', fulfilment: 'cancelled' })}>Refund {formatMoney(o.amount, o.currency)}</Button><ButtonLink href="/contact" variant="secondary">Ask about another plan</ButtonLink></div></>; }
  else if (!done) { head = 'Getting your eSIM ready'; body = <><p className="text-lg text-muted" role="status">{o.fulfilment === 'submitted' ? 'This is taking longer than usual. Your payment is safe. You can close this page and we’ll email you.' : 'Payment confirmed. This usually takes a moment.'}</p>{o.fulfilment === 'submitted' && demo('Let the supplier reply', { fulfilment: 'fulfilled', delivery: 'delivered' })}</>; }
  return (
    <Page>
      <div className="mb-8"><BarSteps steps={['Choose', 'Details', 'Pay', 'Connect']} current={['paid', 'refund_pending'].includes(o.payment) ? 3 : 2} /></div>
      {!done && <div className="max-w-2xl"><h1 className="text-4xl leading-tight font-extrabold sm:text-5xl">{head}</h1><div className="mt-4">{body}</div></div>}
      {done && parent && <div className="max-w-2xl"><h1 className="text-4xl font-extrabold sm:text-5xl">Data added</h1><p className="mt-4 text-lg text-muted">{p.dataGb} GB is now on your {d.name} eSIM. There is nothing to install.</p><ButtonLink href={`/orders/${parent.id}`} className="mt-6">View your eSIM</ButtonLink></div>}
      {done && !parent && (
        <><h1 className="text-4xl leading-tight font-extrabold sm:text-5xl">Your eSIM is ready</h1><p className="mt-3 text-lg text-muted">Scan the code to connect. We’ve also sent it to {o.email}.</p>
          <div className="mt-8 grid gap-6 lg:grid-cols-[360px_1fr]">
            <div className="space-y-5">
              <Card className="p-6 text-center"><div className="mx-auto w-fit rounded-[12px] border border-mint p-4"><QRCodeSVG value="SIMRAYU PROTOTYPE. NOT A REAL ESIM." size={208} fgColor="#003522" title="Sample QR code, not a real eSIM" /></div><p className="mt-4 text-sm font-semibold text-warning">Sample code. It will not install.</p><p className="mt-2 text-sm text-muted">On this phone already? Use the install link instead.</p><Button variant="secondary" className="mt-3 w-full" onClick={() => toast('On the live site, this opens your phone’s eSIM settings')}>Install on this phone</Button></Card>
              <Card className="p-5"><h2 className="text-lg">Enter it by hand</h2><Rows items={[['Server address', 'sample.simrayu.invalid'], ['Activation code', 'SAMPLE-CODE'], ['Confirmation code', 'Not needed']]} /></Card>
            </div>
            <div className="space-y-5">
              <Card className="p-6"><div className="flex flex-wrap items-center justify-between gap-4"><h2 className="flex items-center gap-3 text-2xl"><DestinationIcon d={d} size={40} />{p.name}</h2>{p.topUp && <ButtonLink href={`/orders/${o.id}/top-up`} variant="secondary">Add data</ButtonLink>}</div>
                {left === null ? <p className="mt-5 font-display text-3xl font-bold text-pine">Unlimited data</p> : <div className="mt-5"><p><span className="font-display text-3xl font-bold text-pine">{left} GB left</span> <span className="text-muted">of {total} GB</span></p><div role="meter" aria-label="Data left" aria-valuemin={0} aria-valuemax={total!} aria-valuenow={left} className="mt-3 h-4 overflow-hidden rounded-[4px] bg-mint"><div className="h-full bg-emerald" style={{ width: `${(left / total!) * 100}%` }} /></div><p className="mt-2 text-sm text-muted">Usage can take a while to update.</p></div>}
                <Rows className="mt-4" items={[['Lasts', `${p.days} days`], ['Days start', activation(p)], ['Network', p.network]]} /></Card>
              <InstallSteps />
            </div>
          </div></>
      )}
      <div className="mt-10 grid gap-6 md:grid-cols-2"><Card className="p-5"><h2 className="text-lg">Order {o.id}</h2><Rows items={[['Placed', o.created], ['Paid with', o.method], ['Amount charged', formatMoney(o.amount, o.currency)], ...(o.shown.startsWith('USD') ? [['Shown as', o.shown] as [string, string]] : [])]} /></Card>
        <Card className="p-5"><h2 className="text-lg">Need a hand?</h2><p className="mt-2 text-muted">Tell us your order number and we’ll look it up.</p><div className="mt-4 flex flex-wrap gap-2"><ButtonLink href={`/contact?order=${o.id}`} variant="secondary" size="sm">Contact us</ButtonLink>{done && o.usedGb === 0 && !o.refundRequested && !parent && <Button size="sm" variant="quiet" onClick={() => { updateOrder(o.id, { refundRequested: true }); toast('Refund request sent'); }}>Request a refund</Button>}</div>{o.refundRequested && <Notice tone="warn" className="mt-4" title="Refund requested">Please don’t install or use the eSIM while we check.</Notice>}{done && o.usedGb > 0 && <p className="mt-3 text-sm text-muted">This plan has been used, so it can’t be refunded. <Link href="/policies/refunds" className="underline">Refund policy</Link></p>}</Card></div>
    </Page>
  );
}
