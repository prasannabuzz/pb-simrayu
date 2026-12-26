'use client';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { BarSteps, Button, ButtonLink, Card, Empty, Input, Notice, Rows } from '@simrayu/ui';
import { formatMoney } from '@simrayu/mock-data';
import { Page, Title } from '@/components/chrome';
import { useStore, type WebOrder } from '@/lib/store';

export default function Pay() {
  const { id } = useParams<{ id: string }>();
  const { order, updateOrder, ready } = useStore();
  const router = useRouter();
  const [ref, setRef] = useState('');
  const [err, setErr] = useState('');
  const o = order(id);
  if (!ready) return <Page narrow><p className="text-muted">Loading your order</p></Page>;
  if (!o) return <Page narrow><Empty page title="We can’t find that order" action={<ButtonLink href="/track">Find my order</ButtonLink>} /></Page>;
  if (!['pending', 'failed', 'cancelled'].includes(o.payment)) return <Page narrow><Empty page title="This order already has a payment" action={<ButtonLink href={`/orders/${id}`}>View order</ButtonLink>}>You won’t be charged twice.</Empty></Page>;
  const go = (patch: Partial<WebOrder>) => { updateOrder(id, patch); router.replace(`/orders/${id}`); };
  return (
    <Page narrow>
      <div className="mb-8"><BarSteps steps={['Choose', 'Details', 'Pay', 'Connect']} current={2} /></div>
      {o.method === 'Bank transfer' ? (
        <><Title sub="Send the exact amount and use the order number as the reference.">Pay by bank transfer</Title>
          <Card className="px-5 py-2"><Rows items={[['Amount', formatMoney(o.amount, 'NPR')], ['Reference', o.id], ['Bank', 'To be confirmed'], ['Account', 'Real details appear here at launch']]} /></Card>
          <Notice tone="warn" className="mt-4" title="Prototype: do not send money">These are not real bank details.</Notice>
          <form className="mt-6 space-y-4" noValidate onSubmit={(e) => { e.preventDefault(); if (ref.trim().length < 4) { setErr('Enter the transaction number from your bank'); return; } go({ payment: 'processing', reference: ref.trim() }); }}><h2 className="text-2xl">After you’ve paid</h2><Input label="Bank transaction number" value={ref} error={err} onChange={(e) => setRef(e.target.value)} /><Input label="Photo or screenshot of the receipt (optional)" type="file" accept="image/*,application/pdf" hint="The prototype does not upload or keep this file." className="[&_input]:py-2" /><Button type="submit" size="lg">I’ve sent the transfer</Button></form></>
      ) : (
        <><Title sub={`On the live site, ${o.method}’s own secure page opens here. Choose what should happen.`}>Test payment</Title>
          <Card className="p-6"><p className="text-muted">To pay</p><p className="tnum font-display text-4xl font-extrabold text-pine">{formatMoney(o.amount, 'NPR')}</p>
            <div className="mt-6 grid gap-2.5 sm:grid-cols-2"><Button size="lg" className="sm:col-span-2" onClick={() => go({ payment: 'paid', fulfilment: 'queued' })}>Payment succeeds</Button><Button variant="secondary" onClick={() => go({ payment: 'processing' })}>Confirmation is delayed</Button><Button variant="secondary" onClick={() => go({ payment: 'paid', fulfilment: 'submitted' })}>Paid, supplier is slow</Button><Button variant="secondary" onClick={() => go({ payment: 'paid', fulfilment: 'failed' })}>Paid, plan is sold out</Button><Button variant="secondary" onClick={() => go({ payment: 'failed' })}>Payment fails</Button><Button variant="quiet" className="sm:col-span-2" onClick={() => go({ payment: 'cancelled' })}>Cancel and go back</Button></div></Card>
          <Notice className="mt-4">This is a simulation. No wallet opens and no money moves.</Notice></>
      )}
    </Page>
  );
}
