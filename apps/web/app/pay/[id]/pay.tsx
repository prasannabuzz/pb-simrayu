'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Page, Title } from '@/components/chrome';
import { Button, ButtonLink, Card, Empty, Input, Notice, Rows } from '@/components/kit';
import { Methods, payLabel } from '@/components/methods';
import { api, ApiError, BANK, messageOf, type BankAccount, type Order, type Started } from '@/lib/api';
import { startPayment, useMethods } from '@/lib/checkout';
import { useOrder } from '@/lib/order';
import { formatMoney } from '@/lib/plans';
import { tokenFor } from '@/lib/store';

export function Pay({ id, back, problem }: { id: string; back: Record<string, string>; problem: boolean }) {
  const router = useRouter(), returning = !!back.method, told = useRef(false);
  useEffect(() => {
    if (!returning || told.current) return;
    told.current = true;
    const { method, ...query } = back;
    // This only makes the API ask the payment company. What the address says is never believed, and the order page shows the real answer.
    api('/payments/returned', { body: { method, query } }).catch(() => {}).finally(() => router.replace(`/orders/${id}`));
  }, [returning, back, id, router]);
  return returning ? <Page narrow><p role="status" className="text-lg text-muted">Checking your payment</p></Page> : <Choose id={id} problem={problem} />;
}
function Choose({ id, problem }: { id: string; problem: boolean }) {
  const { order: o, missing, error, reload } = useOrder(id);
  if (missing) return <Page narrow><Empty page title="We can’t open that order" action={<ButtonLink href="/track">Find my order</ButtonLink>} /></Page>;
  if (!o) return <Page narrow><p role="status" className="text-muted">{error || 'Loading your order'}</p></Page>;
  if (o.stage === 'expired') return <Page narrow><Empty page title="This order has closed" action={<ButtonLink href={`/orders/${o.number}`}>View order</ButtonLink>}>It wasn’t paid in time. You have not been charged.</Empty></Page>;
  if (!['pending', 'processing', 'failed', 'cancelled'].includes(o.payment) || o.payments.some((p) => p.status === 'submitted')) return <Page narrow><Empty page title="This order already has a payment" action={<ButtonLink href={`/orders/${o.number}`}>View order</ButtonLink>}>You won’t be charged twice.</Empty></Page>;
  return <Open o={o} problem={problem} reload={reload} />;
}
function Open({ o, problem, reload }: { o: Order; problem: boolean; reload: () => Promise<unknown> }) {
  const ways = useMethods(), [picked, setPicked] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState(problem ? 'We couldn’t open that payment. You have not been charged. Try again, or choose another way to pay.' : ''), [lapsed, setLapsed] = useState(false);
  const [other, setOther] = useState(false), chosen = ways.methods?.find((m) => m.code === picked) ?? ways.methods?.[0];
  useEffect(() => { const f = (e: PageTransitionEvent) => { if (e.persisted) { setBusy(false); void reload(); } }; addEventListener('pageshow', f); return () => removeEventListener('pageshow', f); }, [reload]);
  if (!other && o.payments[0]?.method === BANK && o.payments[0].status === 'open') return <Transfer o={o} onOther={() => setOther(true)} />;
  const go = async () => {
    setBusy(true); setErr('');
    try { if ((await startPayment(o.number, chosen!.code)) === 'bank') { await reload(); setOther(false); setBusy(false); } }
    catch (e) { setBusy(false); setErr(messageOf(e)); setLapsed(e instanceof ApiError && e.code === 'quote_expired'); }
  };
  return (
    <Page narrow><Title sub={`Order ${o.number}. ${o.package.title}, ${o.package.days} days.`}>How would you like to pay?</Title>
      <Card className="border-0!"><p className="text-muted">To pay</p><p className="tnum font-display text-4xl font-extrabold text-pine">{formatMoney(o.totalMinor, o.currency)}</p>
        {o.payment === 'processing' && <Notice tone="warn" className="mt-5" title="We’re still checking your last payment">Pay again only if you’re sure it didn’t go through. If both arrive, we return one.</Notice>}
        {lapsed ? <Notice tone="warn" className="mt-5" title="The price we held has run out">Nothing was charged. Choose the plan again to get today’s price. <div className="mt-3"><ButtonLink size="sm" href={o.topUpFor ? `/orders/${o.topUpFor.order}/top-up` : `/checkout/${o.package.slug}`}>Order again</ButtonLink></div></Notice>
          : <><div className="mt-6"><Methods from={ways} value={chosen?.code ?? ''} onChange={setPicked} /></div>
            <Button size="lg" className="mt-6" disabled={!chosen || busy} onClick={go}>{busy ? 'One moment' : payLabel(chosen)}</Button>
            {err && <Notice tone="bad" className="mt-4">{err}</Notice>}</>}</Card>
    </Page>
  );
}
function Transfer({ o, onOther }: { o: Order; onOther: () => void }) {
  const router = useRouter(), [to, setTo] = useState<{ account: BankAccount; reference: string } | null>(null), [loadErr, setLoadErr] = useState(''), [tries, setTries] = useState(0);
  const [ref, setRef] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  // Asking again gives the same transfer and reference, so reloading this page is safe.
  useEffect(() => { setLoadErr(''); api<Started>(`/orders/${o.number}/payments`, { body: { method: BANK }, token: tokenFor(o.number) }).then(({ action }) => { if (action.kind === BANK) setTo(action); }, (e) => setLoadErr(messageOf(e))); }, [o.number, tries]);
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (ref.trim().length < 4) { setErr('Enter the transaction number from your bank'); return; }
    setBusy(true); setErr('');
    try { await api(`/orders/${o.number}/bank-transfer`, { body: { transactionNumber: ref.trim() }, token: tokenFor(o.number) }); router.replace(`/orders/${o.number}`); }
    catch (x) { setBusy(false); setErr(x instanceof ApiError ? (x.fields.transactionNumber ?? x.message) : messageOf(x)); }
  };
  return (
    <Page narrow><Title sub="Send the exact amount and use the reference below.">Pay by bank transfer</Title>
      {loadErr ? <Notice tone="bad" title={loadErr}><Button size="sm" variant="secondary" className="mt-2" onClick={() => setTries((n) => n + 1)}>Try again</Button></Notice> : !to ? <p role="status" className="text-muted">Loading the bank details</p> : <>
        <Card className="px-5 py-2"><Rows items={[['Amount', formatMoney(o.totalMinor, o.currency)], ['Reference', to.reference], ['Bank', to.account.bank], ['Branch', to.account.branch], ['Account name', to.account.name], ['Account number', to.account.number], ['Transfers are checked', to.account.hours]]} /></Card>
        {o.environment !== 'production' && <Notice tone="warn" className="mt-4" title="Test version: do not send money">These are not real bank details.</Notice>}
        <form className="mt-6 space-y-4" noValidate onSubmit={send}><h2 className="text-2xl">After you’ve paid</h2><Input label="Bank transaction number" hint="It’s on the receipt from your bank." value={ref} error={err} onChange={(e) => setRef(e.target.value)} /><div className="flex flex-wrap items-center gap-4"><Button type="submit" size="lg" disabled={busy}>I’ve sent the transfer</Button><Button variant="quiet" onClick={onOther}>Pay another way</Button></div></form></>}
    </Page>
  );
}
