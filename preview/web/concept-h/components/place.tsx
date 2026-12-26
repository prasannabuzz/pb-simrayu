'use client';
import Link from 'next/link';
import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { destinationBySlug, destinations, planById, planTitle, plansFor, type Plan } from '@simrayu/mock-data';
import { CoverageFlags, Photo, planFacts } from './bits';
import { Banner, Currency, wrap } from './chrome';
import { PlaceCard } from './places';
import { ButtonLink, Card, Rows, Segmented, cx, textLink } from './kit';
import { useStore } from '@/lib/store';

const fits: Record<string, [string, (p: Plan) => boolean]> = { all: ['All', () => true], s: ['1 GB', (p) => p.dataGb === 1], m: ['3 GB', (p) => p.dataGb === 3], l: ['5 GB or more', (p) => p.dataGb === null || p.dataGb >= 5], long: ['30 days', (p) => p.days >= 30], calls: ['With calls', (p) => p.voiceMin !== null] };
/** Every plan as a wide row. Tapping one opens its own page. */
export function PlaceView({ slug }: { slug: string }) {
  const d = destinationBySlug(slug)!, all = plansFor(slug), { money, currency } = useStore(), [f, setF] = useState('all');
  const list = all.filter(fits[f]![1]), wider = destinations.filter((r) => r.covers && d.code && r.covers.includes(d.code));
  return (
    <div className={`${wrap} pt-6 pb-20`}><Banner d={d} title={d.name} sub={d.note} back={['/destinations', 'All destinations']}><p className="mt-5 w-fit rounded-full bg-white/15 px-4 py-2 text-[15px] backdrop-blur-sm">Install on Wi-Fi before you leave</p></Banner>
      {d.covers && <Card as="section" className="mt-5"><h2 className="mb-2 text-xl">Works in {d.covers.length} countries</h2><CoverageFlags d={d} /></Card>}
      <div className="mt-7"><Segmented scroll label="Show plans" value={f} onChange={setF} options={Object.entries(fits).filter(([, [, t]]) => all.some(t)).map(([value, [label]]) => ({ value, label }))} /></div>
      <div className="mt-6 mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl sm:text-3xl"><span role="status">{list.length} {list.length === 1 ? 'plan' : 'plans'} for {d.name}</span></h2><Currency className="xl:hidden" /></div>
      <ul className="grid gap-3 lg:grid-cols-2 lg:gap-4">{list.map((p) => <li key={p.id}><Link href={`/plans/${p.id}`} aria-label={`${planTitle(p)}${p.voiceMin ? ' with calls' : ''}, ${p.days} days, ${money(p.price)}`} className="group flex items-center gap-4 rounded-card bg-white p-3 pr-4 text-pine shadow-soft hover:shadow-[0_0_0_2px_var(--color-pine)] sm:gap-5 sm:pr-5"><span className={cx('grid size-20 shrink-0 place-content-center rounded-[18px] text-center leading-none sm:size-24', p.dataGb === null ? 'bg-pine text-white' : p.dataGb >= 10 ? 'bg-lime' : 'bg-mint')}><strong className={cx('font-display font-bold', p.dataGb === null ? 'text-[15px] sm:text-[17px]' : 'text-4xl sm:text-5xl')}>{p.dataGb ?? 'Unlimited'}</strong>{p.dataGb !== null && <span className="mt-1 font-semibold">GB</span>}</span><span className="min-w-0 flex-1"><strong className="block font-display text-xl font-semibold">{p.days} days</strong><span className="text-[15px] text-muted">{p.voiceMin ? `${p.voiceMin} minutes, ${p.sms} texts` : 'Data only'}</span></span><span className="tnum font-display text-lg font-bold whitespace-nowrap sm:text-2xl">{money(p.price)}</span><ChevronRight aria-hidden className="shrink-0 max-sm:hidden" /></Link></li>)}</ul>
      <p className="mt-4 text-[15px] text-muted">Tax and fees included.{currency === 'USD' && ' Khalti, eSewa and bank transfer charge in NPR.'} <Link href={`/compare?place=${slug}`} className={textLink}>Compare in a table</Link></p>
      {wider.length > 0 && <section className="pt-16"><h2 className="text-3xl sm:text-4xl">Going further than {d.name}?</h2><p className="mt-2 text-lg text-muted">These eSIMs work here and in other countries.</p><ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{wider.map((r) => <PlaceCard key={r.slug} d={r} />)}</ul></section>}
    </div>
  );
}
export function PlanView({ id }: { id: string }) {
  const p = planById(id)!, d = destinationBySlug(p.destination)!, { money, currency } = useStore();
  return (
    <div className={`${wrap} grid items-start gap-6 pt-6 pb-20 lg:grid-cols-[1fr_1.1fr] lg:gap-10 lg:pt-10`}><div className="relative overflow-hidden rounded-[28px] sm:rounded-[36px] lg:sticky lg:top-28"><Photo d={d} large eager className="h-56 w-full sm:h-80 lg:h-[min(640px,calc(100svh-9rem))]" /></div>
      <div><Link href={`/destinations/${d.slug}`} className={`${textLink} inline-flex min-h-9 items-center`}>All {d.name} plans</Link><h1 className="mt-1 text-4xl sm:text-6xl">{p.name}</h1><p className="mt-2 text-xl text-pine">{p.days} days{d.covers && ` in ${d.covers.length} countries`}</p>
        <Card className="mt-6"><div className="flex flex-wrap items-center justify-between gap-4"><p className="tnum font-display text-4xl font-bold text-pine">{money(p.price)}</p><ButtonLink href={`/checkout/${p.id}`} size="lg" className="max-sm:w-full">Buy this eSIM</ButtonLink></div><p className="mt-3 text-[15px] text-muted">Tax and fees included.{currency === 'USD' && ' Khalti, eSewa and bank transfer charge in NPR.'}{p.activation === 'installation' && ' This plan’s days start when you install it, so wait until the day you leave.'}</p><Rows className="mt-4 border-t border-mint" items={planFacts(p)} /></Card>
        <p className="mt-5 text-muted">Not sure about your phone? <Link href="/devices" className={textLink}>Check it first</Link>. You get your money back if we can’t deliver. After delivery, ask within 30 days and before using any data. <Link href="/policies/refunds" className={textLink}>Refund policy</Link></p></div></div>
  );
}
