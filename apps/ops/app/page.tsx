'use client';
import Link from 'next/link';
import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { Badge, Button, ButtonLink, Can, Card, DayBars, Load, PageHead, Panel, RankBars, Segmented, ago, api, isoDay, rounded, useAct, useApi, useStaff } from '@simrayu/kit/portal';
import { Label } from '@/components/order-table';
import type { Alert, OrderRow, Paged, Sales, Summary } from '@/lib/types';

const shortNpr = (n: number) => { const v = n / 100; return v >= 1000 ? `${v / 1000}k` : String(v); };
const periods = { '1': 'today', '7': 'in the last 7 days', '30': 'in the last 30 days' } as const;
// On a phone the label moves to its own line when it does not fit beside the order number.
const row = 'flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 rounded-[12px] px-2.5 py-3.5 hover:bg-mint/60 sm:px-3 lg:grid lg:grid-cols-[auto_1fr_auto_auto]';

/** Why an order is in this list, in the words of what to do next. */
function why(o: OrderRow) {
  if (o.payment === 'review') return 'The payment doesn’t match. Decide what to do with it.';
  if (o.fulfilment === 'unknown') return 'The supplier didn’t answer clearly. Check before ordering again.';
  if (o.fulfilment === 'failed') return 'Paid, but the supplier couldn’t deliver.';
  if (o.delivery === 'send_failed') return 'The email with the eSIM didn’t arrive.';
  if (o.label === 'Refund requested') return 'A refund is waiting for a decision.';
  return o.method === 'bank_transfer' ? 'A bank transfer is waiting to be checked.' : 'A payment is waiting for a person.';
}
function Todo() {
  const { can } = useStaff(), list = useApi<Paged<OrderRow>>('/ops/orders?needsAttention=true&sort=oldest&size=8');
  return <Card as="section" className="pb-2.5"><h2 className="px-5 pt-5 pb-3 text-2xl sm:px-7 sm:pt-7">Needs a person{list.data && ` (${list.data.total})`}</h2>
    <Load from={list}>{({ items, total }) => items.length ? <><ul>{items.map((o) => <li key={o.id} className="mx-2.5 border-t border-mint sm:mx-4"><Link href={o.payment === 'processing' && o.method === 'bank_transfer' && can('finance.view') ? '/transfers' : `/orders/${o.id}`} className={row}><strong className="font-display text-lg whitespace-nowrap text-pine max-lg:order-1">{o.number}</strong><span className="max-lg:order-3 max-lg:w-full">{why(o)}</span><span className="max-lg:order-2"><Label label={o.label} /></span><ChevronRight aria-hidden size={19} className="text-forest max-lg:hidden" /></Link></li>)}</ul>{total > items.length && <p className="px-5 py-3 sm:px-7">Oldest first. <Link href="/orders" className="font-semibold text-forest underline underline-offset-4">See the others in Orders</Link></p>}</> : <p className="px-5 pb-5 text-muted sm:px-7">Nothing is waiting for a person.</p>}</Load></Card>;
}
function Alerts() {
  const list = useApi<Paged<Alert>>('/ops/alerts?size=8'), { act, busy } = useAct();
  if (!list.data?.total) return null;
  return <Card as="section" className="mb-5 pb-2.5"><h2 className="px-5 pt-5 pb-3 text-2xl sm:px-7 sm:pt-7">Alerts ({list.data.total})</h2><ul>{list.data.items.map((a) => <li key={a.id} className="mx-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-mint py-3.5 sm:mx-7">
    <Badge tone={a.severity === 'urgent' ? 'bad' : 'warn'}>{a.severity === 'urgent' ? 'Urgent' : 'To do'}</Badge><span className="min-w-[min(100%,16rem)] flex-1 [overflow-wrap:anywhere]">{a.message} <span className="text-[15px] whitespace-nowrap text-muted">{ago(a.createdAt)}</span></span>
    {a.orderId && <ButtonLink size="sm" variant="secondary" href={`/orders/${a.orderId}`}>Open order</ButtonLink>}<Can do="orders.edit"><Button size="sm" variant="quiet" disabled={busy} aria-label={`Mark as done: ${a.message}`} onClick={() => act(() => api(`/ops/alerts/${a.id}/resolve`, {}), 'Marked as done')}>Mark as done</Button></Can></li>)}</ul></Card>;
}
function Counts() {
  const { data } = useApi<Summary>('/ops/summary');
  return <Panel><h2 className="text-lg text-lime!">Orders in the last 30 days</h2><p className="mt-1 font-display text-5xl leading-none font-extrabold tracking-tight">{data?.orders ?? '–'}</p><div className="mt-6"><ButtonLink href="/orders" variant="lime">See all orders</ButtonLink></div></Panel>;
}
export default function Dashboard() {
  const money = useStaff().can('finance.view'), [range, setRange] = useState<keyof typeof periods>('30');
  const sales = useApi<Sales>(money ? `/ops/reports/sales?from=${isoDay(1 - Number(range))}&to=${isoDay()}` : null), t = sales.data;
  const facts: [string, string, string][] = t ? [...(t.leftMinor !== undefined ? [['Left after costs', rounded(t.leftMinor), 'After suppliers, payment fees and refunds. Before tax'] as [string, string, string]] : []), ['Paid orders', String(t.orders), t.testOrders ? `${t.testOrders} of them tests` : 'All real orders'], ['Refunds sent', String(t.refunds), rounded(t.refundedMinor)]] : [];
  return (
    <><PageHead title="Dashboard" actions={money && <Segmented label="Period" value={range} onChange={setRange} options={[{ value: '1', label: 'Today' }, { value: '7', label: '7 days' }, { value: '30', label: '30 days' }]} />}>What needs a person now{money && ', and how sales are going'}.</PageHead>
      <Alerts />
      <div className="grid items-start gap-5 xl:grid-cols-[1.75fr_1fr]"><Todo />
        {!money ? <Counts /> : <Load from={sales}>{(s) => <Panel><h2 className="text-lg text-lime!">Received {periods[range]}</h2><p className="mt-1 font-display text-5xl leading-none font-extrabold tracking-tight">{rounded(s.receivedMinor)}</p><p className="mt-2 text-mint">Payments in rupees, by the day they arrived</p>
          <dl className="mt-6">{facts.map(([k, v, n]) => <div key={k} className="flex items-center justify-between gap-4 border-t border-white/15 py-3.5"><dt className="font-semibold">{k}<span className="block text-[15px] font-normal text-mint">{n}</span></dt><dd className="tnum font-display text-2xl font-bold whitespace-nowrap">{v}</dd></div>)}</dl>
          <div className="mt-5 flex flex-wrap gap-2.5"><ButtonLink href="/orders" variant="lime">See all orders</ButtonLink><ButtonLink href="/reports" className="border border-white/50 bg-transparent! hover:bg-white/10!">Reports</ButtonLink></div></Panel>}</Load>}
      </div>
      {t && <div className="mt-5 grid items-start gap-5 xl:grid-cols-[1.75fr_1fr]">
        {range === '1' ? <Card className="p-5 sm:p-7"><h2 className="text-2xl">Received by day</h2><p className="mt-2 text-muted">Choose 7 or 30 days to see a trend.</p></Card> : <DayBars title="Received by day" note="NPR" head={['Day', 'Received']} data={t.days.map((d) => ({ label: d.day.slice(5).split('-').reverse().join('/'), value: d.receivedMinor }))} format={rounded} short={shortNpr} />}
        <RankBars title="Top destinations" note="By money received" head={['Destination', 'Received']} data={t.places.slice(0, 6).map((p) => ({ label: p.name, value: p.receivedMinor }))} format={rounded} />
      </div>}</>
  );
}
