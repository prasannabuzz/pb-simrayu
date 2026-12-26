'use client';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { destinations, formatMoney, fromPrice, orderLabel } from '@simrayu/mock-data';
import { PlaceMark } from './bits';
import { answered } from './chat';
import { ButtonLink, Empty, cx } from './kit';
import { planOf, useStore } from '@/lib/store';

const row = 'grid min-h-18 grid-cols-[48px_1fr_auto] items-center gap-3 px-4 py-2.5 text-white hover:bg-forest aria-[current]:bg-forest sm:px-5';
/** Every place as a conversation you could open. */
export function PlaceList({ active, heading: H = 'h2' }: { active?: string; heading?: 'h1' | 'h2' }) {
  const [q, setQ] = useState(''), { money } = useStore();
  const list = destinations.filter((d) => d.name.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="px-4 pt-5 pb-3 sm:px-5"><H className="text-3xl text-white!">Places</H><input type="search" aria-label="Find a place" placeholder="Find a place" value={q} onChange={(e) => setQ(e.target.value)} className="mt-3 min-h-11 w-full rounded-full bg-white px-4 text-ink placeholder:text-muted" /><p role="status" className="sr-only">{list.length} places</p></div>
      {list.length ? <ul className="talk min-h-0 flex-1 overflow-y-auto" tabIndex={-1}>{list.map((d) => <li key={d.slug}><Link href={`/destinations/${d.slug}`} onClick={answered} aria-current={active === d.slug ? 'page' : undefined} className={row}><PlaceMark d={d} className="size-12" /><span className="min-w-0"><strong className="block truncate">{d.name}</strong><span className="block truncate text-sm text-mint">{d.note}</span></span><span className="tnum text-right text-sm text-mint">from<br />{money(fromPrice(d.slug))}</span></Link></li>)}</ul>
        : <div className="m-4 rounded-card bg-white p-5 [&_h2]:text-pine!"><Empty title={`No place called “${q.trim()}”`} action={<ButtonLink href="/destinations/global">See the global plan</ButtonLink>}>Check the spelling. We may not cover it yet.</Empty></div>}
    </div>
  );
}
export function OrderList({ active }: { active?: string }) {
  const { orders } = useStore();
  return <div className="flex h-full min-h-0 flex-col"><h2 className="px-4 pt-5 pb-3 text-3xl text-white! sm:px-5">Your orders</h2><ul className="talk min-h-0 flex-1 overflow-y-auto" tabIndex={-1}>{orders.map((o) => { const p = planOf(o), d = destinations.find((x) => x.slug === p.destination)!; return <li key={o.id}><Link href={`/orders/${o.id}`} aria-current={active === o.id ? 'page' : undefined} className={row}><PlaceMark d={d} className="size-12" /><span className="min-w-0"><strong className="block truncate">{p.name}{o.topUpFor && ' top-up'}</strong><span className="block truncate text-sm text-mint">{orderLabel(o).label}</span></span><span className="tnum text-right text-sm text-mint">{formatMoney(o.amount, o.currency)}</span></Link></li>; })}</ul></div>;
}
/** Two panes on a computer, the conversation alone on a phone. */
export const Shell = ({ side, children }: { side: ReactNode; children: ReactNode }) => <div className="on-dark grid bg-pine lg:grid-cols-[380px_1fr]"><aside aria-label="List" className="hidden h-[calc(100svh-var(--bars))] min-h-[520px] border-r border-white/15 lg:block">{side}</aside>{children}</div>;
