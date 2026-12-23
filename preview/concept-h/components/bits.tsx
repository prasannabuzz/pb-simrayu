'use client';
import { useId, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Search } from 'lucide-react';
import { countryByCode, searchPlaces, type Destination, type Plan } from '@simrayu/mock-data';
import { photoOf } from '@/lib/photos';
import { Button, Flag, cx } from './kit';

const base = process.env.NEXT_PUBLIC_BASE ?? '';
export const activation = (p: Plan) => (p.activation === 'first-use' ? 'When you first connect abroad' : 'When you install it');
export const yesNo = (v: boolean | null) => (v === null ? 'Not confirmed' : v ? 'Yes' : 'No');
export const planFacts = (p: Plan): [string, string][] => [['Network', `${p.network}, ${p.tech === '4G/5G' ? '4G, and 5G where available' : '4G'}`], ['Days start', activation(p)], ['Calls and texts', p.voiceMin === null ? 'Data only' : `${p.voiceMin} minutes, ${p.sms} texts`], ['Hotspot', yesNo(p.hotspot)], ['Add data later', p.topUp ? 'Yes' : 'No'], ...(p.fairUse ? [['Fair use', p.fairUse] as [string, string]] : []), ['Supplier', p.supplier]];
export const CoverageFlags = ({ d }: { d: Destination }) => <ul className="flex flex-wrap gap-x-5 gap-y-1">{d.covers!.map((c) => <li key={c}><Link href={`/destinations/${countryByCode(c)!.slug}`} className="flex min-h-10 items-center gap-2 hover:underline"><Flag code={c} size={24} />{countryByCode(c)!.name}</Link></li>)}</ul>;
/** The country whose photo stands for a place. */
export const faceOf = (d: Destination) => d.code ?? ({ asia: 'jp', gulf: 'ae', europe: 'ch', 'north-america': 'ca', global: 'tr' } as Record<string, string>)[d.slug] ?? d.covers![0]!;
export const Photo = ({ d, large, eager, className }: { d: Destination; large?: boolean; eager?: boolean; className?: string }) => { const c = faceOf(d), p = photoOf(c); return <img src={`${base}/photos/${c}-${large ? 'l' : 's'}.webp`} alt="" width={large ? 1000 : 400} height={large ? 1389 : 556} loading={eager ? 'eager' : 'lazy'} draggable={false} className={cx('object-cover', className)} style={{ objectPosition: p.focus }} />; };

export function PlaceSearch({ onPick, onEmpty, go = 'Explore eSIM plans' }: { onPick: (d: Destination) => void; onEmpty: () => void; go?: string }) {
  const [q, setQ] = useState(''), [at, setAt] = useState(0), [open, setOpen] = useState(false);
  const id = useId(), hits = searchPlaces(q).slice(0, 6), show = open && !!q.trim();
  return (
    <form role="search" className="relative w-full text-left" onSubmit={(e) => { e.preventDefault(); if (!q.trim()) onEmpty(); else if (hits[at]) onPick(hits[at]); else setOpen(true); }} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <div className="flex rounded-[28px] bg-white p-2 shadow-[0_10px_34px_rgb(0_53_34/0.16)] focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-emerald max-sm:flex-col sm:rounded-full"><label className="flex min-h-13 min-w-0 flex-1 items-center gap-3 px-4"><Search size={22} aria-hidden className="shrink-0 text-forest" />
        <input role="combobox" aria-label="Where are you going?" placeholder="Where are you going?" aria-expanded={show} aria-controls={id} aria-autocomplete="list" aria-activedescendant={show && hits[at] ? `${id}-${at}` : undefined} autoComplete="off" value={q} onChange={(e) => { setQ(e.target.value); setAt(0); setOpen(true); }} onFocus={() => setOpen(true)} onKeyDown={(e) => { const n = Math.max(1, hits.length); if (e.key === 'ArrowDown') { e.preventDefault(); setAt((at + 1) % n); } else if (e.key === 'ArrowUp') { e.preventDefault(); setAt((at - 1 + n) % n); } else if (e.key === 'Escape') setOpen(false); }} className="min-w-0 flex-1 bg-transparent text-lg text-ink outline-none placeholder:text-muted" /></label>
        <Button type="submit" size="lg" className="whitespace-nowrap">{go}<ArrowRight size={20} aria-hidden /></Button></div>
      <div className={cx('absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded-[22px] bg-white text-ink shadow-[0_14px_40px_rgb(0_53_34/0.24)]', !show && 'hidden')}><ul id={id} role="listbox" aria-label="Matching places">{hits.map((d, i) => <li key={d.slug} id={`${id}-${i}`} role="option" aria-selected={i === at} onMouseEnter={() => setAt(i)} onMouseDown={(e) => { e.preventDefault(); onPick(d); }} className={cx('flex min-h-13 cursor-pointer items-center gap-3 px-5', i === at && 'bg-mint')}>{d.code && <Flag code={d.code} size={26} />}<span className="flex-1 font-medium">{d.name}</span>{d.covers && <span className="text-sm text-muted">{d.covers.length} countries</span>}</li>)}</ul>{!hits.length && <p className="px-5 py-4 text-muted">No place called “{q.trim()}”.</p>}</div>
    </form>
  );
}
