'use client';
import Link from 'next/link';
import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { ButtonLink, Card, DayBars, Empty, PageHead, Panel, RankBars, Segmented } from '@simrayu/kit/portal';
import { dayList, destinationBySlug, isRevenue, needsAttention, totals } from '@simrayu/mock-data';
import { Label, npr } from '@/components/order-table';
import { PlaceMark } from '@/components/place-mark';
import { useOps } from '@/lib/store';

const shortNpr = (n: number) => { const v = n / 100; return v >= 1000 ? `${v / 1000}k` : String(v); };
const periods = { '1': 'today', '7': 'in the last 7 days', '30': 'in the last 30 days' } as const;
export default function Dashboard() {
  const { orders } = useOps();
  const [range, setRange] = useState<keyof typeof periods>('30');
  const days = dayList(Number(range)), list = orders.filter((o) => o.date >= days[0]), t = totals(list), todo = orders.filter(needsAttention);
  const by = new Map<string, number>();
  list.filter(isRevenue).forEach((o) => by.set(o.plan.destination, (by.get(o.plan.destination) ?? 0) + o.totalNpr));
  const top = [...by].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([s, value]) => { const d = destinationBySlug(s)!; return { label: d.name, value, mark: <PlaceMark d={d} /> }; });
  return (
    <><PageHead title="Dashboard" actions={<Segmented label="Period" value={range} onChange={setRange} options={[{ value: '1', label: 'Today' }, { value: '7', label: '7 days' }, { value: '30', label: '30 days' }]} />}>What needs a person now, and how sales are going.</PageHead>
      <div className="grid items-start gap-5 xl:grid-cols-[1.75fr_1fr]">
        <Card as="section" className="pb-2.5"><h2 className="px-5 pt-5 pb-3 text-2xl sm:px-7 sm:pt-7">Needs a person ({todo.length})</h2>
          {todo.length ? <ul>{todo.map((o) => <li key={o.id} className="mx-2.5 border-t border-mint sm:mx-4"><Link href={o.gateway === 'Bank transfer' && o.payment === 'pending' ? '/transfers' : `/orders/${o.id}`} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 rounded-[12px] px-2.5 py-3.5 hover:bg-mint/60 sm:px-3 lg:grid-cols-[84px_1fr_auto_auto]"><strong className="font-display text-lg text-pine max-lg:order-1">{o.id}</strong><span className="max-lg:order-3 max-lg:col-span-2">{o.note}</span><span className="max-lg:order-2"><Label o={o} /></span><ChevronRight aria-hidden size={19} className="text-forest max-lg:hidden" /></Link></li>)}</ul> : <div className="px-5 pb-3"><Empty title="All clear">Nothing is waiting for a person.</Empty></div>}</Card>
        <Panel><h2 className="text-lg text-lime!">Revenue {periods[range]}</h2><p className="mt-1 font-display text-5xl leading-none font-extrabold tracking-tight">{npr(t.revenue)}</p><p className="mt-2 text-mint">Paid and not refunded</p>
          <dl className="mt-6">{[['Profit after supplier and fees', npr(t.profit), t.revenue ? `${((t.profit / t.revenue) * 100).toFixed(1)}% of revenue, before tax` : 'No revenue yet'], ['Orders', String(t.orders), `${t.delivered} delivered`], ['Refunds', String(t.refunds), 'Finished or in progress']].map(([k, v, n]) => <div key={k} className="flex items-center justify-between gap-4 border-t border-white/15 py-3.5"><dt className="font-semibold">{k}<span className="block text-[15px] font-normal text-mint">{n}</span></dt><dd className="tnum font-display text-2xl font-bold whitespace-nowrap">{v}</dd></div>)}</dl>
          <div className="mt-5 flex flex-wrap gap-2.5"><ButtonLink href="/orders" variant="lime">See all orders</ButtonLink><ButtonLink href="/reports" className="border border-white/50 bg-transparent! hover:bg-white/10!">Reports</ButtonLink></div></Panel>
      </div>
      <div className="mt-5 grid items-start gap-5 xl:grid-cols-[1.75fr_1fr]">
        {range === '1' ? <Card className="p-5 sm:p-7"><h2 className="text-2xl">Revenue by day</h2><p className="mt-2 text-muted">Choose 7 or 30 days to see a trend.</p></Card> : <DayBars title="Revenue by day" note="NPR, paid and not refunded" head={['Day', 'Revenue']} data={days.map((d) => ({ label: d.slice(5).split('-').reverse().join('/'), value: list.filter((o) => o.date === d && isRevenue(o)).reduce((a, o) => a + o.totalNpr, 0) }))} format={npr} short={shortNpr} />}
        <RankBars title="Top destinations" note="By revenue" head={['Destination', 'Revenue']} data={top} format={npr} />
      </div></>
  );
}
