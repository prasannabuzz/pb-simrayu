'use client';
import Link from 'next/link';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { fields, problem, useCheckout, type Field } from '@simrayu/storefront/checkout';
import { planTitle } from '@simrayu/mock-data';
import { PlaceMark } from '@/components/bits';
import { Page, Title } from '@/components/chrome';
import { Button, Check, Input, Notice, cx, textLink } from '@/components/kit';
import { Scene } from '@/components/scene';
import type { Method } from '@/lib/store';

const methods: [Method, string][] = [['Khalti', 'Wallet or mobile banking. Charged in NPR.'], ['eSewa', 'Wallet. Charged in NPR.'], ['Bank transfer', 'A person checks each transfer, so delivery is not instant.']];

/** One question at a time, each in its own card. Answered ones fold down to a line that can be changed. */
function Step({ n, at, title, done, onChange, children }: { n: number; at: number; title: string; done?: ReactNode; onChange?: () => void; children: ReactNode }) {
  const state = n === at ? 'now' : n < at ? 'done' : 'later';
  return (
    <section aria-current={state === 'now' ? 'step' : undefined} className={cx('rounded-card p-5 sm:px-8', state === 'later' ? 'bg-blush/50' : 'bg-white shadow-soft', state === 'now' && 'sm:py-8')}>
      <div className="flex items-center gap-4"><span aria-hidden className="flex h-9 shrink-0 items-end gap-1">{[14, 23, 34].map((h, i) => <span key={h} className={cx('w-2 rounded-[3px]', i <= n && state !== 'later' ? 'bg-emerald' : 'bg-blush', state === 'later' && 'bg-white!')} style={{ height: h }} />)}</span>
        <div className="min-w-0 flex-1"><h2 tabIndex={-1} id={`step-${n}`} className={cx('text-xl leading-tight outline-none sm:text-2xl', state === 'later' && 'text-stone!')}>{title}</h2>{state === 'done' && <p className="[overflow-wrap:anywhere] text-stone">{done}</p>}</div>
        {state === 'done' && <Button variant="quiet" className="px-1!" onClick={onChange} aria-label={`Change: ${title}`}>Change</Button>}</div>
      {state === 'now' && <div className="mt-6">{children}</div>}
    </section>
  );
}
export function Checkout({ id, topUpFor }: { id: string; topUpFor?: string }) {
  const c = useCheckout(id, topUpFor), { p, d, parent } = c;
  const [at, setAt] = useState(0), [method, setMethod] = useState<Method>('Khalti'), [errors, setErrors] = useState<Record<string, string>>({}), [code, setCode] = useState('');
  const moved = useRef(false);
  useEffect(() => { if (parent) setAt(1); }, [parent?.id]);
  useEffect(() => { if (moved.current) document.getElementById(`step-${at}`)?.focus(); }, [at]);
  const go = (n: number) => { moved.current = true; setErrors({}); setAt(n); };
  const fail = (er: Record<string, string>) => { setErrors(er); const bad = Object.keys(er).length > 0; if (bad) requestAnimationFrame(() => document.querySelector<HTMLElement>('main [aria-invalid="true"]')?.focus()); return bad; };
  const details = () => { const er: Record<string, string> = {}; for (const k of ['name', 'email', 'phone'] as const) { const m = k === 'phone' && parent ? '' : problem(k, c.form[k]); if (m) er[k] = m; } if (!fail(er)) go(1); };
  const pay = () => { if (!fail(c.problems())) c.pay(method); };
  const field = (k: Field) => ({ label: fields[k], value: c.form[k], error: errors[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => c.setForm({ ...c.form, [k]: e.target.value }) });
  const err = (k: string) => errors[k] && <p role="alert" className="mt-1 text-sm font-semibold text-danger">{errors[k]}</p>;
  if (c.missingParent) return <Page narrow><Title>Add data</Title><Notice tone="bad" title="We can’t find the eSIM to top up">Open your order first, then choose “Add data”.</Notice></Page>;
  return (
    <Page><h1 className="mb-7 text-4xl sm:text-5xl">{parent ? 'Add data' : 'Three quick questions'}</h1>
      <div className="grid items-start gap-5 lg:grid-cols-[1.6fr_1fr] lg:gap-6">
        <aside aria-label="Your order" className="on-dark overflow-hidden rounded-card bg-charcoal text-white lg:sticky lg:top-24 lg:order-2"><Scene place={d.code ?? d.slug} className="h-36 max-lg:hidden" /><div className="p-5 sm:p-7">
          <div className="flex items-center gap-3"><PlaceMark d={d} /><p className="flex-1 leading-tight"><strong className="block font-display text-xl">{d.name}</strong><span className="text-sand">{planTitle(p)}{p.voiceMin && ' + calls'}, {p.days} days</span></p>{!parent && <Link href={`/plans/${p.id}`} className="font-semibold underline underline-offset-4 hover:no-underline">Change</Link>}</div>
          <div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-4 border-t border-white/20 pt-4 lg:mt-6 lg:block lg:pt-6"><h2 className="text-base">You will be charged</h2><p className="tnum font-display text-3xl font-extrabold lg:text-4xl">{c.total}</p></div><p className="mt-2 text-sm text-sand">{c.priceNote} Supplied by {p.supplier}.</p></div></aside>
        <div className="grid gap-4">
          {parent && <Notice title={`Topping up order ${parent.id}`}>The new data goes to the eSIM already on your phone.</Notice>}
          <Step n={0} at={at} title="Where should we send it?" done={c.form.email} onChange={() => go(0)}>
            <form noValidate className="space-y-4" onSubmit={(e) => { e.preventDefault(); details(); }}><Input autoComplete="name" {...field('name')} /><Input type="email" autoComplete="email" hint="Your eSIM goes here, so check it twice." {...field('email')} /><Input type="tel" autoComplete="tel" {...field('phone')} /><div className="flex flex-wrap items-center gap-x-6 gap-y-3 pt-2"><Button type="submit" size="lg">Continue</Button><p className="text-stone">No account needed. <Link href="/sign-in" className={textLink}>Sign in</Link> if you have one.</p></div></form>
          </Step>
          <Step n={1} at={at} title="How would you like to pay?" done={method} onChange={() => go(1)}>
            <fieldset className="grid gap-3"><legend className="sr-only">Payment method</legend>{methods.map(([m, note]) => <label key={m} className="flex cursor-pointer items-center gap-4 rounded-[14px] px-4 py-3.5 shadow-[0_0_0_1px_rgb(30_33_38/0.2)] hover:bg-cream has-checked:bg-blush has-checked:shadow-[0_0_0_2.5px_var(--color-charcoal)] has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-4 has-[:focus-visible]:outline-charcoal"><input type="radio" name="method" className="size-5 shrink-0 accent-charcoal" checked={method === m} onChange={() => setMethod(m)} /><span><span className="block text-lg font-semibold text-charcoal">{m}</span><span className={method === m ? 'text-charcoal' : 'text-stone'}>{note}</span></span></label>)}</fieldset>
            <p className="mt-4 text-[15px] text-stone">Visa and Mastercard are not available yet. They need a bank’s approval first.</p><Button size="lg" className="mt-5" onClick={() => go(2)}>Continue</Button>
          </Step>
          <Step n={2} at={at} title="Ready to go?">
            <div className="space-y-4">
              <div><Check label={<>The phone supports eSIM and isn’t locked. <Link href="/devices" target="_blank" className={textLink}>Check it (new tab)</Link></>} checked={c.okPhone} aria-invalid={!!errors.device || undefined} onChange={(e) => c.setOkPhone(e.target.checked)} />{err('device')}</div>
              <div><Check label={<>I agree to the <Link href="/policies/terms" target="_blank" className={textLink}>terms</Link> and <Link href="/policies/refunds" target="_blank" className={textLink}>refund policy</Link></>} checked={c.okTerms} aria-invalid={!!errors.terms || undefined} onChange={(e) => c.setOkTerms(e.target.checked)} />{err('terms')}</div>
              <details className="rounded-[14px] bg-cream px-4"><summary className="min-h-12 content-center font-semibold text-rhododendron">I have a discount code</summary><div className="flex items-end gap-2 pb-1"><Input label="Discount code" value={code} onChange={(e) => setCode(e.target.value)} className="flex-1" /><Button variant="secondary" size="sm" className="min-h-11!" onClick={() => c.applyCode(code)} disabled={!code.trim()}>Apply</Button></div><p role="status" className={cx('min-h-6 pb-3 text-sm', c.coupon ? 'text-rhododendron' : 'text-danger')}>{c.couponMsg}</p></details>
              <Button size="lg" className="w-full sm:w-auto" disabled={!!c.busy} onClick={pay}>{c.busy ? 'One moment' : method === 'Bank transfer' ? 'Get bank details' : `Pay with ${method}`}</Button>
            </div>
          </Step>
        </div>
      </div>
    </Page>
  );
}
