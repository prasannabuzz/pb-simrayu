'use client';
import { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, Search } from 'lucide-react';
import { countryByCode, destinations, searchPlaces, type Destination, type Plan } from '@simrayu/mock-data';
import { Flag, cx } from './kit';

export const activation = (p: Plan) => (p.activation === 'first-use' ? 'When you first connect abroad' : 'When you install it');
export const yesNo = (v: boolean | null) => (v === null ? 'Not confirmed' : v ? 'Yes' : 'No');
export const planFacts = (p: Plan): [string, string][] => [['Network', `${p.network}, ${p.tech === '4G/5G' ? '4G, and 5G where available' : '4G'}`], ['Days start', activation(p)], ['Calls and texts', p.voiceMin === null ? 'Data only' : `${p.voiceMin} minutes, ${p.sms} texts`], ['Hotspot', yesNo(p.hotspot)], ['Add data later', p.topUp ? 'Yes' : 'No'], ...(p.fairUse ? [['Fair use', p.fairUse] as [string, string]] : []), ['Supplier', p.supplier]];
export const CoverageFlags = ({ d }: { d: Destination }) => <ul className="grid grid-cols-2 gap-x-5 gap-y-1 sm:grid-cols-3">{d.covers!.map((c) => <li key={c}><Link href={`/destinations/${countryByCode(c)!.slug}`} className="flex min-h-10 items-center gap-2.5 hover:underline"><Flag code={c} size={26} />{countryByCode(c)!.name}</Link></li>)}</ul>;
/** The flag, or the number of countries for a wider plan. */
export const PlaceMark = ({ d, size = 40 }: { d: Destination; size?: number }) => d.code ? <Flag code={d.code} size={size} /> : <span aria-hidden className="grid shrink-0 place-items-center rounded-[6px] bg-pine font-display font-extrabold text-white" style={{ width: size, height: size * 0.75, fontSize: size * 0.4 }}>{d.covers!.length}</span>;

const byName = [...destinations].sort((a, b) => a.name.localeCompare(b.name));
/** Type a place, or open the full list with the Locations button. */
export function PlaceSearch({ onPick, compact }: { onPick: (d: Destination) => void; compact?: boolean }) {
  const [q, setQ] = useState(''), [at, setAt] = useState(0), [open, setOpen] = useState<'' | 'type' | 'all'>('');
  const id = useId(), box = useRef<HTMLFormElement>(null), hits = searchPlaces(q).slice(0, 6), show = open === 'type' && !!q.trim();
  useEffect(() => { if (!open) return; const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(''); }; document.addEventListener('pointerdown', away); return () => document.removeEventListener('pointerdown', away); }, [open]);
  const pick = (d: Destination) => { setQ(''); setOpen(''); onPick(d); };
  const panel = 'absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-[16px] bg-white text-left text-ink shadow-[0_10px_34px_rgb(0_53_34/0.2)]';
  return (
    <form ref={box} role="search" aria-label={compact ? 'Find a place, top bar' : 'Find a place'} className="relative w-full" onSubmit={(e) => { e.preventDefault(); if (hits[at] && q.trim()) pick(hits[at]); }} onKeyDown={(e) => { if (e.key === 'Escape') setOpen(''); }} onBlur={(e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(''); }}>
      <div className={cx('flex items-stretch rounded-[16px] border border-pine/40 bg-white text-ink focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-emerald', compact ? 'min-h-12' : 'min-h-14')}><label className="flex min-w-0 flex-1 items-center gap-3 pl-4"><Search size={22} aria-hidden className="shrink-0 text-pine" />
        <input role="combobox" aria-label="Where do you need an eSIM?" placeholder="Where do you need an eSIM?" aria-expanded={show} aria-controls={id} aria-autocomplete="list" aria-activedescendant={show && hits[at] ? `${id}-${at}` : undefined} autoComplete="off" value={q} onChange={(e) => { setQ(e.target.value); setAt(0); setOpen('type'); }} onKeyDown={(e) => { const n = Math.max(1, hits.length); if (e.key === 'ArrowDown') { e.preventDefault(); setAt((at + 1) % n); } else if (e.key === 'ArrowUp') { e.preventDefault(); setAt((at - 1 + n) % n); } }} className={cx('min-w-0 flex-1 bg-transparent font-semibold text-ellipsis outline-none placeholder:text-pine', compact ? 'text-base' : 'text-base sm:text-lg')} /></label>
        <button type="button" aria-expanded={open === 'all'} onClick={() => setOpen(open === 'all' ? '' : 'all')} className="flex shrink-0 items-center gap-1.5 rounded-r-[15px] border-l border-pine/40 px-4 text-[15px] font-semibold text-pine hover:bg-mint max-sm:hidden">Locations <ChevronDown size={17} aria-hidden /></button></div>
      <div className={cx(panel, !show && 'hidden')}><ul id={id} role="listbox" aria-label="Matching places">{hits.map((d, i) => <li key={d.slug} id={`${id}-${i}`} role="option" aria-selected={i === at} onMouseEnter={() => setAt(i)} onMouseDown={(e) => { e.preventDefault(); pick(d); }} className={cx('flex min-h-13 cursor-pointer items-center gap-3 px-5', i === at && 'bg-mint')}><PlaceMark d={d} size={30} /><span className="flex-1 font-semibold">{d.name}</span>{d.covers && <span className="text-sm text-muted">{d.covers.length} countries</span>}</li>)}</ul>{!hits.length && <p className="px-5 py-4 text-muted">No place called “{q.trim()}”.</p>}</div>
      {open === 'all' && <div className={panel}><ul className="grid max-h-[min(60vh,440px)] gap-x-4 overflow-y-auto p-4 sm:grid-cols-2 lg:grid-cols-3">{byName.map((d) => <li key={d.slug}><Link href={`/destinations/${d.slug}`} onClick={() => setOpen('')} className="flex min-h-11 items-center gap-3 rounded-[8px] px-2 font-medium hover:bg-mint"><PlaceMark d={d} size={26} />{d.name}</Link></li>)}</ul></div>}
    </form>
  );
}
