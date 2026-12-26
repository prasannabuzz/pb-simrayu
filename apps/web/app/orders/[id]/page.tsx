'use client';
import { QRCodeSVG } from 'qrcode.react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { PlaceMark, activation } from '@/components/bits';
import { Page } from '@/components/chrome';
import { DataLeft } from '@/components/data-left';
import { InstallSteps } from '@/components/install';
import { Button, ButtonLink, Card, Empty, Input, Notice, Rows, Textarea, cx } from '@/components/kit';
import { Scene } from '@/components/scene';
import { api, ApiError, BANK, messageOf, methodName, orderTitle, type FeedbackForm, type Order } from '@/lib/api';
import { useEsims, useOrder, type Line } from '@/lib/order';
import { formatMoney, gb, toPlan } from '@/lib/plans';
import { keepToken, tokenFor, usePlace } from '@/lib/store';

/** The whole order as one line from payment to landing, with the current stop open. */
function Stop({ state, title, children }: { state: 'done' | 'now' | 'later' | 'bad'; title: string; children?: ReactNode }) {
  return <li aria-current={state === 'now' || state === 'bad' ? 'step' : undefined} className={cx('relative border-l-4 pb-10 pl-7 last:pb-0 before:absolute before:top-1 before:-left-3 before:size-5 before:rounded-[6px]', state === 'done' ? 'border-emerald before:bg-emerald' : state === 'now' ? 'border-mint before:bg-lime before:ring-4 before:ring-pine' : state === 'bad' ? 'border-mint before:bg-danger' : 'border-mint before:bg-mint')}><h2 className={cx('text-2xl leading-tight wrap-anywhere', state === 'later' && 'text-muted!')}>{title}{state === 'done' && <span className="sr-only"> (done)</span>}</h2>{children && <div className="mt-3">{children}</div>}</li>;
}
const say = 'text-lg text-muted';

/** Someone who came by the emailed link sees progress. The QR code needs a code sent to the same address, because emails get forwarded. */
function Unlock({ o, reload }: { o: Order; reload: () => Promise<unknown> }) {
  const [sent, setSent] = useState(false), [code, setCode] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false), token = tokenFor(o.number);
  const run = async (f: () => Promise<unknown>) => { setBusy(true); setErr(''); try { await f(); } catch (e) { setErr(messageOf(e)); } setBusy(false); };
  const send = () => run(async () => { await api(`/orders/${o.number}/code`, { method: 'POST', token }); setSent(true); });
  if (!sent) return <><p className={say}>To keep it safe, we’ll email a 6-digit code to {o.email} before showing your eSIM.</p><Button className="mt-5" disabled={busy} onClick={send}>Email me a code</Button>{err && <Notice tone="bad" className="mt-4">{err}</Notice>}</>;
  return (
    <form noValidate className="max-w-sm space-y-4" onSubmit={(e) => { e.preventDefault(); if (!/^\d{6}$/.test(code.trim())) { setErr('Enter the 6 digits from the email'); return; } void run(async () => { const r = await api<{ accessToken: string }>(`/orders/${o.number}/code/verify`, { body: { code: code.trim() }, token }); keepToken(o.number, r.accessToken); await reload(); }); }}>
      <p role="status" className={say}>We sent a code to {o.email}. It works for 10 minutes.</p>
      <Input label="6-digit code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} error={err} onChange={(e) => setCode(e.target.value)} />
      <div className="flex flex-wrap gap-2"><Button type="submit" disabled={busy}>Show my eSIM</Button><Button variant="quiet" disabled={busy} onClick={send}>Send another code</Button></div>
    </form>
  );
}
function Codes({ line, test }: { line: Line; test: boolean }) {
  const i = line.esim?.installation, [phone, setPhone] = useState<'ios' | 'android' | null>(null);
  useEffect(() => setPhone(/iPhone|iPad/.test(navigator.userAgent) ? 'ios' : /Android/.test(navigator.userAgent) ? 'android' : null), []);
  if (!i?.activationCode) return <p className={say}>The install details aren’t here yet. We’ll email you when they arrive.</p>;
  // "LPA:1$address$code": phones that ask for the parts one by one need them separately.
  const [, address, code] = i.activationCode.split('$'), link = phone === 'ios' ? i.iosUrl : phone === 'android' ? i.androidUrl : null;
  return (
    <div className="grid gap-6 sm:grid-cols-[auto_1fr]"><div className="w-fit rounded-card bg-panel p-5"><div className="bg-white p-3"><QRCodeSVG value={i.activationCode} size={196} fgColor="var(--color-pine)" title={test ? 'Test QR code, not a real eSIM' : 'QR code for your eSIM'} /></div></div>
      <div className="min-w-0">{test && <p className="mb-2 font-semibold text-warning">Test code. It will not install.</p>}<p className="text-lg">Reading this on another screen? Point your phone’s camera at the code.</p>
        {link && <a href={link} className="mt-4 inline-flex min-h-12 items-center rounded-full bg-forest px-6 font-semibold text-white hover:bg-pine">Install on this phone</a>}
        <details className="mt-3"><summary className="min-h-11 content-center font-semibold text-forest">Enter it by hand</summary><Rows items={[['Server address', i.smdpAddress ?? address], ['Activation code', code ?? i.activationCode], ['Confirmation code', i.confirmationCode ?? 'Not needed']]} /></details></div></div>
  );
}
function RefundForm({ o, reload }: { o: Order; reload: () => Promise<unknown> }) {
  const [open, setOpen] = useState(false), [why, setWhy] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  if (!open) return <Button size="sm" variant="quiet" onClick={() => setOpen(true)}>Request a refund</Button>;
  return (
    <form noValidate className="mt-2 w-full space-y-3" onSubmit={async (e) => { e.preventDefault(); if (why.trim().length < 5) { setErr('Tell us why in a few words'); return; } setBusy(true); try { await askRefund(o, why.trim()); await reload(); } catch (x) { setErr(messageOf(x)); } setBusy(false); }}>
      <Textarea label="Why would you like a refund?" value={why} error={err} maxLength={500} onChange={(e) => setWhy(e.target.value)} />
      <div className="flex flex-wrap gap-2"><Button type="submit" size="sm" disabled={busy}>Send request</Button><Button size="sm" variant="quiet" onClick={() => setOpen(false)}>Go back</Button></div>
    </form>
  );
}
const askRefund = (o: Order, reason: string) => api(`/orders/${o.number}/refund-request`, { body: { reason }, token: tokenFor(o.number) });

