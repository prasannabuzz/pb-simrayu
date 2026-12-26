'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { destinationBySlug, destinations, type Destination } from '@simrayu/mock-data';
import { faqs } from '@/lib/content';
import { areas, placesIn, type AreaId } from '@/lib/map';
import { Currency } from './chrome';
import { DeviceCheck } from './device';
import { Button, ButtonLink, cx, textLink, useToast } from './kit';
import { MapPage } from './map';
import { MAX_STOPS, PlaceLine, PlaceSearch, PlanLines, RouteChoice, Stops, popular, useTrip } from './trip';

const moments = [
  ['Kathmandu', 'Scan the code on home Wi-Fi. It takes a few minutes, and your Nepali SIM stays where it is.'],
  ['On the plane', 'Turn off data roaming on your Nepali SIM. Leave the eSIM alone for now.'],
  ['Where you land', 'Choose the eSIM for mobile data and switch on its roaming. You’re connected.'],
];
const wide = destinations.filter((d) => d.kind !== 'country');
const wrap = 'mx-auto max-w-[1200px] px-4 sm:px-8';

export function AreaButtons({ area, onArea }: { area: AreaId | null; onArea: (a: AreaId | null) => void }) {
  return <div role="group" aria-label="Part of the world" className="flex flex-wrap gap-2">{areas.map((a) => <button key={a.id} type="button" aria-pressed={area === a.id} onClick={() => onArea(area === a.id ? null : a.id)} className={cx('min-h-10 rounded-[10px] px-3 text-[15px] font-semibold', area === a.id ? 'bg-pine text-white' : 'bg-mint text-pine hover:bg-lime')}>{a.name}</button>)}</div>;
}
export function Home() {
  const { stops, setStops } = useTrip();
  const router = useRouter(), toast = useToast();
  const [area, setArea] = useState<AreaId | null>(null), [hot, setHot] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const add = (d: Destination) => {
    if (d.covers) { router.push(`/destinations/${d.slug}`); return; }
    setArea(null); setHot(null); setAdding(false);
    if (stops.includes(d.slug)) return;
    if (stops.length >= MAX_STOPS) { toast(`You can add up to ${MAX_STOPS} stops`); return; }
    setStops([...stops, d.slug]);
  };
  const one = stops.length === 1 ? destinationBySlug(stops[0])! : null;
  const pick = stops.length === 0 || adding || area;
  const list = (area ? placesIn(area) : popular.slice(0, 6)).filter((d) => !stops.includes(d.slug));
  return (
    <>
      <MapPage route={stops} area={area} onArea={setArea} onPick={add} hot={hot}>
        <h1 className={cx('leading-[1.02]', stops.length ? 'text-3xl' : 'text-[42px] sm:text-[56px]')}>{stops.length ? 'Your trip' : 'Where are you landing?'}</h1>
        {!stops.length && <p className="mt-3 mb-6 text-lg text-muted">Tap the map or type a place. Going to several? Add them all, and we’ll check if one eSIM covers the trip.</p>}
        {stops.length > 0 && <div className="mt-3 mb-4"><Stops /></div>}
        {pick ? <>
          <PlaceSearch label={stops.length ? 'Add another stop' : 'Type a country'} onPick={add} skip={stops} />
          <div className="mt-4"><AreaButtons area={area} onArea={setArea} /></div>
          <div className="mt-7 flex items-end justify-between gap-3"><h2 className="text-xl">{area ? areas.find((a) => a.id === area)!.name : 'Popular from Nepal'}</h2><Currency className="-my-1 lg:hidden" /></div>
          <ul className="mt-2 border-t-2 border-pine">{list.map((d) => <li key={d.slug}><PlaceLine d={d} onPick={add} onHot={setHot} /></li>)}{!list.length && <li className="py-3 text-muted">You’ve added every place here.</li>}</ul>
          {stops.length > 0 ? <Button variant="quiet" className="mt-2 px-0!" onClick={() => { setAdding(false); setArea(null); }}>Back to my trip</Button> : <p className="mt-5"><Link href="/destinations" className={textLink}>See every place</Link></p>}
        </> : <>
          <div className="mb-8 flex flex-wrap gap-2"><Button variant="secondary" size="sm" onClick={() => setAdding(true)}>Add another stop</Button><Button variant="quiet" size="sm" onClick={() => setStops([])}>Start again</Button></div>
          {one ? <><div className="mb-3 flex items-end justify-between gap-3"><h2 className="text-2xl">Plans for {one.name}</h2><Currency className="lg:hidden" /></div><PlanLines key={one.slug} slug={one.slug} /><p className="mt-5"><Link href={`/destinations/${one.slug}`} className={textLink}>More about {one.name}</Link></p></> : <RouteChoice />}
        </>}
      </MapPage>

      <div className="relative z-20 border-pine bg-white lg:border-t-2">
        <section className={`${wrap} pt-20`}>
          <h2 className="text-3xl sm:text-5xl">Scan here, connect there</h2>
          <ol className="relative mt-10 grid gap-8 md:grid-cols-3 md:gap-10 md:before:absolute md:before:top-[9px] md:before:right-[33%] md:before:left-2 md:before:h-1 md:before:bg-emerald">{moments.map(([t, b], i) => <li key={t} className="relative"><span aria-hidden className={cx('block size-[22px] rounded-full', i === 0 ? 'border-4 border-pine bg-lime' : i === 1 ? 'border-4 border-emerald bg-white' : 'bg-pine')} /><h3 className="mt-4 text-2xl">{t}</h3><p className="mt-1.5 text-lg text-muted">{b}</p></li>)}</ol>
          <ButtonLink href="/help/install" variant="secondary" className="mt-9">Read the install guide</ButtonLink>
        </section>
        <section className={`${wrap} grid gap-x-16 gap-y-6 pt-24 lg:grid-cols-[1fr_1.4fr]`}>
          <div><h2 className="text-3xl sm:text-5xl">Don’t know every stop yet?</h2><p className="mt-4 text-lg text-muted">These eSIMs keep working when you cross a border.</p></div>
          <ul className="border-t-2 border-pine">{wide.map((d) => <li key={d.slug}><PlaceLine d={d} /></li>)}</ul>
        </section>
        <section className={`${wrap} pt-24`}><div className="grid gap-8 rounded-[20px] bg-mint p-6 sm:p-12 lg:grid-cols-2 lg:gap-16"><div><h2 className="text-3xl sm:text-5xl">Will your phone take an eSIM?</h2><p className="mt-4 text-lg text-pine">Check before you pay. Most recent phones do.</p></div><DeviceCheck /></div></section>
        <section className={`${wrap} grid gap-x-16 gap-y-8 pt-24 pb-24 lg:grid-cols-[1fr_1.4fr]`}><div><h2 className="text-3xl sm:text-5xl">Questions people ask</h2><p className="mt-4 text-lg text-muted">Need a person? <Link href="/contact" className={textLink}>Contact us</Link></p></div><Faqs items={faqs.slice(0, 5)} /></section>
      </div>
    </>
  );
}
export function Faqs({ items }: { items: typeof faqs }) {
  return <div className="border-t-2 border-pine">{items.map((f) => <details key={f.q} className="group border-b border-pine/20"><summary className="flex min-h-15 list-none items-center justify-between gap-4 py-3 text-lg font-semibold text-pine [&::-webkit-details-marker]:hidden">{f.q}<span aria-hidden className="text-2xl leading-none text-forest group-open:rotate-45">+</span></summary><p className="pb-5 text-muted">{f.a}</p></details>)}</div>;
}
