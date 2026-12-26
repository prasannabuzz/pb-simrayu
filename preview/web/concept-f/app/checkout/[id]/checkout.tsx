'use client';
import Link from 'next/link';
import { useState } from 'react';
import { fields, useCheckout, type Field } from '@simrayu/storefront/checkout';
import { planTitle } from '@simrayu/mock-data';
import { TripSheet } from '@/components/calendar';
import { Split } from '@/components/chrome';
import { Button, Check, Input, Notice, cx, textLink } from '@/components/kit';
import { covers, installDay, nDays, useTrips } from '@/lib/trip';
import type { Method } from '@/lib/store';

export function Checkout({ id, topUpFor }: { id: string; topUpFor?: string }) {
  const c = useCheckout(id, topUpFor), { p, d, parent } = c, t = useTrips(), [errors, setErrors] = useState<Record<string, string>>({}), [code, setCode] = useState('');
  const trip = parent ? undefined : t.trip, cv = covers(p, t.days);
  if (c.missingParent) return <Split title="Add data"><Notice tone="bad" title="We can’t find the eSIM to top up">Open your order first, then choose “Add data”.</Notice></Split>;
  const pay = (m: Method) => { const er = c.problems(); setErrors(er); if (Object.keys(er).length) { requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()); return; } const oid = c.pay(m); if (oid && trip) t.keep(oid, trip); };
  const field = (k: Field) => ({ label: fields[k], value: c.form[k], error: errors[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => c.setForm({ ...c.form, [k]: e.target.value }) });
  const err = (k: string) => errors[k] && <p role="alert" className="mt-1 text-sm font-semibold text-danger">{errors[k]}</p>;
  return (
    <Split title={parent ? 'Add data' : 'Checkout'} side={<>
      <div className="flex items-baseline justify-between gap-4 border-b-2 border-pine pb-3"><p><strong className="block font-display text-2xl text-pine">{d.name}</strong>{planTitle(p)}{p.voiceMin && ' + calls'}, {p.days} days</p><Link href={`/plans/${p.id}`} className={textLink}>Change</Link></div>
      {trip && <div className="mt-4"><TripSheet trip={trip} lasts={p.days} install={installDay(p, trip)} held /><p className={cx('mt-3 font-semibold', cv.bare ? 'text-danger' : 'text-pine')}>{cv.bare ? `Your last ${nDays(cv.bare)} will have no data` : cv.say}</p></div>}
      <p className="mt-3 text-sm text-pine">Supplied by {p.supplier}.</p></>}>
      {parent && <Notice className="mb-6" title={`Topping up order ${parent.id}`}>The new data goes to the eSIM already on your phone.</Notice>}
      <form noValidate onSubmit={(e) => e.preventDefault()}>
        <h2 className="mb-4 text-2xl">Where we send it</h2>
        <div className="grid gap-4"><Input autoComplete="name" {...field('name')} /><Input type="email" autoComplete="email" hint="Your eSIM goes here, so check it twice." {...field('email')} /><Input type="tel" autoComplete="tel" {...field('phone')} /></div>
        <p className="mt-3 text-[15px] text-muted">No account needed. <Link href="/sign-in" className={textLink}>Sign in</Link> if you have one.</p>
        <div className="mt-6 space-y-3">
          <div><Check label={<>The phone supports eSIM and isn’t locked. <Link href="/devices" target="_blank" className={textLink}>Check it (new tab)</Link></>} checked={c.okPhone} aria-invalid={!!errors.device || undefined} onChange={(e) => c.setOkPhone(e.target.checked)} />{err('device')}</div>
          <div><Check label={<>I agree to the <Link href="/policies/terms" target="_blank" className={textLink}>terms</Link> and <Link href="/policies/refunds" target="_blank" className={textLink}>refund policy</Link></>} checked={c.okTerms} aria-invalid={!!errors.terms || undefined} onChange={(e) => c.setOkTerms(e.target.checked)} />{err('terms')}</div>
        </div>
        <details className="mt-5 border-y border-pine/25"><summary className="min-h-12 content-center font-semibold text-forest">I have a discount code</summary><div className="flex items-end gap-2 pb-1"><Input label="Discount code" value={code} onChange={(e) => setCode(e.target.value)} className="flex-1" /><Button variant="secondary" size="sm" className="min-h-11!" onClick={() => c.applyCode(code)} disabled={!code.trim()}>Apply</Button></div><p role="status" className={cx('min-h-6 pb-3 text-sm', c.coupon ? 'text-forest' : 'text-danger')}>{c.couponMsg}</p></details>
        <div className="mt-7 flex flex-wrap items-baseline justify-between gap-x-4"><h2 className="text-2xl">You will be charged</h2><p className="tnum font-display text-3xl font-extrabold text-pine">{c.total}</p></div><p className="mt-1 text-[15px] text-muted">{c.priceNote}</p>
        <div className="mt-5 grid gap-2.5 sm:grid-cols-2">{(['Khalti', 'eSewa'] as const).map((m) => <Button key={m} size="lg" disabled={!!c.busy} onClick={() => pay(m)}>{c.busy === m ? 'One moment' : `Pay with ${m}`}</Button>)}<Button size="lg" variant="secondary" className="sm:col-span-2" disabled={!!c.busy} onClick={() => pay('Bank transfer')}>{c.busy === 'Bank transfer' ? 'One moment' : 'Pay by bank transfer'}</Button></div>
        <p className="mt-3 text-sm text-muted">A person checks each bank transfer, so delivery is not instant. Visa and Mastercard are not available yet.</p>
      </form>
    </Split>
  );
}