/** Shown once the eSIM has been used, until they answer. */
function AskFeedback({ number }: { number: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => { api<FeedbackForm>(`/orders/${number}/feedback`, { token: tokenFor(number) }).then((f) => setOpen(f.state === 'open'), () => {}); }, [number]);
  return open && <Card as="section" className="sm:p-7!"><h2 className="text-2xl">How is it going?</h2><p className="mt-2 text-muted">Tell us how the eSIM worked for you.</p><ButtonLink href={`/feedback/${number}`} variant="secondary" size="sm" className="mt-4">Give feedback</ButtonLink></Card>;
}

export default function OrderPage() {
  const { id } = useParams<{ id: string }>();
  const { ready, order: o, missing, error, slow, reload } = useOrder(id), { lines, error: esimError, retry } = useEsims(o), place = usePlace(o?.package.destination.slug ?? '');
  const [busy, setBusy] = useState(false), [failed, setFailed] = useState('');
  if (missing) return <Page narrow><Empty page title="We can’t open that order here" action={<div className="flex flex-wrap justify-center gap-2"><ButtonLink href="/track">Find my order</ButtonLink><ButtonLink href="/sign-in" variant="secondary">Sign in</ButtonLink></div>}>For your safety, an order opens only in the browser that placed it, for one day. After that, use the link we email you or your account.</Empty></Page>;
  if (!ready || !o) return <Page narrow><p role="status" className="text-muted">{error || 'Loading your order'}</p></Page>;

  const p = toPlan(o.package), d = place ?? p.place, amount = formatMoney(o.totalMinor, o.currency), last = o.payments[0], paidWith = o.payments.find((x) => x.status === 'paid') ?? last, how = paidWith && methodName(paidWith.method);
  const topUp = o.kind === 'topup', done = o.stage === 'ready', refunding = o.stage === 'refund_in_progress' || o.stage === 'refunded', paid = done || refunding || o.stage === 'preparing' || o.stage === 'cannot_deliver', full = o.access === 'full';
  const asked = o.refunds.find((r) => ['requested', 'processing', 'manual'].includes(r.status)), refused = !asked && o.refunds[0]?.status === 'rejected', returned = o.refunds.filter((r) => r.status === 'completed').reduce((t, r) => t + r.amountMinor, 0);
  const bank = last?.method === BANK, person = o.payment === 'review' || (bank && last.status === 'submitted'), usage = lines?.[0]?.usage, used = !!usage && usage.status !== 'not_active' && usage.remainingMb !== usage.totalMb;
  const total = usage?.totalMb != null ? gb(usage.totalMb) : null, left = usage?.remainingMb != null ? gb(usage.remainingMb) : null;
  const head = orderTitle(o);
  const again = o.topUpFor ? `/orders/${o.topUpFor.order}/top-up` : `/plans/${p.id}`;
  const refundNow = async () => { setBusy(true); setFailed(''); try { await askRefund(o, 'The supplier could not deliver this plan'); await reload(); } catch (e) { setFailed(e instanceof ApiError && e.code === 'code_required' ? 'Open this order in the browser you ordered from, or sign in, to ask for a refund.' : messageOf(e)); } setBusy(false); };
  return (
    <Page>
      <div className="overflow-hidden rounded-[24px] bg-white shadow-soft md:grid md:grid-cols-[1.3fr_1fr]"><Scene place={d.code ?? d.slug} className="h-32 md:order-2 md:h-full" /><div className="p-6 sm:p-10"><h1 aria-live="polite" className="text-4xl leading-[1.05] sm:text-5xl">{head}</h1><p className="mt-4 flex items-center gap-3 text-xl text-muted"><PlaceMark d={d} size={32} />{p.name}, {p.days} days</p></div></div>
      {error && <Notice tone="warn" className="mt-4" title="This page may be out of date">{error}</Notice>}
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1.7fr_1fr]">
        <Card>
        <ol className="ml-3">
          {paid ? <Stop state="done" title={`Paid ${amount}${how ? ` with ${how}` : ''}`} />
            : <Stop state={o.stage === 'payment_not_completed' && o.payment === 'failed' ? 'bad' : 'now'} title="Payment">{o.stage === 'checking_payment'
              ? <><p role="status" className={say}>{person ? 'A person compares it with our records. We’ll email you when it’s done. Please don’t pay again.' : 'We don’t have a final answer yet. Please don’t pay again. We’ll keep checking and email you.'}</p>{!person && <ButtonLink href={`/pay/${o.number}`} variant="quiet" className="mt-3 px-0!">I didn’t finish paying</ButtonLink>}</>
              : o.stage === 'expired' ? <><p className={say}>It wasn’t paid in time. You have not been charged.</p><ButtonLink href={again} className="mt-5">Order again</ButtonLink></>
              : <><p className={say}>{o.stage === 'awaiting_payment' ? 'Your plan is ready when you are.' : 'You have not been charged. Your order is saved, so you can try again.'}</p><div className="mt-5 flex flex-wrap gap-2"><ButtonLink href={`/pay/${o.number}`}>{o.stage === 'awaiting_payment' ? 'Pay now' : 'Try again'}</ButtonLink><ButtonLink href={again} variant="secondary">Back to the plan</ButtonLink></div></>}</Stop>}
          {refunding ? <Stop state={o.stage === 'refunded' ? 'done' : 'now'} title={o.stage === 'refunded' ? 'Refund sent' : 'Refund started'}><p className={say}>{o.stage === 'refunded' ? `We returned ${formatMoney(returned, o.currency)}. Your bank or wallet may take a few days to show it.` : `We’ll return your money${how ? ` to your ${how}` : ''} and email you when it’s sent.`}</p></Stop>
            : !paid ? <Stop state="later" title="We order your eSIM" />
            : done ? <Stop state="done" title={topUp ? `${p.dataGb} GB added` : `Sent to ${o.email}`}>{o.topUpFor && <><p className={say}>It’s now on your {d.name} eSIM. There is nothing to install.</p><ButtonLink href={`/orders/${o.topUpFor.order}`} className="mt-5">View your eSIM</ButtonLink></>}</Stop>
            : o.stage === 'cannot_deliver' ? <Stop state="bad" title="The supplier can’t provide it"><p className={say}>Your payment arrived, but we couldn’t get this plan. Your money is safe.</p>{asked ? <Notice tone="warn" className="mt-4" title="Refund requested">A person approves each refund. We’ll email you when it’s sent.</Notice> : <div className="mt-5 flex flex-wrap gap-2"><Button disabled={busy} onClick={refundNow}>Refund {amount}</Button><ButtonLink href={`/contact?order=${o.number}`} variant="secondary">Ask about another plan</ButtonLink></div>}{failed && <Notice tone="bad" className="mt-4">{failed}</Notice>}</Stop>
            : <Stop state="now" title="We order your eSIM"><p role="status" className={say}>{slow || o.fulfilment === 'unknown' ? 'This is taking longer than usual. Your payment is safe. You can close this page and we’ll email you.' : 'Payment confirmed. This usually takes a moment.'}</p></Stop>}
          {!refunding && !topUp && o.stage !== 'cannot_deliver' && o.stage !== 'expired' && <>
            {!done ? <Stop state="later" title="Install it on Wi-Fi" /> : !full ? <Stop state="now" title="See your eSIM"><Unlock o={o} reload={reload} /></Stop> : <Stop state="now" title="Install it on Wi-Fi">
              {esimError ? <Notice tone="bad" title={esimError}><Button size="sm" variant="secondary" className="mt-2" onClick={retry}>Try again</Button></Notice> : !lines ? <p role="status" className="text-muted">Loading your QR code</p> : <div className="space-y-8">{lines.map((l) => <Codes key={l.id} line={l} test={o.environment !== 'production'} />)}</div>}
              <div className="mt-6"><InstallSteps title="Step by step" /></div></Stop>}
            <Stop state="later" title={`Land in ${d.name} and connect`}>{done && <p className={say}>Choose the eSIM for mobile data and switch on its roaming.</p>}</Stop></>}
        </ol></Card>
        <aside className="space-y-6">
          {done && !topUp && full && <Card as="section" className="sm:p-7!"><h2 className="text-2xl">{usage?.unlimited ? 'Unlimited data' : left !== null ? `${left} GB left` : 'Data left'}</h2>{left !== null && total ? <><p className="mt-1 mb-4 text-muted">of {total} GB. Usage can take a while to update.</p><DataLeft left={left} total={total} /></> : !usage?.unlimited && <p className="mt-1 text-muted">{lines?.[0]?.noUsage || (usage && left === null) ? 'We can’t see the data left right now. Your phone’s settings show it too.' : 'Checking'}</p>}{p.topUp && <ButtonLink href={`/orders/${o.number}/top-up`} variant="secondary" className="mt-5">Add data</ButtonLink>}<Rows className="mt-5" items={[['Days start', activation(p)], ['Network', p.network]]} /></Card>}
          <Card as="section" className="sm:p-7!"><h2 className="text-2xl">Order {o.number}</h2><Rows className="mt-2" items={[['Placed', new Date(o.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })], ['Amount charged', paid ? amount : person ? 'Being checked' : 'Nothing yet'], ...(o.discountMinor ? [['Discount', formatMoney(o.discountMinor, o.currency)] as [string, string]] : []), ...(o.display.currency !== o.currency ? [['Shown as', formatMoney(o.display.totalMinor, o.display.currency)] as [string, string]] : []), ...(returned ? [['Refunded', formatMoney(returned, o.currency)] as [string, string]] : [])]} /></Card>
          {done && !topUp && used && <AskFeedback number={o.number} />}
          <Card as="section" className="sm:p-7!"><h2 className="text-2xl">Need a hand?</h2><p className="mt-2 text-muted">Tell us your order number and we’ll look it up.</p><div className="mt-4 flex flex-wrap gap-2"><ButtonLink href={`/contact?order=${o.number}`} variant="secondary" size="sm">Contact us</ButtonLink>{done && full && !topUp && !asked && !refused && !returned && !used && lines && <RefundForm o={o} reload={reload} />}</div>
            {done && asked && <Notice tone="warn" className="mt-4" title="Refund requested">Please don’t install or use the eSIM while we check.</Notice>}{refused && <Notice className="mt-4" title="We couldn’t approve your refund request">Contact us if you think that’s wrong.</Notice>}
            {done && !topUp && used && <p className="mt-3 text-sm text-muted">This plan has been used, so it can’t be refunded. <Link href="/policies/refunds" className="underline">Refund policy</Link></p>}</Card>
        </aside>
      </div>
    </Page>
  );
}
