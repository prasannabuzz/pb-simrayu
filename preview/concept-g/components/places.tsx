'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Earth, Map, MapPin, Rocket } from 'lucide-react';
import { destinations, fromPrice, type Destination } from '@simrayu/mock-data';
import { PlaceMark } from './bits';
import { ButtonLink, Lines } from './kit';
import { useStore } from '@/lib/store';

export function PlaceRow({ d }: { d: Destination }) {
  const { money } = useStore();
  return <li><Link href={`/destinations/${d.slug}`} className="flex min-h-18 items-center gap-3.5 rounded-[16px] bg-white px-4 text-pine shadow-soft transition-shadow hover:shadow-[0_0_0_2.5px_var(--color-pine)]"><PlaceMark d={d} /><strong className="min-w-0 flex-1 text-[17px] leading-tight">{d.name}{d.covers && <span className="block text-sm font-normal">{d.covers.length} countries</span>}</strong><span className="tnum text-right leading-tight font-semibold whitespace-nowrap"><span className="block text-xs font-normal">from</span>{money(fromPrice(d.slug))}</span></Link></li>;
}
const kinds = {
  popular: { tab: 'Popular', icon: <Rocket size={20} aria-hidden />, title: 'Popular from Nepal', sub: 'A good place to start looking.', list: destinations.filter((d) => d.kind === 'country' && d.popular).sort((a, b) => a.popular! - b.popular!) },
  country: { tab: 'Local', icon: <MapPin size={20} aria-hidden />, title: 'One country', sub: 'The lowest price when you’re staying in one place.', list: destinations.filter((d) => d.kind === 'country').sort((a, b) => a.name.localeCompare(b.name)) },
  region: { tab: 'Regional', icon: <Map size={20} aria-hidden />, title: 'Several countries nearby', sub: 'One eSIM that keeps working when you cross a border.', list: destinations.filter((d) => d.kind === 'region') },
  global: { tab: 'Global', icon: <Earth size={20} aria-hidden />, title: 'Around the world', sub: 'For long trips and people who don’t know where next.', list: destinations.filter((d) => d.kind === 'global') },
};
type PlaceKind = keyof typeof kinds;
/** The big green panel with four kinds of eSIM. */
export function PlacePanel({ start = 'popular', all }: { start?: string; all?: boolean }) {
  const [k, set] = useState<PlaceKind>(start in kinds ? (start as PlaceKind) : 'popular'), x = kinds[k];
  return (
    <div className="rounded-[36px] bg-lime px-4 pt-6 pb-10 sm:rounded-[64px] sm:px-12 sm:pt-10 sm:pb-14">
      <Lines label="Kind of eSIM" value={k} onChange={set} options={(Object.keys(kinds) as PlaceKind[]).map((v) => ({ value: v, label: kinds[v].tab, icon: kinds[v].icon }))} />
      <div className="mt-7 mb-6 flex flex-wrap items-center justify-between gap-4"><div><h2 className="text-3xl sm:text-4xl">{x.title}</h2><p className="mt-1 text-pine">{x.sub}</p></div>{all && <ButtonLink href="/destinations?type=country" variant="secondary" className="border-0!">View all locations</ButtonLink>}</div>
      <ul className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">{x.list.map((d) => <PlaceRow key={d.slug} d={d} />)}</ul>
    </div>
  );
}
