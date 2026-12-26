'use client';
import Link from 'next/link';
import { useState } from 'react';
import { coverTrip, dayMonth, destinationBySlug, planById, planTitle, plansFor } from '@simrayu/mock-data';
import { CoverageFlags, planFacts } from './bits';
import { DayPicker, TripSheet } from './calendar';
import { ButtonLink, Rows, cx, textLink } from './kit';
import { useStore } from '@/lib/store';
import { covers, installDay, nDays, perDay, useTrips } from '@/lib/trip';

/** Choosing a plan paints the days it covers. */
export function PlaceView({ slug, planId }: { slug: string; planId?: string }) {
  const d = destinationBySlug(slug)!, list = plansFor(slug), { trip, days, setTrip } = useTrips(), { money, currency } = useStore();
  const [pick, setPick] = useState(planId), [edit, setEdit] = useState(false);
  const best = trip ? coverTrip(slug, days).plan : list.find((x) => x.featured)!, p = planById(pick ?? best.id)!, c = covers(p, days);
  return (
    <div className="bg-mint"><div className="mx-auto grid max-w-[1240px] items-start gap-x-14 gap-y-6 px-4 py-8 sm:px-8 sm:py-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="lg:col-span-2"><h1 className="text-5xl leading-none sm:text-7xl">{d.name}</h1>{d.covers && <details className="mt-3"><summary className="min-h-10 content-center font-semibold text-forest">Works in {d.covers.length} countries</summary><div className="py-2"><CoverageFlags d={d} /></div></details>}</div>
      <section aria-label="Your days" className="min-w-0 lg:sticky lg:top-24">
        {trip && !edit ? <><div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4"><p className="font-display text-xl font-bold text-pine sm:text-2xl">{dayMonth(trip.from)} to {dayMonth(trip.to)}, {nDays(days)}</p><button type="button" className={`${textLink} min-h-9`} onClick={() => setEdit(true)}>Change dates</button></div>
          <TripSheet trip={trip} lasts={p.days} install={installDay(p, trip)} />
          <p role="status" className={cx('mt-3 text-lg font-semibold', c.bare ? 'text-danger' : 'text-pine')}>{planTitle(p)}, {p.days} days: {c.bare ? `your last ${nDays(c.bare)} would have no data` : c.say.toLowerCase()}</p></>
          : <><p className="mb-3 text-lg text-pine">Mark your days to see which plans last.</p><DayPicker trip={trip} onDone={(t) => { setTrip(t); setEdit(false); }} /></>}
      </section>
      <section className="min-w-0 bg-white p-4 sm:p-7"><fieldset><legend className="font-display text-2xl font-extrabold text-pine">Choose a plan</legend>
        <div className="mt-3 border-t-2 border-pine">{list.map((x) => { const cv = covers(x, days), pd = trip && perDay(x, days); return <label key={x.id} className="grid min-h-16 cursor-pointer grid-cols-[22px_1fr_auto] items-center gap-3 border-b border-pine/25 px-2 py-2 has-checked:bg-lime hover:bg-mist has-checked:hover:bg-lime"><input type="radio" name="plan" value={x.id} checked={p.id === x.id} onChange={() => setPick(x.id)} className="size-5 accent-pine" /><span className="leading-snug"><strong className="font-display text-xl text-pine">{planTitle(x)}{x.voiceMin && ' with calls'}</strong><span className="block text-[15px] text-pine">{x.days} days{pd && `, ${pd}`}</span>{trip && <span className={cx('block text-[15px] font-semibold', cv.bare && p.id !== x.id ? 'text-danger' : 'text-pine')}>{cv.say}{x.id === best.id && !cv.bare && ', lowest price'}</span>}</span><span className="tnum text-right font-semibold text-pine">{money(x.price)}</span></label>; })}</div></fieldset>
        <div className="mt-6 flex flex-wrap items-end justify-between gap-4"><div><p className="text-muted">Total</p><p className="tnum font-display text-4xl leading-none font-extrabold text-pine">{money(p.price)}</p></div><ButtonLink href={`/checkout/${p.id}`} size="lg" className="max-sm:w-full">Buy this eSIM</ButtonLink></div>
        <p className="mt-3 text-[15px] text-muted">Tax and fees included.{currency === 'USD' && ' Khalti, eSewa and bank transfer charge in NPR.'}{p.activation === 'installation' && ' This plan’s days start when you install it, so wait until the day you leave.'}</p>
        <details className="mt-4 border-y border-pine/25" open={!!planId}><summary className="min-h-13 content-center font-semibold text-forest">What’s in this plan</summary><Rows className="pb-3" items={planFacts(p)} /></details>
        <p className="mt-4 text-[15px] text-muted">You get your money back if we can’t deliver. After delivery, ask within 30 days and before using any data. <Link href="/policies/refunds" className={textLink}>Refund policy</Link></p>
      </section>
    </div></div>
  );
}
