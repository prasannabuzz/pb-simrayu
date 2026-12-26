'use client';
import { useState } from 'react';
import { destinations } from '@simrayu/mock-data';
import { Page, Title } from '@/components/chrome';
import { ButtonLink, Empty } from '@/components/kit';
import { PlaceRow } from '@/components/shop';

const wide = destinations.filter((d) => d.kind !== 'country');
const countries = destinations.filter((d) => d.kind === 'country').sort((a, b) => a.name.localeCompare(b.name));
export function Places() {
  const [q, setQ] = useState('');
  const has = (n: string) => n.toLowerCase().includes(q.trim().toLowerCase());
  const list = countries.filter((d) => has(d.name)), multi = wide.filter((d) => has(d.name) || (q.trim() && d.covers!.some((c) => list.some((x) => x.code === c))));
  const letters = [...new Set(list.map((d) => d.name[0]))];
  return (
    <Page>
      <Title>Every place we cover</Title>
      <input type="search" aria-label="Find a place" placeholder="Type a country" value={q} onChange={(e) => setQ(e.target.value)} className="min-h-14 w-full max-w-xl rounded-card border-2 border-forest px-4 text-xl placeholder:text-muted" />
      <div className="mt-12 grid gap-14 lg:grid-cols-[2fr_1fr] lg:gap-16">
        <section><h2 className="mb-5 text-3xl">Countries</h2>
          {list.length ? <div className="gap-10 sm:columns-2">{letters.map((l) => <div key={l} className="mb-7 break-inside-avoid"><h3 className="border-b-2 border-pine pb-1 text-xl">{l}</h3><ul>{list.filter((d) => d.name[0] === l).map((d) => <li key={d.slug}><PlaceRow d={d} /></li>)}</ul></div>)}</div> : <Empty title={`No country called “${q}”`} action={<ButtonLink href="/destinations/global">See global plans</ButtonLink>}>A regional or global plan may still cover it.</Empty>}
        </section>
        <section><h2 className="mb-5 text-3xl">More than one country</h2><p className="mb-3 text-muted">One eSIM for the whole trip.</p>{multi.length ? <ul className="border-t-2 border-pine">{multi.map((d) => <li key={d.slug}><PlaceRow d={d} /></li>)}</ul> : <p className="text-muted">None match.</p>}</section>
      </div>
    </Page>
  );
}
