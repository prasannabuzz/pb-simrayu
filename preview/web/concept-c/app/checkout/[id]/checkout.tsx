'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { coupons, destinationBySlug, discounted, formatMoney, planById, planTitle, type Currency } from '@simrayu/mock-data';
import { Button, Check, Input, Notice, cx, textLink } from '@/components/kit';
import { MapPage } from '@/components/map';
import { PlaceIcon } from '@/components/trip';
import { useStore, type Method } from '@/lib/store';

/** Short form, then the payment buttons themselves are the last step: no separate choice and confirm. */
export function Checkout({ id, topUpFor }: { id: string; topUpFor?: string }) {
  const p = planById(id)!, d = destinationBySlug(p.destination)!;
  const { currency, addOrder, order, ready } = useStore();
  const router = useRouter();
  const [form, setForm] = useState({ name: '', email: '', phone: '' });
  const [okPhone, setOkPhone] = useState(false), [okTerms, setOkTerms] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [code, setCode] = useState(''), [couponMsg, setCouponMsg] = useState('');
  const [coupon, setCoupon] = useState<{ code: string; percent: number } | null>(null);
  const [held, setHeld] = useState(''), [busy, setBusy] = useState<Method | null>(null);
  useEffect(() => setHeld(new Date(Date.now() + 15 * 60_000).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })), []);
  const parent = topUpFor ? order(topUpFor) : undefined;
  useEffect(() => { if (parent) { setForm({ name: parent.name, email: parent.email, phone: parent.phone }); setOkPhone(true); } }, [parent?.id]);

  const inCur = (c: Currency) => { const full = p.price[c]; return { full, ...(coupon ? discounted(p.price, coupon.percent, p.costCents, p.floorCents, c) : { amount: full, limited: false }) }; };
  const shown = inCur(currency), charge = inCur('NPR');
  const apply = () => {
    const c = coupons.find((x) => x.code === code.trim().toUpperCase());
    if (!c || c.status !== 'Active' || (c.code === 'GULF5' && !['ae', 'qa', 'sa', 'kw'].includes(d.code ?? '') && d.slug !== 'gulf')) { setCoupon(null); setCouponMsg('That code doesn’t work for this order.'); return; }
    setCoupon(c);
    setCouponMsg(discounted(p.price, c.percent, p.costCents, p.floorCents, 'NPR').limited ? 'Code added. This plan is already near its lowest price, so the discount is smaller.' : 'Code added.');
  };
  const pay = (method: Method) => {
    if (busy) return;
    const er: Record<string, string> = {};
    if (form.name.trim().length < 2) er.name = 'Enter your name';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) er.email = 'Enter an email address like name@example.com';
    if (form.phone.replace(/\D/g, '').length < 7 && !parent) er.phone = 'Enter a phone number we can reach you on';
    if (!okPhone) er.device = 'Confirm that the phone supports eSIM';
    if (!okTerms) er.terms = 'Agree to the terms to continue';
    setErrors(er);
    if (Object.keys(er).length) { requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()); return; }
    setBusy(method);
    const oid = `SR-${Math.floor(30000 + Math.random() * 60000)}`;
    addOrder({ id: oid, planId: p.id, ...form, method, amount: charge.amount, currency: 'NPR', shown: formatMoney(shown.amount, currency), created: new Date().toISOString().slice(0, 10), payment: 'pending', fulfilment: 'not_started', delivery: 'not_ready', usedGb: 0, extraGb: 0, topUpFor: parent?.id });
    router.push(`/pay/${oid}`);
  };
  const field = (k: keyof typeof form) => ({ value: form[k], error: errors[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value }) });
  const err = (k: string) => errors[k] && <p role="alert" className="mt-1 text-sm font-semibold text-danger">{errors[k]}</p>;
  const map = d.code ? { route: [d.slug], progress: 0 } : { places: d.covers };
  if (topUpFor && ready && !parent) return <MapPage small {...map}><h1 className="mb-5 text-4xl">Add data</h1><Notice tone="bad" title="We can’t find the eSIM to top up">Open your order first, then choose “Add data”.</Notice></MapPage>;
  return (
    <MapPage small {...map}>
      <h1 className="text-4xl sm:text-5xl">{parent ? 'Add data' : 'Checkout'}</h1>
      <div className="mt-6 flex items-center gap-4 border-y-2 border-pine py-4"><PlaceIcon d={d} size={44} /><div className="min-w-0 flex-1"><p className="font-display text-xl leading-tight font-bold text-pine">{d.name}</p><p className="text-muted">{planTitle(p)}{p.voiceMin && ' + calls'}, {p.days} days</p></div><Link href={`/plans/${p.id}`} className={textLink}>Change</Link></div>
      {parent && <Notice className="mt-5" title={`Topping up order ${parent.id}`}>The new data goes to the eSIM already on your phone.</Notice>}
      <form noValidate onSubmit={(e) => e.preventDefault()}>
        <h2 className="mt-8 mb-4 text-2xl">Where we send it</h2>
        <div className="space-y-4"><Input label="Name" autoComplete="name" {...field('name')} /><Input label="Email" type="email" autoComplete="email" hint="Your eSIM goes here, so check it twice." {...field('email')} /><Input label="Phone" type="tel" autoComplete="tel" {...field('phone')} /></div>
        <p className="mt-3 text-[15px] text-muted">No account needed. <Link href="/sign-in" className={textLink}>Sign in</Link> if you have one.</p>
        <div className="mt-6 space-y-3">
          <div><Check label={<>The phone supports eSIM and isn’t locked. <Link href="/devices" target="_blank" className={textLink}>Check it (new tab)</Link></>} checked={okPhone} aria-invalid={!!errors.device || undefined} onChange={(e) => setOkPhone(e.target.checked)} />{err('device')}</div>
          <div><Check label={<>I agree to the <Link href="/policies/terms" target="_blank" className={textLink}>terms</Link> and <Link href="/policies/refunds" target="_blank" className={textLink}>refund policy</Link></>} checked={okTerms} aria-invalid={!!errors.terms || undefined} onChange={(e) => setOkTerms(e.target.checked)} />{err('terms')}</div>
        </div>
        <details className="mt-5 border-y border-pine/20"><summary className="min-h-12 content-center font-semibold text-forest">I have a discount code</summary><div className="flex items-end gap-2 pb-1"><Input label="Discount code" value={code} onChange={(e) => setCode(e.target.value)} className="flex-1" /><Button variant="secondary" size="sm" className="min-h-11!" onClick={apply} disabled={!code.trim()}>Apply</Button></div><p role="status" className={cx('min-h-6 pb-3 text-sm', coupon ? 'text-forest' : 'text-danger')}>{couponMsg}</p></details>
        <section className="mt-8 rounded-card bg-mint p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4"><h2 className="text-2xl">You will be charged</h2><p className="tnum font-display text-3xl font-extrabold text-pine">{formatMoney(charge.amount, 'NPR')}</p></div>
          <p className="mt-1 text-[15px] text-pine">{coupon && `Code ${coupon.code} takes off ${formatMoney(shown.full - shown.amount, currency)}. `}{currency === 'USD' && `Shown as ${formatMoney(shown.amount, 'USD')}. All three ways charge in NPR. `}Tax and fees included.{held && ` We’ll hold this price until ${held}.`}</p>
          <div className="mt-5 grid gap-2.5">{(['Khalti', 'eSewa'] as const).map((m) => <Button key={m} type="button" size="lg" disabled={!!busy} onClick={() => pay(m)}>{busy === m ? 'One moment' : `Pay with ${m}`}</Button>)}<Button size="lg" variant="secondary" disabled={!!busy} onClick={() => pay('Bank transfer')}>{busy === 'Bank transfer' ? 'One moment' : 'Pay by bank transfer'}</Button></div>
          <p className="mt-3 text-sm text-pine">A person checks each bank transfer, so delivery is not instant. Visa and Mastercard are not available yet.</p>
        </section>
        <p className="mt-4 text-sm text-muted">Supplied by {p.supplier}.</p>
      </form>
    </MapPage>
  );
}
