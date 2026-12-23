'use client';
import Link from 'next/link';
import { useState } from 'react';
import { coverTrip, destinations, fromPrice, planTitle } from '@simrayu/mock-data';
import { PlaceMark } from '@/components/bits';
import { TripLine } from '@/components/home';
import { ButtonLink, Empty } from '@/components/kit';
import { useStore } from '@/lib/store';
import { useTrips } from '@/lib/trip';
/** Every place on one ruled sheet, priced for the days you marked. */
export function Places() {
  const [q, setQ] = useState(''), { days } = useTrips(), { money } = useStore();
  const list = destinations.filter((d) => d.name.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="bg-mint"><div className="mx-auto max-w-[1240px] px-4 py-10 sm:px-8 sm:py-16">
      <div className="flex flex-wrap items-end justify-between gap-5"><div><h1 className="text-5xl leading-none sm:text-7xl">Places</h1><div className="mt-4"><TripLine /></div></div><input type="search" aria-label="Find a place" placeholder="Find a place" value={q} onChange={(e) => setQ(e.target.value)} className="min-h-13 w-full rounded-card border-2 border-pine bg-white px-4 text-lg text-ink placeholder:text-muted sm:w-80" /></div>
      <p role="status" className="sr-only">{list.length} places</p>
      {list.length ? <ul className="mt-8 grid grid-cols-2 gap-px border border-pine/25 bg-pine/25 sm:grid-cols-4 lg:grid-cols-7">{list.map((d) => { const c = days ? coverTrip(d.slug, days) : null; return <li key={d.slug} className="bg-white"><Link href={`/destinations/${d.slug}`} className="flex h-full min-h-40 flex-col p-3 text-pine hover:bg-lime"><span className="flex h-9 items-center"><PlaceMark d={d} className={d.code ? '' : 'size-9'} /></span><strong className="mt-2 font-display text-lg leading-tight font-bold">{d.name}</strong><span className="mt-auto pt-3 text-sm">{c ? `${planTitle(c.plan)}, ${c.plan.days} days` : 'From'}</span><span className="tnum font-semibold">{money(c ? c.plan.price : fromPrice(d.slug))}</span></Link></li>; })}</ul>
        : <div className="mt-8 bg-white p-6"><Empty title={`No place called “${q.trim()}”`} action={<ButtonLink href="/destinations/global">See the global plan</ButtonLink>}>Check the spelling. We may not cover it yet.</Empty></div>}
    </div></div>
  );
}
