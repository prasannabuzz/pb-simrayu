'use client';
import Link from 'next/link';
import { useId, useState } from 'react';
import { Search } from 'lucide-react';
import { countryByCode, fromPrice, searchPlaces, type Destination, type Plan } from '@simrayu/mock-data';
import { Flag, cx } from './kit';
import { PlaneWindow } from './window';
import { useStore } from '@/lib/store';

export const codesOf = (d: Destination) => (d.code ? [d.code] : d.covers!);
export const activation = (p: Plan) => (p.activation === 'first-use' ? 'When you first connect abroad' : 'When you install it');
export const yesNo = (v: boolean | null) => (v === null ? 'Not confirmed' : v ? 'Yes' : 'No');
export const CoverageFlags = ({ d }: { d: Destination }) => <ul className="flex flex-wrap gap-x-5 gap-y-2.5">{d.covers!.map((c) => <li key={c}><Link href={`/destinations/${countryByCode(c)!.slug}`} className="flex min-h-9 items-center gap-2 hover:underline"><Flag code={c} size={24} />{countryByCode(c)!.name}</Link></li>)}</ul>;

/** How far each size raises the blind. Unlimited shows the whole view. */
export const opening = (gb: number | null) => (gb === null ? 1 : ({ 1: 0.2, 3: 0.36, 5: 0.52, 10: 0.7, 20: 0.86 } as Record<number, number>)[gb] ?? 0.52);

/** A window with the place's name and price under it. The blind sits half open and lifts when pointed at. */
export function WindowLink({ d, lift, eager, className }: { d: Destination; lift?: number; eager?: boolean; className?: string }) {
  const { money } = useStore();
  const [near, setNear] = useState(false);
  return (
    <Link href={`/destinations/${d.slug}`} onMouseEnter={() => setNear(true)} onMouseLeave={() => setNear(false)} onFocus={() => setNear(true)} onBlur={() => setNear(false)} className={cx('group block text-center', className)}>
      <span aria-hidden className="block"><PlaneWindow codes={codesOf(d)} open={near ? 1 : 0.82} small eager={eager} lift={lift} /></span>
      <span className="mt-3 block font-display text-lg leading-tight font-bold text-pine group-hover:underline sm:text-xl">{d.name}</span>
      <span className="tnum block text-[15px] text-muted">{d.covers && `${d.covers.length} countries, `}<span className="whitespace-nowrap">from {money(fromPrice(d.slug))}</span></span>
    </Link>
  );
}
export function PlaceSearch({ onPick }: { onPick: (d: Destination) => void }) {
  const [q, setQ] = useState(''), [at, setAt] = useState(0), [open, setOpen] = useState(false);
  const id = useId(), hits = searchPlaces(q).slice(0, 6), show = open && !!q.trim();
  return (
    <form role="search" className="relative" onSubmit={(e) => { e.preventDefault(); if (hits[at]) onPick(hits[at]); }} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <div className="flex min-h-14 items-center gap-3 rounded-full border-2 border-pine bg-white px-5 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-emerald"><Search size={20} aria-hidden className="shrink-0 text-forest" />
        <input role="combobox" aria-label="Where are you going?" placeholder="Where are you going?" aria-expanded={show} aria-controls={id} aria-autocomplete="list" aria-activedescendant={show && hits[at] ? `${id}-${at}` : undefined} autoComplete="off" value={q} onChange={(e) => { setQ(e.target.value); setAt(0); setOpen(true); }} onFocus={() => setOpen(true)} onKeyDown={(e) => { const n = Math.max(1, hits.length); if (e.key === 'ArrowDown') { e.preventDefault(); setAt((at + 1) % n); } else if (e.key === 'ArrowUp') { e.preventDefault(); setAt((at - 1 + n) % n); } else if (e.key === 'Escape') setOpen(false); }} className="min-w-0 flex-1 bg-transparent text-lg outline-none placeholder:text-muted" /></div>
      <div className={cx('absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded-card border-2 border-pine bg-white text-left', !show && 'hidden')}><ul id={id} role="listbox" aria-label="Matching places">{hits.map((d, i) => <li key={d.slug} id={`${id}-${i}`} role="option" aria-selected={i === at} onMouseEnter={() => setAt(i)} onMouseDown={(e) => { e.preventDefault(); onPick(d); }} className={cx('flex min-h-12 cursor-pointer items-center gap-3 px-5', i === at && 'bg-mint')}>{d.code && <Flag code={d.code} size={26} />}<span className="flex-1 font-medium">{d.name}</span>{d.covers && <span className="text-sm text-muted">{d.covers.length} countries</span>}</li>)}</ul>{!hits.length && <p className="px-5 py-3 text-muted">No place called “{q.trim()}”.</p>}</div>
    </form>
  );
}
