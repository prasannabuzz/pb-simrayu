'use client';
import { useState } from 'react';
import { Button, DataTable, PageHead, useToast, type Column } from '@simrayu/kit/portal';
import { destinationBySlug, destinations, formatMoney, marginPercent, plans, type Plan } from '@simrayu/mock-data';
import { PlaceMark } from '@/components/place-mark';
import { useOps } from '@/lib/store';
export default function Catalogue() {
  const [hidden, setHidden] = useState<string[]>([]); const { log } = useOps(); const toast = useToast();
  const cols: Column<Plan>[] = [
    { key: 'name', header: 'Plan', wide: true, cell: (p) => { const d = destinationBySlug(p.destination)!; return <span className="inline-flex items-center gap-3 font-semibold"><PlaceMark d={d} />{p.name}</span>; }, value: (p) => p.name }, { key: 'days', header: 'Days', cell: (p) => p.days, value: (p) => p.days, align: 'right' },
    { key: 'net', header: 'Network', cell: (p) => p.network, value: (p) => p.network }, { key: 'cost', header: 'Cost', cell: (p) => formatMoney(p.costCents, 'USD'), value: (p) => p.costCents / 100, align: 'right' },
    { key: 'npr', header: 'NPR price', cell: (p) => formatMoney(p.price.NPR, 'NPR'), value: (p) => p.price.NPR / 100, align: 'right' }, { key: 'usd', header: 'USD price', cell: (p) => formatMoney(p.price.USD, 'USD'), value: (p) => p.price.USD / 100, align: 'right' },
    { key: 'margin', header: 'Margin', cell: (p) => `${marginPercent(p.costCents, p.price.NPR).toFixed(1)}%`, value: (p) => Number(marginPercent(p.costCents, p.price.NPR).toFixed(1)), align: 'right' },
    { key: 'on', header: 'In shop', cell: (p) => { const off = hidden.includes(p.id); return <Button size="sm" variant={off ? 'secondary' : 'quiet'} aria-label={`${off ? 'Show' : 'Hide'} ${p.name}, ${p.days} days`} onClick={() => { setHidden(off ? hidden.filter((h) => h !== p.id) : [...hidden, p.id]); log(off ? 'Showed plan' : 'Hid plan', p.name); toast(off ? 'Back in the shop' : 'Hidden from the shop'); }}>{off ? 'Hidden. Show' : 'Hide'}</Button>; } },
  ];
  return <><PageHead title="Catalogue">Data, days and networks come from the supplier and can’t be edited. You control what the shop shows.</PageHead><DataTable label="Plans" rows={plans} columns={cols} rowKey={(p) => p.id} pageSize={15} exportName="catalogue-sample" searchLabel="Plan or network" search={(p) => `${p.name} ${p.network} ${destinationBySlug(p.destination)!.name}`} filters={[{ label: 'Type', options: (['country', 'region', 'global'] as const).map((k) => ({ label: k[0].toUpperCase() + k.slice(1), test: (p: Plan) => destinations.find((d) => d.slug === p.destination)!.kind === k })) }, { label: 'In shop', options: [{ label: 'Hidden', test: (p) => hidden.includes(p.id) }] }]} /></>;
}
