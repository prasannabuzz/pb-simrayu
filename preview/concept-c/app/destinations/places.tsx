'use client';
import { useState } from 'react';
import { destinations } from '@simrayu/mock-data';
import { Currency } from '@/components/chrome';
import { AreaButtons } from '@/components/home';
import { ButtonLink, Empty } from '@/components/kit';
import { MapPage } from '@/components/map';
import { PlaceLine } from '@/components/trip';
import { areas, placesIn, type AreaId } from '@/lib/map';

const wide = destinations.filter((d) => d.kind !== 'country');
export function Places() {
  const [q, setQ] = useState(''), [area, setArea] = useState<AreaId | null>(null), [hot, setHot] = useState<string | null>(null);
  const has = (n: string) => n.toLowerCase().includes(q.trim().toLowerCase());
  const groups = areas.filter((a) => !area || a.id === area).map((a) => ({ name: a.name, list: placesIn(a.id).filter((d) => has(d.name)) })).filter((g) => g.list.length);
  const found = groups.flatMap((g) => g.list), multi = area ? [] : wide.filter((d) => has(d.name) || (q.trim() && found.some((f) => d.covers!.includes(f.code!))));
  return (
    <MapPage area={area} onArea={(a) => { setArea(a); setQ(''); }} hot={hot}>
      <h1 className="text-[42px] leading-[1.02] sm:text-5xl">Every place we cover</h1>
      <input type="search" aria-label="Find a place" placeholder="Type a country" value={q} onChange={(e) => { setQ(e.target.value); setArea(null); }} className="mt-6 min-h-14 w-full rounded-[12px] border-2 border-pine px-4 text-lg placeholder:text-muted" />
      <div className="mt-4"><AreaButtons area={area} onArea={(a) => { setArea(a); setQ(''); }} /></div>
      <Currency className="mt-6 w-fit lg:hidden" />
      {[...groups, ...(multi.length ? [{ name: 'Several countries, one eSIM', list: multi }] : [])].map((g) => <section key={g.name} className="mt-8"><h2 className="mb-2 text-2xl">{g.name}</h2><ul className="border-t-2 border-pine">{g.list.map((d) => <li key={d.slug}><PlaceLine d={d} onHot={setHot} /></li>)}</ul></section>)}
      {!found.length && !multi.length && <div className="mt-6"><Empty title={`No place called “${q.trim()}”`} action={<ButtonLink href="/destinations/global">See the global plan</ButtonLink>}>Check the spelling. We may not cover it yet.</Empty></div>}
    </MapPage>
  );
}
