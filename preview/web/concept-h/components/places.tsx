'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { destinations, fromPrice, type Destination } from '@simrayu/mock-data';
import { Photo, PlaceSearch } from './bits';
import { Banner, wrap } from './chrome';
import { Segmented } from './kit';
import { useStore } from '@/lib/store';

export function PlaceCard({ d }: { d: Destination }) {
  const { money } = useStore();
  return <li><Link href={`/destinations/${d.slug}`} className="group flex items-center gap-4 rounded-card bg-white p-2.5 pr-4 text-pine shadow-soft hover:shadow-[0_0_0_2px_var(--color-pine)]"><Photo d={d} className="size-20 shrink-0 rounded-[17px]" /><span className="min-w-0 flex-1"><strong className="block font-display text-xl leading-tight font-semibold">{d.name}</strong><span className="tnum text-[15px] text-muted">{d.covers && `${d.covers.length} countries, `}from <span className="whitespace-nowrap">{money(fromPrice(d.slug))}</span></span></span><span className="grid size-10 shrink-0 place-items-center rounded-full bg-mint group-hover:bg-lime"><ArrowRight size={19} aria-hidden /></span></Link></li>;
}
type Show = 'all' | 'fav' | 'several' | 'work' | 'study';
const shows: Record<Show, [string, (d: Destination) => boolean]> = { all: ['All', () => true], fav: ['Popular', (d) => d.kind === 'country' && !!d.popular], several: ['Several countries', (d) => !!d.covers], work: ['Work abroad', (d) => !!d.tags?.includes('Work abroad')], study: ['Study', (d) => !!d.tags?.includes('Study')] };
export function Places({ start }: { start: string }) {
  const router = useRouter(), [show, setShow] = useState<Show>(start in shows ? (start as Show) : 'all'), [sort, setSort] = useState('name');
  const list = destinations.filter(shows[show][1]).sort((a, b) => (sort === 'price' ? fromPrice(a.slug).NPR - fromPrice(b.slug).NPR : a.name.localeCompare(b.name)));
  return (
    <div className={`${wrap} pt-6 pb-20`}><Banner title="Where are you going?" d={destinations.find((x) => x.slug === 'switzerland')}><div className="relative z-20 mt-6 max-w-[720px]"><PlaceSearch go="View plans" onPick={(d) => router.push(`/destinations/${d.slug}`)} onEmpty={() => document.getElementById('list')?.scrollIntoView()} /></div></Banner>
      <div id="list" className="mt-7 scroll-mt-28"><Segmented scroll label="Show places" value={show} onChange={setShow} options={(Object.keys(shows) as Show[]).map((v) => ({ value: v, label: shows[v][0] }))} /></div>
      <div className="mt-6 mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl sm:text-3xl"><span role="status">{list.length} places</span></h2><label className="flex items-center gap-2 font-semibold text-pine">Sort by<select value={sort} onChange={(e) => setSort(e.target.value)} className="min-h-11 rounded-full border border-pine/30 bg-white px-4 text-ink"><option value="name">Name</option><option value="price">Lowest price</option></select></label></div>
      <ul className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">{list.map((d) => <PlaceCard key={d.slug} d={d} />)}</ul></div>
  );
}
