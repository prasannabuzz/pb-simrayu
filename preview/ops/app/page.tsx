'use client';
import Link from 'next/link';
import { useState } from 'react';
import { ButtonLink, Card, DayBars, Empty, PageHead, RankBars, Segmented, Stat } from '@simrayu/ui';
import { dayList, destinationBySlug, isRevenue, needsAttention, totals } from '@simrayu/mock-data';
import { Label, npr } from '@/components/order-table';
import { useOps } from '@/lib/store';

const shortNpr = (n: number) => { const v = n / 100; return v >= 1000 ? `${v / 1000}k` : String(v); };
export default function Dashboard() {
  const { orders } = useOps();
  const [range, setRange] = useState<'1' | '7' | '30'>('30');
  const days = dayList(Number(range));
  const list = orders.filter((o) => o.date >= days[0]);
  const t = totals(list);
  const todo = orders.filter(needsAttention);
  const by = new Map<string, number>();
  list.filter(isRevenue).forEach((o) => by.set(o.plan.destination, (by.get(o.plan.destination) ?? 0) + o.totalNpr));
  return (
    <><PageHead title="Dashboard" actions={<Segmented label="Period" value={range} onChange={setRange} options={[{ value: '1', label: 'Today' }, { value: '7', label: '7 days' }, { value: '30', label: '30 days' }]} />}>What needs a person now, and how sales are going.</PageHead>
      <Card as="section" className="mb-6"><h2 className="px-5 pt-5 text-lg">Needs a person ({todo.length})</h2>
        {todo.length ? <ul className="mt-2 divide-y divide-mint/70">{todo.map((o) => <li key={o.id}><Link href={o.gateway === 'Bank transfer' && o.payment === 'pending' ? '/transfers' : `/orders/${o.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-5 py-3 hover:bg-mist"><span className="font-semibold text-forest">{o.id}</span><span className="min-w-48 flex-1 text-[15px]">{o.note}</span><Label o={o} /></Link></li>)}</ul> : <div className="p-5"><Empty title="All clear">Nothing is waiting for a person.</Empty></div>}</Card>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><Stat label="Orders" value={String(t.orders)} note={`${t.delivered} delivered`} /><Stat label="Revenue" value={npr(t.revenue)} note="Paid and not refunded" /><Stat label="Profit after supplier and fees" value={npr(t.profit)} note={t.revenue ? `${((t.profit / t.revenue) * 100).toFixed(1)}% of revenue, before tax` : 'No revenue yet'} /><Stat label="Refunds" value={String(t.refunds)} note="Finished or in progress" /></div>
      <div className="mt-4 grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        {range === '1' ? <Card className="p-5"><h2 className="text-lg">Revenue by day</h2><p className="mt-2 text-muted">Choose 7 or 30 days to see a trend.</p></Card> : <DayBars title="Revenue by day" note="NPR, paid and not refunded" head={['Day', 'Revenue']} data={days.map((d) => ({ label: d.slice(5).split('-').reverse().join('/'), value: list.filter((o) => o.date === d && isRevenue(o)).reduce((a, o) => a + o.totalNpr, 0) }))} format={npr} short={shortNpr} />}
        <RankBars title="Top destinations" note="By revenue" head={['Destination', 'Revenue']} data={[...by].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([s, v]) => ({ label: destinationBySlug(s)!.name, value: v }))} format={npr} />
      </div>
      <p className="mt-6"><ButtonLink href="/orders" variant="secondary">See all orders</ButtonLink></p></>
  );
}
