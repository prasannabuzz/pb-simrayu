'use client';
import { useId, useState } from 'react';
import Link from 'next/link';
import { Search } from 'lucide-react';
import { countryByCode, searchPlaces, type Destination, type Plan } from '@simrayu/mock-data';
import { Flag, cx } from './kit';

export const activation = (p: Plan) => (p.activation === 'first-use' ? 'When you first connect abroad' : 'When you install it');
export const yesNo = (v: boolean | null) => (v === null ? 'Not confirmed' : v ? 'Yes' : 'No');
export const planFacts = (p: Plan): [string, string][] => [['Network', `${p.network}, ${p.tech === '4G/5G' ? '4G, and 5G where available' : '4G'}`], ['Days start', activation(p)], ['Calls and texts', p.voiceMin === null ? 'Data only' : `${p.voiceMin} minutes, ${p.sms} texts`], ['Hotspot', yesNo(p.hotspot)], ['Add data later', p.topUp ? 'Yes' : 'No'], ...(p.fairUse ? [['Fair use', p.fairUse] as [string, string]] : []), ['Supplier', p.supplier]];
export const CoverageFlags = ({ d }: { d: Destination }) => <ul className="flex flex-wrap gap-x-5 gap-y-2.5">{d.covers!.map((c) => <li key={c}><Link href={`/destinations/${countryByCode(c)!.slug}`} className="flex min-h-9 items-center gap-2 hover:underline"><Flag code={c} size={24} />{countryByCode(c)!.name}</Link></li>)}</ul>;
/** The flag, or the number of countries for a wider plan. */
export const PlaceMark = ({ d, className }: { d: Destination; className?: string }) => d.code ? <span className={cx('grid shrink-0 place-items-center', className)}><Flag code={d.code} size={30} /></span> : <span aria-hidden className={cx('grid shrink-0 place-items-center rounded-full bg-mint font-display text-lg font-extrabold text-pine', className)}>{d.covers!.length}</span>;

export function PlaceSearch({ onPick, className, up }: { onPick: (d: Destination) => void; className?: string; up?: boolean }) {
  const [q, setQ] = useState(''), [at, setAt] = useState(0), [open, setOpen] = useState(false);
  const id = useId(), hits = searchPlaces(q).slice(0, 6), show = open && !!q.trim();
  return (
    <form role="search" className="relative" onSubmit={(e) => { e.preventDefault(); if (hits[at] && q.trim()) onPick(hits[at]); }} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <div className={cx('flex min-h-13 items-center gap-3 border-2 border-pine bg-white px-4 text-ink focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-emerald', className)}><Search size={20} aria-hidden className="shrink-0 text-forest" />
        <input role="combobox" aria-label="Where are you going?" placeholder="Type a country" aria-expanded={show} aria-controls={id} aria-autocomplete="list" aria-activedescendant={show && hits[at] ? `${id}-${at}` : undefined} autoComplete="off" value={q} onChange={(e) => { setQ(e.target.value); setAt(0); setOpen(true); }} onFocus={() => setOpen(true)} onKeyDown={(e) => { const n = Math.max(1, hits.length); if (e.key === 'ArrowDown') { e.preventDefault(); setAt((at + 1) % n); } else if (e.key === 'ArrowUp') { e.preventDefault(); setAt((at - 1 + n) % n); } else if (e.key === 'Escape') setOpen(false); }} className="min-w-0 flex-1 bg-transparent text-lg outline-none placeholder:text-muted" /></div>
      <div className={cx('absolute inset-x-0 z-30 overflow-hidden rounded-card border-2 border-pine bg-white text-left text-ink', up ? 'bottom-full mb-2' : 'top-full mt-2', !show && 'hidden')}><ul id={id} role="listbox" aria-label="Matching places">{hits.map((d, i) => <li key={d.slug} id={`${id}-${i}`} role="option" aria-selected={i === at} onMouseEnter={() => setAt(i)} onMouseDown={(e) => { e.preventDefault(); onPick(d); }} className={cx('flex min-h-12 cursor-pointer items-center gap-3 px-4', i === at && 'bg-mint')}>{d.code && <Flag code={d.code} size={26} />}<span className="flex-1 font-medium">{d.name}</span>{d.covers && <span className="text-sm text-muted">{d.covers.length} countries</span>}</li>)}</ul>{!hits.length && <p className="px-4 py-3 text-muted">No place called “{q.trim()}”.</p>}</div>
    </form>
  );
}
