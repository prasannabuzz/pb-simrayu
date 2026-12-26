'use client';
import Link from 'next/link';
import { useState } from 'react';
import { fields, useCheckout, type Field } from '@simrayu/storefront/checkout';
import { planTitle } from '@simrayu/mock-data';
import { PlaceMark, activation } from '@/components/bits';
import { Page, Title } from '@/components/chrome';
import { Button, Card, Check, Input, Notice, Rows, cx, textLink } from '@/components/kit';
import { Scene } from '@/components/scene';
import type { Method } from '@/lib/store';

export function Checkout({ id, topUpFor }: { id: string; topUpFor?: string }) {
  const c = useCheckout(id, topUpFor), { p, d, parent } = c, [errors, setErrors] = useState<Record<string, string>>({}), [code, setCode] = useState('');
  if (c.missingParent) return <Page narrow><Title>Add data</Title><Notice tone="bad" title="We can’t find the eSIM to top up">Open your order first, then choose “Add data”.</Notice></Page>;
  const pay = (m: Method) => { const er = c.problems(); setErrors(er); if (Object.keys(er).length) { requestAnimationFrame(() => document.querySelector<HTMLElement>('main [aria-invalid="true"]')?.focus()); return; } c.pay(m); };
  const field = (k: Field) => ({ label: fields[k], value: c.form[k], error: errors[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => c.setForm({ ...c.form, [k]: e.target.value }) });
  const err = (k: string) => errors[k] && <p role="alert" className="mt-1 text-sm font-semibold text-danger">{errors[k]}</p>;
  return (
    <Page><h1 className="mb-7 text-4xl sm:text-5xl">{parent ? 'Add data' : 'Checkout'}</h1>
      <div className="grid items-start gap-6 lg:grid-cols-[1.5fr_1fr]">
        <aside aria-label="Your order" className="overflow-hidden rounded-card bg-white shadow-soft lg:sticky lg:top-24 lg:order-2"><Scene place={d.code ?? d.slug} className="h-28 max-lg:hidden" /><div className="p-5 sm:p-6"><div className="flex items-center gap-3"><PlaceMark d={d} /><p className="flex-1 leading-tight"><strong className="block font-display text-xl text-pine">{d.name}</strong>{planTitle(p)}{p.voiceMin && ' + calls'}, {p.days} days</p><Link href={`/plans/${p.id}`} className={textLink}>Change</Link></div><Rows className="mt-4 max-lg:hidden" items={[['Days start', activation(p)], ['Supplier', p.supplier]]} />
          <div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-4 border-t border-pine/20 pt-4"><h2 className="text-lg">You will be charged</h2><p className="tnum font-display text-3xl font-extrabold text-pine">{c.total}</p></div><p className="mt-1 text-[15px] text-muted">{c.priceNote}</p></div></aside>
        <form noValidate onSubmit={(e) => e.preventDefault()} className="grid gap-6">
          {parent && <Notice title={`Topping up order ${parent.id}`}>The new data goes to the eSIM already on your phone.</Notice>}
          <Card as="section"><h2 className="mb-4 text-2xl">Your details</h2><div className="grid gap-4"><Input autoComplete="name" {...field('name')} /><Input type="email" autoComplete="email" hint="We send your eSIM here, so check it twice." {...field('email')} /><Input type="tel" autoComplete="tel" {...field('phone')} /></div><p className="mt-3 text-[15px] text-muted">No account needed. <Link href="/sign-in" className={textLink}>Sign in</Link> if you have one.</p>
            <div className="mt-6 space-y-3 border-t border-pine/20 pt-5"><div><Check label={<>The phone supports eSIM and isn’t locked. <Link href="/devices" target="_blank" className={textLink}>Check it (new tab)</Link></>} checked={c.okPhone} aria-invalid={!!errors.device || undefined} onChange={(e) => c.setOkPhone(e.target.checked)} />{err('device')}</div><div><Check label={<>I agree to the <Link href="/policies/terms" target="_blank" className={textLink}>terms</Link> and <Link href="/policies/refunds" target="_blank" className={textLink}>refund policy</Link></>} checked={c.okTerms} aria-invalid={!!errors.terms || undefined} onChange={(e) => c.setOkTerms(e.target.checked)} />{err('terms')}</div></div></Card>
          <Card as="section"><h2 className="text-2xl">Pay</h2><details className="mt-3 rounded-[14px] bg-mist px-4"><summary className="min-h-12 content-center font-semibold text-forest">I have a discount code</summary><div className="flex items-end gap-2 pb-1"><Input label="Discount code" value={code} onChange={(e) => setCode(e.target.value)} className="flex-1" /><Button variant="secondary" size="sm" className="min-h-11!" onClick={() => c.applyCode(code)} disabled={!code.trim()}>Apply</Button></div><p role="status" className={cx('min-h-6 pb-3 text-sm', c.coupon ? 'text-forest' : 'text-danger')}>{c.couponMsg}</p></details>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">{(['Khalti', 'eSewa'] as const).map((m) => <Button key={m} size="lg" disabled={!!c.busy} onClick={() => pay(m)}>{c.busy === m ? 'One moment' : `Pay with ${m}`}</Button>)}<Button size="lg" variant="secondary" className="sm:col-span-2" disabled={!!c.busy} onClick={() => pay('Bank transfer')}>{c.busy === 'Bank transfer' ? 'One moment' : 'Pay by bank transfer'}</Button></div><p className="mt-4 text-sm text-muted">A person checks each bank transfer, so delivery is not instant. Visa and Mastercard are not available yet.</p></Card>
        </form>
      </div></Page>
  );
}
