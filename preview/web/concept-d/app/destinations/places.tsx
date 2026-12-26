'use client';
import { useState } from 'react';
import { destinations } from '@simrayu/mock-data';
import { Currency } from '@/components/chrome';
import { ButtonLink, Empty, cx } from '@/components/kit';
import { WindowLink } from '@/components/place-bits';

const views = ['All', 'Close to home', 'Work abroad', 'Study', 'Holidays', 'Pilgrimage', 'Several countries'] as const;
export function Places() {
  const [q, setQ] = useState(''), [view, setView] = useState<(typeof views)[number]>('All');
  const needle = q.trim().toLowerCase();
  const list = destinations.filter((d) => (view === 'All' || (view === 'Several countries' ? !!d.covers : d.tags?.includes(view))) && (!needle || d.name.toLowerCase().includes(needle)));
  return (
    <div className="bg-mint"><div className="mx-auto max-w-[1360px] px-4 pt-10 pb-20 sm:px-8 sm:pt-14">
      <h1 className="text-5xl leading-none sm:text-7xl">Every view</h1>
      <div className="mt-7 flex flex-wrap items-center gap-3"><input type="search" aria-label="Find a place" placeholder="Type a country" value={q} onChange={(e) => { setQ(e.target.value); setView('All'); }} className="min-h-12 w-full rounded-full border-2 border-pine bg-white px-5 text-lg placeholder:text-muted sm:w-72" /><Currency className="bg-white! lg:hidden" /></div>
      <div role="group" aria-label="Kind of trip" className="mt-4 flex flex-wrap gap-2">{views.map((v) => <button key={v} type="button" aria-pressed={view === v} onClick={() => { setView(v); setQ(''); }} className={cx('min-h-11 rounded-full px-4 font-semibold', view === v ? 'bg-pine text-white' : 'bg-white text-pine hover:bg-lime')}>{v}</button>)}</div>
      <p role="status" className="mt-6 text-pine">{list.length} {list.length === 1 ? 'place' : 'places'}</p>
      {list.length ? <ul className="mt-5 grid grid-cols-2 gap-x-4 gap-y-9 sm:grid-cols-3 sm:gap-x-7 md:grid-cols-4 lg:grid-cols-6">{list.map((d, i) => <li key={d.slug}><WindowLink d={d} eager={i < 6} /></li>)}</ul> : <div className="mt-6 max-w-xl"><Empty title={`No place called “${q.trim()}”`} action={<ButtonLink href="/destinations/global">See the global plan</ButtonLink>}>Check the spelling. We may not cover it yet.</Empty></div>}
    </div></div>
  );
}
