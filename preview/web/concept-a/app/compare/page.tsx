'use client';
import { X } from 'lucide-react';
import { ButtonLink, Empty } from '@simrayu/ui';
import { planById, type Plan } from '@simrayu/mock-data';
import { Page, Title } from '@/components/chrome';
import { activation, yesNo } from '@/components/shop';
import { useStore } from '@/lib/store';

export default function Compare() {
  const { compare, toggleCompare, money } = useStore();
  const list = compare.map(planById).filter((p): p is Plan => !!p);
  const rows: [string, (p: Plan) => string][] = [['Price', (p) => money(p.price)], ['Data', (p) => (p.dataGb === null ? 'Unlimited, fair use applies' : `${p.dataGb} GB`)], ['Lasts', (p) => `${p.days} days`], ['Days start', activation], ['Network', (p) => p.network], ['Speed', (p) => p.tech], ['Calls and texts', (p) => (p.voiceMin === null ? 'Data only' : `${p.voiceMin} min, ${p.sms} texts`)], ['Sharing', (p) => yesNo(p.hotspot)], ['Top-ups', (p) => (p.topUp ? 'Yes' : 'No')]];
  return (
    <Page><Title sub="Up to three plans, side by side.">Compare plans</Title>
      {!list.length ? <Empty title="Nothing to compare yet" action={<ButtonLink href="/destinations">Choose a destination</ButtonLink>}>Tick “Compare” on any plan and it will show up here.</Empty> :
        <div className="overflow-x-auto rounded-card border border-mint bg-white" tabIndex={0} role="region" aria-label="Plan comparison"><table className="w-full min-w-[560px] text-left"><thead><tr className="border-b border-mint align-top"><td className="w-36 p-4" />{list.map((p) => <th key={p.id} scope="col" className="p-4"><span className="flex items-start justify-between gap-2 font-display text-lg text-pine">{p.name}<button type="button" aria-label={`Remove ${p.name}`} onClick={() => toggleCompare(p.id)} className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-mist"><X size={18} /></button></span></th>)}</tr></thead><tbody>{rows.map(([l, v]) => <tr key={l} className="border-b border-mint/60"><th scope="row" className="p-4 text-sm font-semibold text-muted">{l}</th>{list.map((p) => <td key={p.id} className={l === 'Price' ? 'tnum p-4 font-display text-2xl font-bold text-pine' : 'p-4'}>{v(p)}</td>)}</tr>)}<tr><td />{list.map((p) => <td key={p.id} className="p-4"><ButtonLink href={`/plans/${p.id}`} aria-label={`Choose ${p.name}`}>Choose</ButtonLink></td>)}</tr></tbody></table></div>}
    </Page>
  );
}
