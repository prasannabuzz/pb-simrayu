'use client';
import Link from 'next/link';
import { createContext, useContext, useId, useState, type ReactNode } from 'react';
import { ChevronDown, Globe2, Search, X } from 'lucide-react';
import { countryByCode, destinationBySlug, destinations, fromPrice, planTitle, plansFor, routeOptions, routeSizes, searchPlaces, type Destination, type Plan, type RouteSize } from '@simrayu/mock-data';
import { Button, ButtonLink, Flag, Segmented, cx, textLink } from './kit';
import { Currency } from './chrome';
import { useStore } from '@/lib/store';

export const MAX_STOPS = 6;
interface Trip { stops: string[]; setStops: (s: string[]) => void; size: RouteSize; setSize: (s: RouteSize) => void }
const Ctx = createContext<Trip | null>(null);
/** Remembers the stops while the customer moves between pages. */
export function TripProvider({ children }: { children: ReactNode }) {
  const [stops, setStops] = useState<string[]>([]), [size, setSize] = useState<RouteSize>(5);
  return <Ctx.Provider value={{ stops, setStops, size, setSize }}>{children}</Ctx.Provider>;
}
export const useTrip = () => { const v = useContext(Ctx); if (!v) throw new Error('TripProvider is missing'); return v; };

export function PlaceIcon({ d, size = 32 }: { d: Destination; size?: number }) {
  if (d.code) return <Flag code={d.code} size={size} />;
  return <span className="grid shrink-0 place-items-center rounded-[4px] bg-pine text-lime" style={{ width: size, height: size * 0.75 }}><Globe2 aria-hidden size={size * 0.5} /></span>;
}
export const yesNo = (v: boolean | null) => (v === null ? 'Not confirmed' : v ? 'Yes' : 'No');
export const activation = (p: Plan) => (p.activation === 'first-use' ? 'When you first connect abroad' : 'When you install it');
export const CoverageFlags = ({ d }: { d: Destination }) => <ul className="flex flex-wrap gap-x-5 gap-y-2.5">{(d.covers ?? [d.code!]).map((c) => <li key={c} className="flex items-center gap-2"><Flag code={c} size={24} />{countryByCode(c)?.name}</li>)}</ul>;

/** A place on one line. A button when it adds a stop, otherwise a link. */
export function PlaceLine({ d, onPick, onHot }: { d: Destination; onPick?: (d: Destination) => void; onHot?: (slug: string | null) => void }) {
  const { money } = useStore();
  const cls = 'flex min-h-13 w-full items-center gap-3 border-b border-mint px-1 text-left hover:bg-mint';
  const hot = onHot && { onMouseEnter: () => onHot(d.slug), onMouseLeave: () => onHot(null) };
  const inner = <><PlaceIcon d={d} size={30} /><span className="flex-1 font-display text-lg leading-tight font-semibold text-pine">{d.name}{d.covers && <span className="block font-sans text-sm font-normal text-muted">{d.covers.length} countries on one eSIM</span>}</span><span className="tnum text-[15px] whitespace-nowrap text-muted">from {money(fromPrice(d.slug))}</span></>;
  return onPick ? <button type="button" onClick={() => onPick(d)} className={cls} {...hot}>{inner}</button> : <Link href={`/destinations/${d.slug}`} className={cls} {...hot}>{inner}</Link>;
}

