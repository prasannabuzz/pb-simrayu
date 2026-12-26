'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Earth, MapPin, Rocket } from 'lucide-react';
import { destinations, fromPrice, type Destination } from '@simrayu/mock-data';
import { PlaceMark } from './bits';
import { ButtonLink, Empty, Flag, Lines } from './kit';
import { Scene } from './scene';
import { useStore } from '@/lib/store';

export const popular = destinations.filter((d) => d.kind === 'country' && d.popular).sort((a, b) => a.popular! - b.popular!);
export const wide = destinations.filter((d) => d.kind !== 'country');
const lift = 'bg-white text-charcoal shadow-soft transition-shadow hover:shadow-[0_0_0_2.5px_var(--color-rhododendron)]';

export function PlaceRow({ d }: { d: Destination }) {
  const { money } = useStore();
  return <li><Link href={`/destinations/${d.slug}`} className={`flex min-h-18 items-center gap-3.5 rounded-[16px] px-4 ${lift}`}><PlaceMark d={d} /><strong className="min-w-0 flex-1 font-display text-lg leading-tight">{d.name}{d.covers && <span className="block font-sans text-sm font-normal">{d.covers.length} countries</span>}</strong><span className="tnum text-right leading-tight font-semibold whitespace-nowrap"><span className="block text-xs font-normal">from</span>{money(fromPrice(d.slug))}</span></Link></li>;
}
/** A plan for several countries: a drawing, the flags it covers and the lowest price. */
export function WideCard({ d, className }: { d: Destination; className?: string }) {
  const { money } = useStore();
  return (
    <li className={className}><Link href={`/destinations/${d.slug}`} className={`flex h-full flex-col overflow-hidden rounded-[24px] ${lift}`}><Scene place={d.slug} className="h-32" />
      <span className="flex flex-1 flex-col p-6"><strong className="font-display text-2xl leading-tight font-extrabold">{d.name}</strong><span className="mt-1 text-stone">{d.note}</span>
        <span className="mt-auto flex items-end justify-between gap-3 pt-5"><span className="flex flex-wrap items-center gap-1.5">{d.covers!.slice(0, 5).map((c) => <Flag key={c} code={c} size={24} />)}{d.covers!.length > 5 && <span className="text-sm text-stone">+{d.covers!.length - 5}</span>}</span><span className="tnum font-semibold whitespace-nowrap text-rhododendron">from {money(fromPrice(d.slug))}</span></span></span></Link></li>
  );
}
const kinds = {
  popular: { tab: 'Popular', icon: <Rocket size={20} aria-hidden />, title: 'Popular from Nepal', list: popular },
  country: { tab: 'One country', icon: <MapPin size={20} aria-hidden />, title: 'One country', list: destinations.filter((d) => d.kind === 'country').sort((a, b) => a.name.localeCompare(b.name)) },
  several: { tab: 'Several countries', icon: <Earth size={20} aria-hidden />, title: 'Several countries', list: wide },
};
type PlaceKind = keyof typeof kinds;
/** Every place, under three tabs. Typing a name looks through all of them. */
export function Browse({ start }: { start: string }) {
  const [k, set] = useState<PlaceKind>(start === 'region' || start === 'global' ? 'several' : start in kinds ? (start as PlaceKind) : 'popular'), [q, setQ] = useState('');
  const t = q.trim().toLowerCase(), list = t ? [...kinds.country.list, ...wide].filter((d) => d.name.toLowerCase().includes(t)) : kinds[k].list;
  return (
    <>
      <div className="mt-8 grid items-end gap-5 lg:grid-cols-[1fr_300px]">
        <Lines label="Kind of eSIM" value={t ? ('' as PlaceKind) : k} onChange={(v) => { set(v); setQ(''); }} options={(Object.keys(kinds) as PlaceKind[]).map((v) => ({ value: v, label: kinds[v].tab, icon: kinds[v].icon }))} />
        <input type="search" aria-label="Filter by name" placeholder="Filter by name" value={q} onChange={(e) => setQ(e.target.value)} className="min-h-12 min-w-0 rounded-full border border-charcoal/40 bg-white px-5 placeholder:text-stone" />
      </div>
      <h2 className="sr-only">{t ? 'Matching places' : kinds[k].title}</h2>
      <p role="status" className="mt-6 mb-4 text-stone">{list.length} {list.length === 1 ? 'place' : 'places'}</p>
      {!list.length ? <Empty title={`No place called “${q.trim()}”`} action={<ButtonLink href="/destinations/global">See the global plans</ButtonLink>}>A plan for several countries may still cover it.</Empty>
        : !t && k === 'several' ? <ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">{list.map((d) => <WideCard key={d.slug} d={d} />)}</ul>
        : <ul className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">{list.map((d) => <PlaceRow key={d.slug} d={d} />)}</ul>}
    </>
  );
}
