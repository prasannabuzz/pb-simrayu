'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { coupons, destinationBySlug, discounted, formatMoney, planById, planTitle, type Currency } from '@simrayu/mock-data';
import { Page } from '@/components/chrome';
import { Button, Check, Input, Notice, cx } from '@/components/kit';
import { DestinationIcon } from '@/components/shop';
import { useStore, type Method } from '@/lib/store';

const methods: { id: Method; note: string }[] = [
  { id: 'Khalti', note: 'Wallet or mobile banking. Charged in NPR.' },
  { id: 'eSewa', note: 'Wallet. Charged in NPR.' },
  { id: 'Bank transfer', note: 'A person checks each transfer, so delivery is not instant.' },
];
const link = 'font-semibold text-forest underline underline-offset-4';

/** One question at a time. Answered steps fold down to a line that can be changed. */
function Step({ n, at, title, done, onChange, children }: { n: number; at: number; title: string; done: ReactNode; onChange: () => void; children: ReactNode }) {
  const state = n === at ? 'now' : n < at ? 'done' : 'later';
  return (
    <section className="border-t-2 border-pine py-6 sm:py-8" aria-current={state === 'now' ? 'step' : undefined}>
      <div className="flex items-start gap-4"><span aria-hidden className={cx('mt-0.5 w-3 shrink-0 self-end rounded-[4px]', state === 'later' ? 'bg-mint' : state === 'now' ? 'bg-emerald' : 'bg-forest')} style={{ height: 16 + n * 10 }} />
        <div className="min-w-0 flex-1 self-end"><h2 tabIndex={-1} id={`step-${n}`} className={cx('text-2xl leading-tight outline-none sm:text-3xl', state === 'later' && 'text-muted!')}>{title}</h2>{state === 'done' && <p className="mt-1 [overflow-wrap:anywhere] text-muted">{done}</p>}</div>
        {state === 'done' && <Button variant="quiet" className="px-1!" onClick={onChange} aria-label={`Change: ${title}`}>Change</Button>}</div>
      {state === 'now' && <div className="mt-6 max-w-xl sm:pl-7">{children}</div>}
    </section>
  );
}
export function Checkout({ id, topUpFor }: { id: string; topUpFor?: string }) {
  const p = planById(id)!, d = destinationBySlug(p.destination)!;
  const { currency, addOrder, order, ready } = useStore();
  const router = useRouter();
  const [at, setAt] = useState(0);
  const [form, setForm] = useState({ name: '', email: '', phone: '' });
  const [method, setMethod] = useState<Method>('Khalti');
  const [okPhone, setOkPhone] = useState(false), [okTerms, setOkTerms] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [code, setCode] = useState(''), [couponMsg, setCouponMsg] = useState('');
  const [coupon, setCoupon] = useState<{ code: string; percent: number } | null>(null);
  const [held, setHeld] = useState(''), [busy, setBusy] = useState(false);
  const moved = useRef(false);
  useEffect(() => setHeld(new Date(Date.now() + 15 * 60_000).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })), []);
  useEffect(() => { if (moved.current) document.getElementById(`step-${at}`)?.focus(); }, [at]);
  const parent = topUpFor ? order(topUpFor) : undefined;
  useEffect(() => { if (parent) { setForm({ name: parent.name, email: parent.email, phone: parent.phone }); setOkPhone(true); setAt(1); } }, [parent?.id]);

  const inCur = (c: Currency) => { const full = p.price[c]; return { full, ...(coupon ? discounted(p.price, coupon.percent, p.costCents, p.floorCents, c) : { amount: full, limited: false }) }; };
  const shown = inCur(currency), charge = inCur('NPR');
  const go = (n: number) => { moved.current = true; setErrors({}); setAt(n); };
  const fail = (er: Record<string, string>) => { setErrors(er); if (Object.keys(er).length) requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()); return Object.keys(er).length > 0; };
  const details = () => {
    const er: Record<string, string> = {};
    if (form.name.trim().length < 2) er.name = 'Enter your name';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) er.email = 'Enter an email address like name@example.com';
    if (form.phone.replace(/\D/g, '').length < 7 && !parent) er.phone = 'Enter a phone number we can reach you on';
    if (!fail(er)) go(1);
  };
  const apply = () => {
    const c = coupons.find((x) => x.code === code.trim().toUpperCase());
    if (!c || c.status !== 'Active' || (c.code === 'GULF5' && !['ae', 'qa', 'sa', 'kw'].includes(d.code ?? '') && d.slug !== 'gulf')) { setCoupon(null); setCouponMsg('That code doesn’t work for this order.'); return; }
    setCoupon(c);
    setCouponMsg(discounted(p.price, c.percent, p.costCents, p.floorCents, 'NPR').limited ? 'Code added. This plan is already near its lowest price, so the discount is smaller.' : 'Code added.');
  };
  const pay = () => {
    if (busy) return;
    const er: Record<string, string> = {};
    if (!okPhone) er.device = 'Confirm that the phone supports eSIM';
    if (!okTerms) er.terms = 'Agree to the terms to continue';
    if (fail(er)) return;
    setBusy(true);
    const oid = `SR-${Math.floor(30000 + Math.random() * 60000)}`;
    addOrder({ id: oid, planId: p.id, ...form, method, amount: charge.amount, currency: 'NPR', shown: formatMoney(shown.amount, currency), created: new Date().toISOString().slice(0, 10), payment: 'pending', fulfilment: 'not_started', delivery: 'not_ready', usedGb: 0, extraGb: 0, topUpFor: parent?.id });
    router.push(`/pay/${oid}`);
  };
  const field = (k: keyof typeof form) => ({ value: form[k], error: errors[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value }) });
  const err = (k: string) => errors[k] && <p role="alert" className="mt-1 text-sm font-semibold text-danger">{errors[k]}</p>;
  if (topUpFor && ready && !parent) return <Page narrow><Notice tone="bad" title="We can’t find the eSIM to top up">Open your order first, then choose “Add data”.</Notice></Page>;
  return (
    <Page>
      <div className="grid gap-8 lg:grid-cols-[1fr_1.7fr] lg:gap-16">
        <aside className="on-dark h-fit rounded-card bg-pine p-6 text-white sm:p-8 lg:sticky lg:top-6">
          <DestinationIcon d={d} size={48} />
          <p className="mt-4 font-display text-2xl font-extrabold sm:text-4xl">{d.name}</p>
          <p className="mt-1 text-lg text-mint">{planTitle(p)}{p.voiceMin && ' + calls'}, {p.days} days</p>
          {coupon && <p className="tnum mt-6 text-mint">Code {coupon.code} takes off {formatMoney(shown.full - shown.amount, currency)}</p>}
          <p className="mt-6 text-mint">You will be charged</p>
          <p className="tnum font-display text-4xl font-extrabold">{formatMoney(charge.amount, 'NPR')}</p>
          <p className="mt-1 text-sm text-mint">{currency === 'USD' ? `Shown as ${formatMoney(shown.amount, 'USD')}. ${method} charges in NPR. ` : ''}Tax and fees included. Supplied by {p.supplier}.</p>
          {held && <p className="mt-4 text-sm text-mint">We’ll hold this price until {held}.</p>}
        </aside>
        <div>
          <h1 className="mb-6 text-4xl sm:text-5xl">{parent ? 'Add data' : 'Three quick questions'}</h1>
          {parent && <Notice className="mb-6" title={`Topping up order ${parent.id}`}>The new data goes to the eSIM already on your phone.</Notice>}
          <Step n={0} at={at} title="Where should we send it?" done={form.email} onChange={() => go(0)}>
            <form noValidate className="space-y-5" onSubmit={(e) => { e.preventDefault(); details(); }}><Input label="Name" autoComplete="name" {...field('name')} /><Input label="Email" type="email" autoComplete="email" hint="Your eSIM goes here, so check it twice." {...field('email')} /><Input label="Phone" type="tel" autoComplete="tel" {...field('phone')} /><Button type="submit" size="lg">Continue</Button><p className="text-muted">No account needed. <Link href="/sign-in" className={link}>Sign in</Link> if you have one.</p></form>
          </Step>
          <Step n={1} at={at} title="How would you like to pay?" done={method} onChange={() => go(1)}>
            <fieldset><legend className="sr-only">Payment method</legend>{methods.map((m) => <label key={m.id} className={cx('flex cursor-pointer items-center gap-4 border-b border-mint px-3 py-4', method === m.id ? 'bg-mint' : 'hover:bg-mist')}><input type="radio" name="method" className="size-5 shrink-0 accent-forest" checked={method === m.id} onChange={() => setMethod(m.id)} /><span><span className="block text-lg font-semibold text-pine">{m.id}</span><span className={method === m.id ? 'text-pine' : 'text-muted'}>{m.note}</span></span></label>)}</fieldset>
            <p className="mt-4 text-muted">Visa and Mastercard are not available yet. They need a bank’s approval first.</p>
            <Button size="lg" className="mt-6" onClick={() => go(2)}>Continue</Button>
          </Step>
          <Step n={2} at={at} title="Ready to go?" done="" onChange={() => go(2)}>
            <div className="space-y-4">
              <div><Check label={<>The phone supports eSIM and isn’t locked. <Link href="/devices" target="_blank" className={link}>Check it (new tab)</Link></>} checked={okPhone} aria-invalid={!!errors.device || undefined} onChange={(e) => setOkPhone(e.target.checked)} />{err('device')}</div>
              <div><Check label={<>I agree to the <Link href="/policies/terms" target="_blank" className={link}>terms</Link> and <Link href="/policies/refunds" target="_blank" className={link}>refund policy</Link></>} checked={okTerms} aria-invalid={!!errors.terms || undefined} onChange={(e) => setOkTerms(e.target.checked)} />{err('terms')}</div>
              <details className="border-y border-mint"><summary className="min-h-12 content-center font-semibold text-forest">I have a discount code</summary><div className="flex items-end gap-2 pb-1"><Input label="Discount code" value={code} onChange={(e) => setCode(e.target.value)} className="flex-1" /><Button variant="secondary" size="sm" className="min-h-11!" onClick={apply} disabled={!code.trim()}>Apply</Button></div><p role="status" className={cx('min-h-6 pb-3 text-sm', coupon ? 'text-forest' : 'text-danger')}>{couponMsg}</p></details>
              <Button size="lg" className="w-full sm:w-auto" disabled={busy} onClick={pay}>{busy ? 'One moment' : method === 'Bank transfer' ? 'Get bank details' : `Pay with ${method}`}</Button>
            </div>
          </Step>
        </div>
      </div>
    </Page>
  );
}