export function PlaceSearch({ label, onPick, skip = [] }: { label: string; onPick: (d: Destination) => void; skip?: string[] }) {
  const [q, setQ] = useState(''), [at, setAt] = useState(0), [open, setOpen] = useState(false);
  const id = useId();
  const hits = searchPlaces(q).filter((d) => !skip.includes(d.slug)).slice(0, 6), show = open && !!q.trim();
  const pick = (d?: Destination) => { if (d) { setQ(''); setAt(0); setOpen(false); onPick(d); } };
  return (
    <form role="search" className="relative" onSubmit={(e) => { e.preventDefault(); pick(hits[at]); }} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <div className="flex min-h-14 items-center gap-3 rounded-[12px] border-2 border-pine bg-white px-4 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-emerald">
        <Search size={20} aria-hidden className="shrink-0 text-forest" />
        <input role="combobox" aria-label={label} placeholder={label} aria-expanded={show} aria-controls={id} aria-autocomplete="list" aria-activedescendant={show && hits[at] ? `${id}-${at}` : undefined} autoComplete="off" value={q}
          onChange={(e) => { setQ(e.target.value); setAt(0); setOpen(true); }} onFocus={() => setOpen(true)}
          onKeyDown={(e) => { const n = Math.max(1, hits.length); if (e.key === 'ArrowDown') { e.preventDefault(); setAt((at + 1) % n); } else if (e.key === 'ArrowUp') { e.preventDefault(); setAt((at - 1 + n) % n); } else if (e.key === 'Escape') setOpen(false); }}
          className="min-w-0 flex-1 bg-transparent text-lg outline-none placeholder:text-muted" />
      </div>
      <div className={cx('absolute inset-x-0 top-full z-30 mt-1.5 overflow-hidden rounded-[12px] border-2 border-pine bg-white', !show && 'hidden')}>
        <ul id={id} role="listbox" aria-label="Matching places">{hits.map((d, i) => <li key={d.slug} id={`${id}-${i}`} role="option" aria-selected={i === at} onMouseEnter={() => setAt(i)} onMouseDown={(e) => { e.preventDefault(); pick(d); }} className={cx('flex min-h-12 cursor-pointer items-center gap-3 px-4', i === at && 'bg-mint')}><PlaceIcon d={d} size={26} /><span className="flex-1 font-medium">{d.name}</span>{d.covers && <span className="text-sm text-muted">{d.covers.length} countries</span>}</li>)}</ul>
        {!hits.length && <p className="px-4 py-3 text-muted">No place called “{q.trim()}”.</p>}
      </div>
    </form>
  );
}

/** The trip as a list, matching the line on the map. */
export function Stops() {
  const { stops, setStops } = useTrip();
  return (
    <ol aria-label="Your trip" className="relative before:absolute before:top-5 before:bottom-6 before:left-[7px] before:w-1 before:bg-emerald">
      <li className="relative flex min-h-11 items-center gap-4"><span aria-hidden className="size-[18px] rounded-full border-[3px] border-pine bg-lime" /><span className="font-semibold text-pine">Kathmandu</span></li>
      {stops.map((s) => { const d = destinationBySlug(s)!; return <li key={s} className="relative flex min-h-12 items-center gap-4"><span aria-hidden className="size-[18px] rounded-full border-2 border-white bg-pine" /><Flag code={d.code!} size={28} /><span className="flex-1 font-display text-xl font-bold text-pine">{d.name}</span><button type="button" aria-label={`Remove ${d.name}`} onClick={() => setStops(stops.filter((x) => x !== s))} className="-mr-2 grid size-11 place-items-center text-forest hover:text-pine"><X size={20} aria-hidden /></button></li>; })}
    </ol>
  );
}

/** Plans as price lines. Opening one shows what it includes and the way to buy it. */
export function PlanLines({ slug, open: first }: { slug: string; open?: string }) {
  const { money, currency } = useStore();
  const list = plansFor(slug);
  const [open, setOpen] = useState<string | null>(first ?? list.find((p) => p.featured)!.id);
  const id = useId();
  return (
    <ul className="border-t-2 border-pine">{list.map((p) => { const on = p.id === open; return (
      <li key={p.id} className={cx('border-b border-pine/20', on && 'bg-mist')}>
        <h3 className="font-sans! tracking-normal!"><button type="button" aria-expanded={on} aria-controls={`${id}-${p.id}`} onClick={() => setOpen(on ? null : p.id)} className={cx('flex min-h-15 w-full items-center gap-3 px-3 text-left', !on && 'hover:bg-mint')}>
          <span className="flex-1 leading-tight"><span className="font-display text-2xl font-extrabold text-pine">{planTitle(p)}{p.voiceMin && ' + calls'}</span> <span className="text-base font-normal whitespace-nowrap text-muted">for {p.days} days</span></span><span className="tnum text-base font-semibold whitespace-nowrap text-pine">{money(p.price)}</span><ChevronDown size={20} aria-hidden className={cx('shrink-0 text-forest', on && 'rotate-180')} />
        </button></h3>
        <div id={`${id}-${p.id}`} hidden={!on} className="px-3 pb-5">
          <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-1.5 text-[15px]">{[['Network', `${p.network}, ${p.tech === '4G/5G' ? '4G, and 5G where available' : '4G'}`], ['Days start', activation(p)], ...(p.voiceMin === null ? [['Calls and texts', 'Data only']] : [['Calls and texts', `${p.voiceMin} minutes, ${p.sms} texts`]]), ['Hotspot', yesNo(p.hotspot)], ['Add data later', p.topUp ? 'Yes' : 'No'], ...(p.fairUse ? [['Fair use', p.fairUse]] : []), ['Supplier', p.supplier]].map(([k, v]) => <div key={k} className="contents"><dt className="text-muted">{k}</dt><dd>{v}</dd></div>)}</dl>
          <ButtonLink href={`/checkout/${p.id}`} size="lg" className="mt-4 w-full" aria-label={`Buy ${p.name}, ${p.days} days`}>Buy for {money(p.price)}</ButtonLink>
          <p className="mt-2 text-sm text-muted">Final price, tax and fees included.{currency === 'USD' && ' Khalti and eSewa charge in NPR.'}</p>
        </div>
      </li>); })}</ul>
  );
}

