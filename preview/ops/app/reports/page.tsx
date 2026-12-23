'use client';
import { useState } from 'react';
import { Button, Card, PageHead, RankBars, Rows, Segmented, downloadCsv } from '@simrayu/ui';
import { dayList, destinationBySlug, isRevenue, totals } from '@simrayu/mock-data';
import { npr } from '@/components/order-table';
import { useOps } from '@/lib/store';
export default function Reports() {
  const { orders } = useOps(); const [r, setR] = useState<'7' | '30'>('30'); const start = dayList(+r)[0]; const list = orders.filter((o) => o.date >= start); const t = totals(list); const kept = list.filter(isRevenue);
  const group = (key: (o: (typeof list)[number]) => string) => { const m = new Map<string, number>(); kept.forEach((o) => m.set(key(o), (m.get(key(o)) ?? 0) + o.totalNpr)); return [...m].sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value })); };
  const dest = group((o) => destinationBySlug(o.plan.destination)!.name);
  return <><PageHead title="Reports" actions={<><Segmented label="Period" value={r} onChange={setR} options={[{ value: '7', label: '7 days' }, { value: '30', label: '30 days' }]} /><Button variant="secondary" onClick={() => downloadCsv('sales-by-destination-sample', [['Destination', 'Revenue NPR'], ...dest.map((d) => [d.label, d.value / 100])])}>Export CSV</Button></>}>From {start} to 2026-12-22.</PageHead><div className="grid gap-4 lg:grid-cols-2"><Card className="p-5"><h2 className="text-lg">Profit and loss</h2><Rows items={[['Revenue', npr(t.revenue)], ['Supplier cost', `– ${npr(t.cost)}`], ['Payment fees', `– ${npr(t.fees)}`], [<strong key="p">Profit before tax and running costs</strong>, <strong key="v">{npr(t.profit)}</strong>]]} /><p className="mt-3 text-sm text-muted">Counts paid orders that weren’t refunded. Supplier cost counts once the eSIM is issued. Partial refunds are not subtracted in this sample.</p></Card><RankBars title="By payment method" data={group((o) => o.gateway)} head={['Method', 'Revenue']} format={npr} /><RankBars title="By destination" data={dest} head={['Destination', 'Revenue']} format={npr} /><RankBars title="By plan size" data={group((o) => (o.plan.dataGb === null ? 'Unlimited' : `${o.plan.dataGb} GB`))} head={['Size', 'Revenue']} format={npr} /></div></>;
}
