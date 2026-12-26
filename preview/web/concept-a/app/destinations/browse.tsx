'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ButtonLink, Empty, Segmented } from '@simrayu/ui';
import { destinations, type DestinationKind } from '@simrayu/mock-data';
import { Page, Title } from '@/components/chrome';
import { DestinationCard, RegionCard } from '@/components/shop';

export function Browse({ type }: { type: DestinationKind }) {
  const router = useRouter();
  const [q, setQ] = useState('');
  const list = destinations.filter((d) => d.kind === type && d.name.toLowerCase().includes(q.trim().toLowerCase())).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <Page>
      <Title sub="Choose one country, a region, or a plan that works almost everywhere.">Where to?</Title>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Segmented label="Type of destination" value={type} onChange={(v) => router.push(v === 'country' ? '/destinations' : `/destinations?type=${v}`, { scroll: false })} options={[{ value: 'country', label: 'Countries' }, { value: 'region', label: 'Regions' }, { value: 'global', label: 'Global' }]} />
        {type === 'country' && <input type="search" aria-label="Filter countries" placeholder="Filter by name" value={q} onChange={(e) => setQ(e.target.value)} className="min-h-11 min-w-0 flex-1 rounded-full border border-forest/35 bg-white px-5 placeholder:text-muted sm:max-w-xs" />}
      </div>
      {type === 'country' ? <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{list.map((d) => <DestinationCard key={d.slug} d={d} />)}</div> : <><h2 className="sr-only">{type === 'region' ? 'Regions' : 'Global plans'}</h2><div className="grid gap-4 md:grid-cols-2">{list.map((d) => <RegionCard key={d.slug} d={d} />)}</div></>}
      {!list.length && <Empty title={`No country called “${q}”`} action={<ButtonLink href="/destinations/global">See global plans</ButtonLink>}>A regional or global plan may still cover it.</Empty>}
    </Page>
  );
}
