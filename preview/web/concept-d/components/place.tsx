'use client';
import Link from 'next/link';
import { useState } from 'react';
import { destinationBySlug, destinations, planTitle, plansFor } from '@simrayu/mock-data';
import { photoOf } from '@/lib/photos';
import { Currency } from './chrome';
import { ButtonLink, Rows, cx, textLink } from './kit';
import { CoverageFlags, WindowLink, activation, codesOf, opening, yesNo } from './place-bits';
import { PlaneWindow } from './window';
import { useStore } from '@/lib/store';

/** One big window. The size you choose decides how far the blind is up; dragging the blind chooses the size. */
export function PlaceView({ slug, planId }: { slug: string; planId?: string }) {
  const d = destinationBySlug(slug)!, { money, currency } = useStore();
  const list = plansFor(slug), data = list.filter((p) => p.voiceMin === null);
  const [id, setId] = useState(planId ?? list.find((p) => p.featured)!.id);
  const p = list.find((x) => x.id === id)!;
  const drag = (o: number) => { const near = data.reduce((a, b) => (Math.abs(opening(b.dataGb) - o) < Math.abs(opening(a.dataGb) - o) ? b : a)); setId(near.id); };
  const wider = destinations.filter((r) => r.covers && d.code && r.covers.includes(d.code));
  const wrap = 'mx-auto max-w-[1240px] px-4 sm:px-8';
  return (
    <>
      <section className="bg-mint"><div className={`${wrap} grid grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] items-center gap-x-5 gap-y-7 pt-6 pb-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:grid-rows-[auto_1fr] lg:items-start lg:gap-x-16 lg:gap-y-8 lg:pt-12 lg:pb-20`}>
        <div className="lg:sticky lg:top-24 lg:row-span-2"><PlaneWindow codes={codesOf(d)} open={opening(p.dataGb)} onOpen={drag} eager className="mx-auto w-full max-w-[260px] lg:w-[min(100%,calc((100svh-14rem)*0.72))] lg:max-w-none" /><p className="mt-3 text-center text-sm text-pine max-lg:hidden">{d.code ? photoOf(d.code).place : 'More data, more of the view'}</p></div>
        <div className="min-w-0"><h1 className="text-[clamp(1.75rem,9vw,3rem)] leading-none break-words sm:text-7xl">{d.name}</h1><p className="mt-3 text-pine sm:text-lg">{d.note}</p>{d.code && <p className="mt-3 text-sm text-pine lg:hidden">View: {photoOf(d.code).place}</p>}</div>
        <div className="max-lg:col-span-2">
          <div className="mb-3 flex items-end justify-between gap-4"><h2 id="size" className="text-2xl">How much data?</h2><Currency className="bg-white! lg:hidden" /></div>
          <div role="radiogroup" aria-labelledby="size" className="grid grid-cols-2 gap-2 sm:grid-cols-3">{list.map((x) => <label key={x.id} className={cx('flex cursor-pointer flex-col rounded-[16px] border-2 px-4 py-3 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-emerald', x.id === id ? 'border-pine bg-pine text-white' : 'border-white bg-white text-pine hover:border-emerald')}><input type="radio" name="size" className="sr-only" checked={x.id === id} onChange={() => setId(x.id)} aria-label={`${planTitle(x)}${x.voiceMin ? ' with calls' : ''}, ${x.days} days, ${money(x.price)}`} /><span className="font-display text-2xl leading-tight font-extrabold">{planTitle(x)}</span><span className="text-[15px]">{x.voiceMin && 'with calls, '}{x.days} days</span><span className="tnum mt-1 font-semibold">{money(x.price)}</span></label>)}</div>
          <div className="mt-5 rounded-card bg-white p-5 sm:p-6"><div className="flex flex-wrap items-center justify-between gap-4" aria-live="polite"><div><p className="font-semibold text-pine">{p.name}, {p.days} days</p><p className="tnum font-display text-4xl font-extrabold text-pine">{money(p.price)}</p></div><ButtonLink href={`/checkout/${p.id}`} size="lg" className="max-sm:w-full">Buy this eSIM</ButtonLink></div><p className="mt-3 text-sm text-muted">Final price, tax and fees included.{currency === 'USD' && ' Khalti, eSewa and bank transfer charge in NPR.'}</p>
            <Rows className="mt-3" items={[['Network', `${p.network}, ${p.tech === '4G/5G' ? '4G, and 5G where available' : '4G'}`], ['Days start', activation(p)], ['Calls and texts', p.voiceMin === null ? 'Data only' : `${p.voiceMin} minutes, ${p.sms} texts`], ['Hotspot', yesNo(p.hotspot)], ['Add data later', p.topUp ? 'Yes' : 'No'], ...(p.fairUse ? [['Fair use', p.fairUse] as [string, string]] : []), ['Supplier', p.supplier]]} /></div>
          <p className="mt-4"><Link href={`/compare?place=${slug}`} className={textLink}>Compare sizes in a table</Link></p>
        </div>
      </div></section>
      <section className={`${wrap} pt-16`}><h2 className="text-3xl sm:text-4xl">Before you buy</h2><dl className="mt-6 grid gap-8 md:grid-cols-3">{[
        ['Your phone', <>It needs eSIM and must not be locked to a carrier. <Link href="/devices" className={textLink}>Check your phone</Link></>],
        ['When to install', 'On Wi-Fi before you leave. Each plan says when its days start. If they start on installation, wait until just before you travel.'],
        ['Refunds', <>You get your money back if we can’t deliver. After delivery, ask within 30 days and before using any data. <Link href="/policies/refunds" className={textLink}>Refund policy</Link></>],
      ].map(([t, b], i) => <div key={i}><dt className="font-display text-xl font-bold text-pine">{t}</dt><dd className="mt-1 text-muted">{b}</dd></div>)}</dl></section>
      {d.covers && <section className={`${wrap} pt-16`}><h2 className="mb-5 text-3xl sm:text-4xl">Works in {d.covers.length} countries</h2><CoverageFlags d={d} /></section>}
      {wider.length > 0 && <section className={`${wrap} pt-16`}><h2 className="text-3xl sm:text-4xl">Going further than {d.name}?</h2><p className="mt-2 text-lg text-muted">These eSIMs work here and in other countries.</p><ul className="mt-7 grid max-w-2xl grid-cols-2 gap-5 sm:grid-cols-3 sm:gap-8">{wider.map((r) => <li key={r.slug}><WindowLink d={r} /></li>)}</ul></section>}
      <div className="h-20" />
    </>
  );
}
