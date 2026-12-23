'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { destinationBySlug, destinations } from '@simrayu/mock-data';
import { Currency } from './chrome';
import { Button, textLink } from './kit';
import { MapPage } from './map';
import { CoverageFlags, PlaceIcon, PlaceLine, PlanLines, useTrip } from './trip';

/** A place and all its plans on one sheet. A plan's own address opens the same sheet with that plan showing. */
export function PlaceView({ slug, planId }: { slug: string; planId?: string }) {
  const d = destinationBySlug(slug)!;
  const router = useRouter(), { setStops } = useTrip();
  const wider = destinations.filter((r) => r.covers && d.code && r.covers.includes(d.code));
  return (
    <MapPage {...(d.code ? { route: [slug] } : { places: d.covers })}>
      <h1 className="flex items-center gap-4 text-[42px] leading-none sm:text-5xl"><PlaceIcon d={d} size={52} /><span className="min-w-0">{d.name}</span></h1>
      <p className="mt-3 text-lg text-muted">{d.note}</p>
      <div className="mt-7 mb-3 flex items-end justify-between gap-3"><h2 className="text-2xl">Plans</h2><Currency className="lg:hidden" /></div>
      <PlanLines slug={slug} open={planId} />
      <p className="mt-4"><Link href={`/compare?place=${slug}`} className={textLink}>Compare them in a table</Link></p>
      {d.code && <section className="mt-9 rounded-card bg-mint p-5"><h2 className="text-xl">Stopping somewhere else too?</h2><p className="mt-1 text-pine">Add your other stops and see if one eSIM covers them all.</p><Button size="sm" className="mt-3" onClick={() => { setStops([slug]); router.push('/'); }}>Add stops to this trip</Button></section>}
      <section className="mt-10"><h2 className="text-2xl">Before you buy</h2><dl className="mt-3 space-y-4">{[
        ['Your phone', <>It needs eSIM and must not be locked to a carrier. <Link href="/devices" className={textLink}>Check your phone</Link></>],
        ['When to install', 'On Wi-Fi before you leave. Each plan says when its days start. If they start on installation, wait until just before you travel.'],
        ['Refunds', <>You get your money back if we can’t deliver. After delivery, ask within 30 days and before using any data. <Link href="/policies/refunds" className={textLink}>Refund policy</Link></>],
      ].map(([t, b], i) => <div key={i}><dt className="font-semibold text-pine">{t}</dt><dd className="text-muted">{b}</dd></div>)}</dl></section>
      {d.covers && <section className="mt-10"><h2 className="mb-4 text-2xl">Works in {d.covers.length} countries</h2><CoverageFlags d={d} /></section>}
      {wider.length > 0 && <section className="mt-10"><h2 className="mb-2 text-2xl">Also covered by</h2><ul className="border-t-2 border-pine">{wider.map((r) => <li key={r.slug}><PlaceLine d={r} /></li>)}</ul></section>}
    </MapPage>
  );
}
