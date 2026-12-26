'use client';
import Link from 'next/link';
import { useState } from 'react';
import { fields, useCheckout, type Field } from '@simrayu/storefront/checkout';
import { planTitle } from '@simrayu/mock-data';
import { Photo, activation } from '@/components/bits';
import { Page, Title, wrap } from '@/components/chrome';
import { Button, Card, Check, Input, Notice, cx, textLink } from '@/components/kit';
import type { Method } from '@/lib/store';

export function Checkout({ id, topUpFor }: { id: string; topUpFor?: string }) {
  const c = useCheckout(id, topUpFor), { p, d, parent } = c, [errors, setErrors] = useState<Record<string, string>>({}), [code, setCode] = useState('');
  if (c.missingParent) return <Page narrow><Title>Add data</Title><Notice tone="bad" title="We can’t find the eSIM to top up">Open your order first, then choose “Add data”.</Notice></Page>;
  const pay = (m: Method) => { const er = c.problems(); setErrors(er); if (Object.keys(er).length) { requestAnimationFrame(() => document.querySelector<HTMLElement>('main [aria-invalid="true"]')?.focus()); return; } c.pay(m); };
  const field = (k: Field) => ({ label: fields[k], value: c.form[k], error: errors[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => c.setForm({ ...c.form, [k]: e.target.value }) });
  const err = (k: string) => errors[k] && <p role="alert" className="mt-1 text-sm font-semibold text-danger">{errors[k]}</p>;
  return (
    <div className={`${wrap} pt-10 pb-20 sm:pt-14`}><h1 className="mb-7 text-4xl sm:text-6xl">{parent ? 'Add data' : 'Checkout'}</h1>
      <div className="grid items-start gap-5 lg:grid-cols-[1fr_1.35fr] lg:gap-8">
        <aside aria-label="Your order" className="on-dark deep overflow-hidden rounded-[28px] text-white lg:sticky lg:top-28"><Photo d={d} large eager className="h-60 w-full max-lg:hidden" /><div className="p-6 sm:p-8"><div className="flex items-start justify-between gap-4"><p><strong className="block font-display text-2xl">{d.name}</strong>{planTitle(p)}{p.voiceMin && ' + calls'}, {p.days} days</p><Link href={`/plans/${p.id}`} className="font-semibold underline underline-offset-4 hover:no-underline">Change</Link></div>
          <h2 className="mt-5 text-base font-normal tracking-normal lg:mt-8">You will be charged</h2><p className="tnum font-display text-4xl font-bold sm:text-5xl">{c.total}</p><p className="mt-2 text-[15px] text-mint">{c.priceNote}</p><p className="mt-4 border-t border-white/20 pt-4 text-[15px] text-mint max-lg:hidden">Days start: {activation(p).toLowerCase()}. Supplied by {p.supplier}.</p></div></aside>
        <Card><form noValidate onSubmit={(e) => e.preventDefault()}>
          {parent && <Notice className="mb-6" title={`Topping up order ${parent.id}`}>The new data goes to the eSIM already on your phone.</Notice>}
          <h2 className="mb-4 text-2xl">Where should we send it?</h2><div className="grid gap-4 sm:grid-cols-2"><Input autoComplete="name" className="sm:col-span-2" {...field('name')} /><Input type="email" autoComplete="email" hint="Check it twice." {...field('email')} /><Input type="tel" autoComplete="tel" {...field('phone')} /></div><p className="mt-3 text-[15px] text-muted">No account needed. <Link href="/sign-in" className={textLink}>Sign in</Link> if you have one.</p>
          <div className="mt-6 space-y-3 rounded-[18px] bg-mist p-4 sm:p-5"><div><Check label={<>The phone supports eSIM and isn’t locked. <Link href="/devices" target="_blank" className={textLink}>Check it (new tab)</Link></>} checked={c.okPhone} aria-invalid={!!errors.device || undefined} onChange={(e) => c.setOkPhone(e.target.checked)} />{err('device')}</div><div><Check label={<>I agree to the <Link href="/policies/terms" target="_blank" className={textLink}>terms</Link> and <Link href="/policies/refunds" target="_blank" className={textLink}>refund policy</Link></>} checked={c.okTerms} aria-invalid={!!errors.terms || undefined} onChange={(e) => c.setOkTerms(e.target.checked)} />{err('terms')}</div></div>
          <details className="mt-4"><summary className="min-h-12 content-center font-semibold text-forest">I have a discount code</summary><div className="flex items-end gap-2 pb-1"><Input label="Discount code" value={code} onChange={(e) => setCode(e.target.value)} className="flex-1" /><Button variant="secondary" size="sm" className="min-h-11!" onClick={() => c.applyCode(code)} disabled={!code.trim()}>Apply</Button></div><p role="status" className={cx('min-h-6 pb-3 text-sm', c.coupon ? 'text-forest' : 'text-danger')}>{c.couponMsg}</p></details>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">{(['Khalti', 'eSewa'] as const).map((m) => <Button key={m} size="lg" disabled={!!c.busy} onClick={() => pay(m)}>{c.busy === m ? 'One moment' : `Pay with ${m}`}</Button>)}<Button size="lg" variant="secondary" className="sm:col-span-2" disabled={!!c.busy} onClick={() => pay('Bank transfer')}>{c.busy === 'Bank transfer' ? 'One moment' : 'Pay by bank transfer'}</Button></div><p className="mt-4 text-sm text-muted">A person checks each bank transfer, so delivery is not instant. Visa and Mastercard are not available yet.</p>
        </form></Card>
      </div></div>
  );
}
