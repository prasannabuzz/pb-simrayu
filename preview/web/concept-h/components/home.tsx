'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { ArrowRight, BadgeCheck, ChevronLeft, ChevronRight, CirclePlus, FileText, Plus, ReceiptText, Smartphone, TicketCheck, Undo2, Wallet } from 'lucide-react';
import { countryByCode, destinations, fromPrice, planTitle, plansFor } from '@simrayu/mock-data';
import { Photo, PlaceSearch } from './bits';
import { wrap } from './chrome';
import { Fan, round } from './fan';
import { ButtonLink, Flag, Segmented, cx, textLink } from './kit';
import { faqs } from '@/lib/content';
import { useStore } from '@/lib/store';

const popular = destinations.filter((d) => d.kind === 'country' && d.popular).sort((a, b) => a.popular! - b.popular!);
const wide = destinations.filter((d) => d.covers);
const base = process.env.NEXT_PUBLIC_BASE ?? '';
const quick = [['/destinations', 'Buy a travel eSIM', 'Choose a place and a size', TicketCheck], ['/track', 'Add data', 'Open your order, then top up', CirclePlus], ['/devices', 'Check your phone', 'See if it takes an eSIM', Smartphone], ['/help/install', 'Installation guide', 'Steps for iPhone and Android', FileText]] as const;
const clear = [[Smartphone, 'Will your phone work?', 'Check the model before you pay. Most recent phones take an eSIM.', '/devices', 'Check your phone'], [ReceiptText, 'What will it cost?', 'The price you see includes tax and fees. You’re charged in rupees.', '/policies/payments', 'How payment works'], [BadgeCheck, 'When do the days start?', 'Each plan says so. Most start when you first connect abroad.', '/help/install', 'When to install'], [Undo2, 'What if it goes wrong?', 'You get your money back if we can’t deliver your eSIM.', '/policies/refunds', 'Refund policy']] as const;
export function Faqs({ items }: { items: typeof faqs }) {
  return <div className="grid gap-2.5">{items.map((f) => <details key={f.q} className="group rounded-[20px] bg-white px-5 shadow-soft sm:px-7"><summary className="flex min-h-16 list-none items-center justify-between gap-4 py-3 text-lg font-semibold text-pine [&::-webkit-details-marker]:hidden">{f.q}<Plus size={22} aria-hidden className="shrink-0 transition-transform group-open:rotate-45" /></summary><p className="pb-5 text-muted">{f.a}</p></details>)}</div>;
}
export function Home() {
  const router = useRouter(), { money, currency } = useStore(), row = useRef<HTMLUListElement>(null), [w, setW] = useState(wide[0]!.slug);
  const slide = (k: number) => row.current?.scrollBy({ left: k * row.current.clientWidth * 0.8, behavior: 'smooth' });
  const five = (slug: string) => plansFor(slug).find((p) => p.featured)!, r = wide.find((x) => x.slug === w)!, one = five(w), apart = r.covers!.map((c) => five(countryByCode(c)!.slug).price).reduce((a, b) => ({ NPR: a.NPR + b.NPR, USD: a.USD + b.USD }));
  return (
    <>
      <section className="relative isolate -mt-[84px] overflow-x-clip pt-[122px] text-center sm:pt-[140px]"><img src={`${base}/mountains.webp`} alt="" width={2400} height={1500} fetchPriority="high" className="absolute inset-0 -z-10 h-full w-full object-cover object-[72%_60%] sm:object-center" />
        <div className="px-4"><h1 className="mx-auto max-w-4xl text-[44px] leading-[0.98] sm:text-7xl lg:text-[84px]">Land anywhere, <span className="block text-forest">already connected.</span></h1><p className="mx-auto mt-4 max-w-xl text-lg text-pine sm:text-xl">Choose a travel eSIM at home in Nepal, pay in rupees, and go online when you arrive.</p>
          <div className="relative z-30 mx-auto mt-7 max-w-[760px]"><PlaceSearch onPick={(d) => router.push(`/destinations/${d.slug}`)} onEmpty={() => router.push('/destinations')} /></div>
          <ul className="row-scroll relative z-20 -mx-4 mt-5 flex gap-2 overflow-x-auto px-4 py-1 sm:flex-wrap sm:justify-center">{popular.slice(0, 5).map((d) => <li key={d.slug} className="shrink-0"><Link href={`/destinations/${d.slug}`} className="flex min-h-11 items-center gap-2 rounded-full bg-white/85 px-4 font-semibold text-pine hover:bg-white"><Flag code={d.code!} size={22} />{d.name}</Link></li>)}</ul></div>
        <div className="mt-7 pb-20 sm:mt-9 sm:pb-24"><Fan list={popular.slice(0, 7)} /></div></section>
      <section aria-label="Start here" className="relative -mt-9 rounded-t-[36px] bg-mist pt-8 sm:pt-12"><ul className={`${wrap} grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4`}>{quick.map(([h, t, b, I]) => <li key={h}><Link href={h} className="flex h-full flex-col gap-3 rounded-card bg-white p-5 text-pine shadow-soft hover:bg-mint sm:p-6"><I size={30} aria-hidden strokeWidth={1.8} /><span><strong className="block font-display text-lg leading-tight font-semibold sm:text-xl">{t}</strong><span className="mt-1 block text-[15px] text-muted">{b}</span></span></Link></li>)}</ul></section>

      <section className={`${wrap} pt-20 sm:pt-28`}><div className="mb-7 flex items-end justify-between gap-5"><h2 className="text-4xl sm:text-5xl">Popular from Nepal</h2><div className="flex gap-2 max-sm:hidden"><button type="button" aria-label="Scroll back" className={round} onClick={() => slide(-1)}><ChevronLeft aria-hidden /></button><button type="button" aria-label="Scroll on" className={round} onClick={() => slide(1)}><ChevronRight aria-hidden /></button></div></div>
        <ul ref={row} className="row-scroll -mx-4 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pb-3 sm:mx-0 sm:scroll-px-0 sm:gap-5 sm:px-0">{popular.map((d) => { const p = plansFor(d.slug)[0]!; return <li key={d.slug} className="w-[74vw] max-w-[295px] shrink-0 snap-start"><Link href={`/destinations/${d.slug}`} className="group relative block overflow-hidden rounded-[28px]"><Photo d={d} large className="h-[420px] w-full transition-transform duration-500 group-hover:scale-104" /><span className="absolute inset-x-0 bottom-0 block bg-gradient-to-t from-pine via-pine/85 to-transparent p-6 pt-28 text-white"><strong className="block font-display text-3xl leading-tight font-bold">{d.name}</strong><span className="mt-1 block">{planTitle(p)}, {p.days} days</span><span className="mt-3 flex items-center justify-between gap-2"><span className="tnum font-display text-xl font-semibold">{money(fromPrice(d.slug))}</span><span className="rounded-full bg-white px-4 py-2 text-[15px] font-semibold text-pine group-hover:bg-lime">View plans</span></span></span></Link></li>; })}</ul></section>

      <section className={`${wrap} pt-20 sm:pt-28`}><div className="on-dark deep grid overflow-hidden rounded-[32px] text-white lg:grid-cols-[1.25fr_1fr]"><div className="flex flex-col items-start justify-center p-6 sm:p-12"><h2 className="text-4xl sm:text-5xl">Crossing a border?</h2><p className="mt-3 max-w-lg text-lg">One eSIM can cover several countries, with nothing to change on the way.</p>
        <div className="mt-6"><Segmented dark label="Area" value={w} onChange={setW} options={wide.map((d) => ({ value: d.slug, label: d.name }))} /></div>
        <dl aria-live="polite" className="mt-7 grid w-full gap-3 sm:grid-cols-2"><div className="rounded-[22px] bg-lime p-5 text-pine"><dt className="font-semibold">One eSIM, {planTitle(one)} shared across {r.covers!.length} countries</dt><dd className="tnum mt-2 font-display text-3xl font-bold">{money(one.price)}</dd></div><div className="rounded-[22px] bg-white/12 p-5"><dt>{r.covers!.length} separate 5 GB eSIMs, one for each country</dt><dd className="tnum mt-2 font-display text-3xl font-bold">{money(apart)}</dd></div></dl>
        <ButtonLink href={`/destinations/${w}`} variant="lime" size="lg" className="mt-7 max-sm:w-full">See {r.name} plans<ArrowRight size={20} aria-hidden /></ButtonLink></div>
        <div aria-hidden className="grid min-h-60 grid-cols-2 gap-1.5 max-lg:order-first max-lg:h-52">{r.covers!.slice(0, 4).map((c) => <Photo key={c} d={countryByCode(c)!} className={cx('h-full min-h-0 w-full', r.covers!.length === 2 && 'row-span-2')} />)}</div></div></section>

      <section className={`${wrap} pt-20 sm:pt-28`}><h2 className="max-w-2xl text-4xl sm:text-5xl">Clear before you pay</h2><ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{clear.map(([I, t, b, h, l]) => <li key={t} className="flex flex-col rounded-card bg-white p-6 shadow-soft"><span className="grid size-14 place-items-center rounded-full bg-lime text-pine"><I size={26} aria-hidden strokeWidth={1.9} /></span><h3 className="mt-5 text-2xl leading-tight">{t}</h3><p className="mt-2 mb-4 text-muted">{b}</p><Link href={h} className={`${textLink} mt-auto`}>{l}</Link></li>)}</ul><p className="mt-5 flex items-center gap-2.5 text-pine"><Wallet size={20} aria-hidden className="shrink-0" />Pay with Khalti, eSewa or a bank transfer.{currency === 'USD' && ' All three charge in NPR.'}</p></section>
      <section className={`${wrap} grid gap-x-16 gap-y-8 pt-20 sm:pt-28 lg:grid-cols-[1fr_1.5fr]`}><div><h2 className="text-4xl sm:text-5xl">Questions people ask</h2><p className="mt-4 text-lg text-muted">Need a person? <Link href="/contact" className={textLink}>Contact us</Link></p></div><Faqs items={faqs.slice(0, 5)} /></section>
      <section className={`${wrap} py-20 sm:py-28`}><div className="relative isolate overflow-hidden rounded-[32px] px-6 py-16 text-center sm:py-24"><img src={`${base}/mountains.webp`} alt="" width={2400} height={1500} loading="lazy" className="absolute inset-0 -z-10 size-full object-cover object-[50%_18%]" /><h2 className="mx-auto max-w-2xl text-4xl sm:text-6xl">Where will you land next?</h2><ButtonLink href="/destinations" size="lg" className="mt-7">See all destinations</ButtonLink></div></section>
    </>
  );
}
