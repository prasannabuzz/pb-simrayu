'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Signal, Smartphone } from 'lucide-react';
import { destinationBySlug, destinations, planById, planTitle, plansFor, type Plan } from '@simrayu/mock-data';
import { CoverageFlags, PlaceMark, planFacts } from './bits';
import { Crumbs, Currency } from './chrome';
import { PlaceRow } from './places';
import { ButtonLink, Card, Lines, Rows, Segmented, textLink } from './kit';
import { Scene } from './scene';
import { useStore } from '@/lib/store';

const typeOf = (p: Plan) => (p.voiceMin ? 'calls' : p.dataGb === null ? 'unlimited' : 'fixed');
/** An illustrated card for the place, then its packages, grouped by how long they last. */
export function PlaceView({ slug, planId }: { slug: string; planId?: string }) {
  const d = destinationBySlug(slug)!, list = plansFor(slug), { money, currency } = useStore();
  const [id, setId] = useState(planId ?? list.find((x) => x.featured)!.id), p = planById(id)!, type = typeOf(p);
  const jump = (t: string) => { const l = list.filter((x) => typeOf(x) === t); setId((l.find((x) => x.featured) ?? l[0]!).id); };
  const shown = list.filter((x) => typeOf(x) === type), lengths = [...new Set(shown.map((x) => x.days))], wider = destinations.filter((r) => r.covers && d.code && r.covers.includes(d.code));
  const kind = { country: 'Local eSIMs', region: 'Regional eSIMs', global: 'Global eSIMs' }[d.kind];
  return (
    <div className="mx-auto max-w-[840px] px-4 pt-8 sm:px-8 sm:pt-10">
      <h1 className="text-4xl sm:text-5xl">{d.name} eSIMs</h1><div className="mt-2 mb-3"><Crumbs items={[['eSIM store', '/destinations'], [kind, `/destinations?type=${d.kind}`], [d.name]]} /></div>
      <div className="overflow-hidden rounded-[24px] bg-white shadow-soft"><Scene place={d.code ?? d.slug} className="h-44 sm:h-72" />
        <div className="relative -mt-6 rounded-t-[24px] bg-white p-5 sm:p-8"><div className="flex items-center gap-3 border-b border-pine/20 pb-4"><PlaceMark d={d} size={44} /><p className="font-display text-2xl font-bold text-pine">{d.name}</p></div>
          <p className="mt-4 text-lg">{d.note}</p><p className="mt-3 flex items-center gap-2.5"><Signal size={20} aria-hidden className="shrink-0 text-forest" /><span><strong>{p.network}</strong>, {p.tech === '4G/5G' ? '4G, and 5G where available' : '4G'}</span></p>
          {d.covers && <details className="mt-3"><summary className="min-h-10 content-center font-semibold text-forest">Works in {d.covers.length} countries</summary><div className="pt-2"><CoverageFlags d={d} /></div></details>}
          <ButtonLink href="/devices" size="sm" className="mt-5 max-sm:w-full"><Smartphone size={18} aria-hidden />Check your phone</ButtonLink></div></div>

      <Card as="section" className="mt-7"><h2 className="sr-only">Packages</h2>
        <Lines label="Package type" value={type === 'calls' ? 'calls' : 'data'} onChange={(v) => jump(v === 'calls' ? 'calls' : 'fixed')} options={[{ value: 'data', label: 'Data' }, ...(list.some((x) => x.voiceMin) ? [{ value: 'calls' as const, label: 'Data, calls and texts' }] : [])]} />
        {type !== 'calls' && <div className="mt-4"><Segmented label="Data" value={type} onChange={jump} options={[{ value: 'fixed', label: 'Fixed data' }, { value: 'unlimited', label: 'Unlimited' }]} /></div>}
        <fieldset className="mt-6"><legend className="flex w-full items-center font-display text-xl font-bold text-pine">Choose your package</legend>{lengths.map((n) => <div key={n} className="mt-4"><h3 className="mb-2 text-base font-semibold tracking-normal">{n} days</h3><div className="grid gap-2.5">{shown.filter((x) => x.days === n).map((x) => (
          <label key={x.id} className="flex min-h-15 cursor-pointer items-center gap-4 rounded-[14px] bg-white px-4 py-2 shadow-[0_0_0_1px_rgb(0_53_34/0.16),0_3px_10px_rgb(0_53_34/0.07)] hover:bg-mist has-checked:bg-mint has-checked:shadow-[0_0_0_2.5px_var(--color-pine)] has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-4 has-[:focus-visible]:outline-emerald"><input type="radio" name="plan" value={x.id} checked={x.id === id} onChange={() => setId(x.id)} aria-label={`${planTitle(x)}${x.voiceMin ? ' with calls' : ''}, ${x.days} days, ${money(x.price)}`} className="size-5 shrink-0 accent-pine" /><span className="flex-1"><strong className="font-display text-xl text-pine">{planTitle(x)}</strong>{x.voiceMin && <span className="block text-[15px] text-pine">{x.voiceMin} minutes, {x.sms} texts</span>}</span><span className="tnum font-display text-xl font-bold text-pine">{money(x.price)}</span></label>))}</div></div>)}</fieldset>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3"><p className="text-[15px] text-muted">Tax and fees included.{currency === 'USD' && ' Khalti, eSewa and bank transfer charge in NPR.'}</p><Currency /></div>
      </Card>

      <Card as="section" className="mt-7"><h2 className="text-2xl">About this package</h2><Rows className="mt-3" items={planFacts(p)} />{p.activation === 'installation' && <p className="mt-3 font-semibold text-pine">This plan’s days start when you install it, so wait until the day you leave.</p>}<p className="mt-4 text-[15px] text-muted">You get your money back if we can’t deliver. After delivery, ask within 30 days and before using any data. <Link href="/policies/refunds" className={textLink}>Refund policy</Link></p></Card>
      {wider.length > 0 && <section className="mt-12"><h2 className="text-3xl">Visiting more than {d.name}?</h2><p className="mt-1 text-lg text-muted">These eSIMs work here and in other countries.</p><ul className="mt-5 grid gap-3 sm:grid-cols-2">{wider.map((r) => <PlaceRow key={r.slug} d={r} />)}</ul></section>}
      <section aria-label="Your package" className="sticky bottom-0 z-20 -mx-4 mt-12 flex items-center justify-between gap-4 bg-white px-4 py-3.5 shadow-[0_-6px_20px_rgb(0_53_34/0.13)] sm:mx-0 sm:mb-6 sm:rounded-[20px] sm:px-6 sm:bottom-4"><div aria-live="polite" className="min-w-0"><p className="truncate text-[15px] text-pine">{p.name}, {p.days} days</p><p className="tnum font-display text-2xl leading-tight font-extrabold text-pine">{money(p.price)}</p></div><ButtonLink href={`/checkout/${p.id}`} size="lg" className="shrink-0 whitespace-nowrap max-sm:px-5!">Buy this eSIM</ButtonLink></section>
    </div>
  );
}
