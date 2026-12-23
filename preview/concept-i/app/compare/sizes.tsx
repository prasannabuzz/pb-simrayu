'use client';
import { useState } from 'react';
import { destinationBySlug, destinations, planTitle, plansFor } from '@simrayu/mock-data';
import { Page, Title } from '@/components/chrome';
import { ButtonLink, Select } from '@/components/kit';
import { useStore } from '@/lib/store';
export function Sizes({ start }: { start: string }) {
  const [slug, setSlug] = useState(start);
  const { money } = useStore();
  const d = destinationBySlug(slug)!;
  const cell = 'px-3 py-4 whitespace-nowrap first:pl-0';
  return (
    <Page><Title sub="Cost per GB makes the sizes easy to compare.">Plans for {d.name}</Title>
      <div className="max-w-xs"><Select label="Place" value={slug} onChange={(e) => setSlug(e.target.value)}>{[...destinations].sort((a, b) => a.name.localeCompare(b.name)).map((x) => <option key={x.slug} value={x.slug}>{x.name}</option>)}</Select></div>
      <div className="mt-8 overflow-x-auto rounded-card bg-white p-5 shadow-soft sm:p-7" tabIndex={0} role="region" aria-label="All sizes"><table className="w-full min-w-[720px] text-left"><thead><tr className="border-b-2 border-pine text-sm">{['Data', 'Lasts', 'Price', 'Per GB', 'Calls and texts', 'Top-ups'].map((h) => <th key={h} scope="col" className={cell}>{h}</th>)}<td /></tr></thead>
        <tbody>{plansFor(slug).map((p) => <tr key={p.id} className="border-b border-mint"><th scope="row" className={`${cell} font-display text-2xl font-extrabold text-pine`}>{planTitle(p)}</th><td className={cell}>{p.days} days</td><td className={`${cell} tnum font-semibold`}>{money(p.price)}</td><td className={`${cell} tnum text-muted`}>{p.dataGb ? money({ NPR: Math.round(p.price.NPR / p.dataGb), USD: Math.round(p.price.USD / p.dataGb) }) : 'No limit'}</td><td className={cell}>{p.voiceMin === null ? 'Data only' : `${p.voiceMin} min, ${p.sms} texts`}</td><td className={cell}>{p.topUp ? 'Yes' : 'No'}</td><td className="py-3 text-right"><ButtonLink href={`/plans/${p.id}`} size="sm" variant="secondary" aria-label={`Choose ${p.name}, ${p.days} days`}>Choose</ButtonLink></td></tr>)}</tbody></table></div>
    </Page>
  );
}