/** Two or more stops: one shared eSIM against one for each place, at the same data size. */
export function RouteChoice() {
  const { stops, size, setSize } = useTrip();
  const { money } = useStore();
  const r = routeOptions(stops, size), best = r.one[0], { days } = routeSizes.find((s) => s.gb === size)!;
  const diff = best && { NPR: best.plan.price.NPR - r.eachTotal.NPR, USD: best.plan.price.USD - r.eachTotal.USD };
  const abs = diff && { NPR: Math.abs(diff.NPR), USD: Math.abs(diff.USD) };
  const names = (l: Destination[]) => l.map((d) => d.name).join(' and ');
  return (
    <div>
      <div className="mb-2 flex items-end justify-between gap-3"><p className="font-semibold text-pine">How much data?</p><Currency className="lg:hidden" /></div>
      <Segmented label="How much data?" value={String(size)} onChange={(v) => setSize(Number(v) as RouteSize)} options={routeSizes.map((s) => ({ value: String(s.gb), label: `${s.gb} GB` }))} />
      <div aria-live="polite">
        <p className="mt-6 font-display text-xl leading-snug font-bold text-pine">{!best ? (r.uncovered.length ? `No multi-country plan includes ${names(r.uncovered)}, so you need one eSIM for each place.` : 'No single eSIM covers all these stops, so you need one for each place.') : diff!.NPR < 0 ? `One eSIM costs ${money(abs!)} less, and you install it once.` : diff!.NPR > 0 ? `Separate eSIMs cost ${money(abs!)} less. One eSIM saves you switching.` : 'Both ways cost the same.'}</p>
        {best && <section className="mt-5 rounded-card bg-pine p-5 text-white on-dark"><h2 className="text-2xl">One eSIM for the whole trip</h2><p className="mt-1 text-mint">{best.place.name}: {size} GB shared between {stops.length === 2 ? 'both' : `all ${stops.length}`} stops, for {days} days.</p><div className="mt-4 flex flex-wrap items-center justify-between gap-3"><span className="tnum font-display text-3xl font-extrabold">{money(best.plan.price)}</span><ButtonLink href={`/checkout/${best.plan.id}`} variant="lime">Buy one eSIM</ButtonLink></div>{r.one[1] && <p className="mt-4 border-t border-white/20 pt-3 text-sm text-mint">Going further? <Link href={`/destinations/${r.one[1].place.slug}`} className="font-semibold text-white underline underline-offset-4">{r.one[1].place.name}</Link> covers {r.one[1].place.covers!.length} countries for {money(r.one[1].plan.price)}.</p>}</section>}
        <section className="mt-4 rounded-card border-2 border-pine p-5"><h2 className="text-2xl">One for each place</h2><p className="mt-1 text-muted">{size} GB in each, for {days} days. You buy and install them one at a time.</p>
          <ul className="mt-3">{r.each.map(({ place, plan }) => <li key={place.slug} className="flex min-h-14 items-center gap-3 border-t border-mint"><Flag code={place.code!} size={24} /><span className="flex-1 leading-tight font-semibold text-pine">{place.name}</span><span className="tnum text-[15px]">{money(plan.price)}</span><ButtonLink href={`/checkout/${plan.id}`} size="sm" variant="secondary" aria-label={`Buy ${plan.name}, ${plan.days} days`}>Buy</ButtonLink></li>)}</ul>
          <p className="tnum flex justify-between border-t-2 border-pine pt-3 font-semibold text-pine"><span>{stops.length === 2 ? 'Both together' : `All ${stops.length} together`}</span><span>{money(r.eachTotal)}</span></p></section>
      </div>
    </div>
  );
}
export { textLink };
export const popular = destinations.filter((d) => d.kind === 'country' && d.popular).sort((a, b) => a.popular! - b.popular!);
