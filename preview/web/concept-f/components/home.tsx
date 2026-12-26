'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { coverTrip, destinations, dayMonth, planTitle } from '@simrayu/mock-data';
import { PlaceSearch } from './bits';
import { DayPicker, TripSheet } from './calendar';
import { DeviceCheck } from './device';
import { Flag, cx, textLink } from './kit';
import { faqs } from '@/lib/content';
import { useStore } from '@/lib/store';
import { nDays, useTrips } from '@/lib/trip';

const popular = destinations.filter((d) => d.kind === 'country' && d.popular).sort((a, b) => a.popular! - b.popular!).slice(0, 6);
const steps = [['The day before', 'Install the eSIM on home Wi-Fi. Your Nepali SIM stays in the phone.'], ['The day you leave', 'Turn off data roaming on your Nepali SIM.'], ['When you land', 'Choose the eSIM for mobile data and switch on its roaming.']];
export function Faqs({ items }: { items: typeof faqs }) {
  return <div className="border-t-2 border-pine">{items.map((f) => <details key={f.q} className="border-b border-pine/25"><summary className="min-h-14 content-center text-lg font-semibold text-pine">{f.q}</summary><p className="pb-5 text-muted">{f.a}</p></details>)}</div>;
}
export function Home() {
  const { trip, days, setTrip } = useTrips(), { money } = useStore(), router = useRouter();
  const [edit, setEdit] = useState(false), head = useRef<HTMLHeadingElement>(null);
  const wrap = 'mx-auto max-w-[1240px] px-4 sm:px-8', packed = !!trip && !edit;
  return (
    <>
      <section className="bg-mint"><div className={`${wrap} grid items-start gap-x-14 gap-y-7 py-8 sm:py-14 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.5fr)]`}>
        <div className="contents lg:block">
          <div><h1 ref={head} tabIndex={-1} className="text-[42px] leading-[0.95] outline-none sm:text-7xl">{trip ? `${nDays(days)} away. Where to?` : 'Which days are you away?'}</h1>
            {!trip && <p className="mt-4 max-w-md text-lg text-pine">Mark them on the calendar. We’ll show the eSIM plans that last the whole trip.</p>}</div>
          {trip && <div className="order-3 lg:mt-7"><PlaceSearch className="rounded-card" onPick={(d) => router.push(`/destinations/${d.slug}`)} />
            <ul className="mt-4 border-t-2 border-pine">{popular.map((d) => { const c = coverTrip(d.slug, days); return <li key={d.slug}><Link href={`/destinations/${d.slug}`} className="flex min-h-14 items-center gap-3 border-b border-pine/25 px-1 hover:bg-white"><Flag code={d.code!} size={26} /><span className="flex-1 leading-tight"><strong className="block text-pine">{d.name}</strong><span className="text-sm text-pine">{planTitle(c.plan)}, {c.plan.days} days</span></span><span className="tnum font-semibold text-pine">{money(c.plan.price)}</span></Link></li>; })}</ul>
            <p className="mt-4"><Link href="/destinations" className={textLink}>See every place</Link></p></div>}
        </div>
        <div className="min-w-0">
          {packed && <div className="lg:hidden"><TripSheet trip={trip} small /><button type="button" className={`${textLink} mt-2 min-h-10`} onClick={() => setEdit(true)}>Change dates</button></div>}
          <div className={cx(packed && 'max-lg:hidden')}><DayPicker key={trip ? 'set' : 'new'} two trip={trip} onDone={(t) => { setTrip(t); setEdit(false); if (innerWidth < 1024) requestAnimationFrame(() => { head.current?.focus({ preventScroll: true }); scrollTo({ top: 0, behavior: 'instant' }); }); }} /></div>
        </div>
      </div></section>
      <section className={`${wrap} pt-20 sm:pt-28`}><h2 className="text-4xl sm:text-5xl">Your three days</h2><ol className="mt-8 grid border-t-2 border-l border-pine/25 border-t-pine md:grid-cols-3">{steps.map(([t, b], i) => <li key={t} className={cx('border-r border-b border-pine/25 p-6', i === 1 && 'bg-mint', i === 2 && 'bg-lime')}><h3 className="text-2xl">{t}</h3><p className="mt-2 text-lg text-pine">{b}</p></li>)}</ol><p className="mt-5"><Link href="/help/install" className={textLink}>Read the install guide</Link></p></section>
      <section className={`${wrap} pt-20 sm:pt-28`}><div className="grid gap-8 border-2 border-pine bg-mint p-6 sm:p-12 lg:grid-cols-2 lg:gap-16"><div><h2 className="text-4xl sm:text-5xl">Will your phone take an eSIM?</h2><p className="mt-4 text-lg text-pine">Check before you pay. Most recent phones do.</p></div><DeviceCheck /></div></section>
      <section className={`${wrap} grid gap-x-16 gap-y-8 py-20 sm:py-28 lg:grid-cols-[1fr_1.5fr]`}><div><h2 className="text-4xl sm:text-5xl">Questions people ask</h2><p className="mt-4 text-lg text-muted">Need a person? <Link href="/contact" className={textLink}>Contact us</Link></p></div><Faqs items={faqs.slice(0, 5)} /></section>
    </>
  );
}
/** One line with the dates in use, or a way to add them. */
export function TripLine() {
  const { trip, days } = useTrips();
  return trip ? <p className="text-lg text-pine">For {nDays(days)}, {dayMonth(trip.from)} to {dayMonth(trip.to)}. <Link href="/" className={textLink}>Change dates</Link></p> : <p className="text-lg text-pine"><Link href="/" className={textLink}>Mark your dates</Link> to see the price for your whole trip.</p>;
}
