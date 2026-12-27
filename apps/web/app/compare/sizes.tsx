'use client';
import { useState } from 'react';
import { bySize, planTitle, type Plan } from '@/lib/plans';
import { Page, Title } from '@/components/chrome';
import { yesNo } from '@/components/bits';
import { Select, usePlaceOptions } from '@/components/dropdown';
import { Button, ButtonLink, cx } from '@/components/kit';
import { usePlace, usePlans, useStore } from '@/lib/store';
export function Sizes({ start }: { start: { slug: string; plans: Plan[] } }) {
  const [slug, setSlug] = useState(start.slug), { shown, loading, failed, retry } = usePlans(slug, start);
  const { money } = useStore();
  const place = usePlace(slug), plans = [...(shown?.plans ?? [])].sort(bySize);
  const cell = 'px-3 py-4 whitespace-nowrap first:pl-0';
  return (
    <Page><Title sub="Cost per GB makes the sizes easy to compare.">Plans for {place?.name}</Title>
      <div className="max-w-xs"><Select label="Place" value={slug} options={usePlaceOptions()} onChange={setSlug} /></div>
      {failed ? <div role="alert" className="mt-8 rounded-card bg-danger-soft p-6"><p className="font-semibold text-danger">We couldn’t load these plans.</p><Button variant="secondary" className="mt-4" onClick={retry}>Try again</Button></div> :
      <div aria-busy={loading} inert={loading} className={cx('transition-opacity', loading && 'opacity-50', 'mt-8 overflow-x-auto rounded-card bg-white p-5 shadow-soft sm:p-7')} tabIndex={0} role="region" aria-label="All sizes"><table className="w-full min-w-[720px] text-left"><thead><tr className="border-b-2 border-pine text-sm">{['Data', 'Lasts', 'Price', 'Per GB', 'Calls and texts', 'Top-ups'].map((h) => <th key={h} scope="col" className={cell}>{h}</th>)}<td /></tr></thead>
        <tbody>{plans.map((p) => <tr key={p.id} className="border-b border-mint"><th scope="row" className={`${cell} font-display text-2xl font-extrabold text-pine`}>{planTitle(p)}</th><td className={cell}>{p.days} days</td><td className={`${cell} tnum font-semibold`}>{money(p.price)}</td><td className={`${cell} tnum text-muted`}>{p.dataGb ? money({ NPR: Math.round(p.price.NPR / p.dataGb), USD: Math.round(p.price.USD / p.dataGb) }) : 'No limit'}</td><td className={cell}>{p.voiceMin === null ? 'Data only' : `${p.voiceMin} min, ${p.sms ?? 0} texts`}</td><td className={cell}>{yesNo(p.topUp)}</td><td className="py-3 text-right"><ButtonLink href={`/plans/${p.id}`} size="sm" variant="secondary" aria-label={`Choose ${p.name}, ${p.days} days`}>Choose</ButtonLink></td></tr>)}</tbody></table></div>}
    </Page>
  );
}
