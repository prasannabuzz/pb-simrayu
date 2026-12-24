'use client';
import { useState } from 'react';
import { Badge, Can, Card, ConfirmButton, Empty, Input, Load, Notice, PageHead, Rows, ServerTable, api, dayTime, money, useApi, useStaff, useToast, words } from '@simrayu/kit/portal';
import { Facts, SupplierAnswer } from '@/components/money';
import { OrderLink } from '@/components/order-table';
import { method, tone, type Paged, type RefundRow, type SupplierRefund } from '@/lib/types';

function Decide({ r }: { r: RefundRow }) {
  const toast = useToast(), mine = useStaff().me.id === r.requestedByStaffId, decide = (approve: boolean, done: string) => async (note: string) => { await api(`/ops/refunds/${r.id}/decision`, { approve, note }); toast(done); };
  return <Card className="grid gap-5 p-5 sm:p-7 md:grid-cols-2"><div><h3 className="text-xl"><OrderLink order={r.order} /></h3><p className="mt-2 [overflow-wrap:anywhere]">{r.reason}</p><p className="mt-1 text-[15px] text-muted">Asked by {r.requestedBy === 'customer' ? 'the customer' : r.requestedBy === 'system' ? 'the system' : r.requestedBy}, {dayTime(r.createdAt)}</p>
    <Can do="refunds.approve">{mine && <Notice className="mt-4" title="You asked for this one">Someone else must approve it. You can still withdraw it.</Notice>}<div className="mt-4 flex flex-wrap gap-2">{!mine && <ConfirmButton label="Approve refund" title={`Refund ${money(r.amountMinor, r.currency)}?`} confirm="Approve" reason onConfirm={decide(true, 'Approved')}>It goes back through {method(r.payment.gateway).toLowerCase()}. If that can’t happen by itself, Finance sends it by hand.</ConfirmButton>}<ConfirmButton variant="danger" label={mine ? 'Withdraw' : 'Decline'} title={mine ? 'Withdraw this request?' : 'Decline this refund?'} confirm={mine ? 'Withdraw' : 'Decline'} reason onConfirm={decide(false, mine ? 'Withdrawn' : 'Declined')}>The customer isn’t told by this. If they asked for it, write to them from Support.</ConfirmButton></div></Can></div>
    <div><Rows items={[['Amount', money(r.amountMinor, r.currency)], ['Customer', r.order.name], ['Supplier', words(r.order.fulfilmentStatus)]]} />{r.order.fulfilmentStatus === 'fulfilled' && <div className="border-t border-mint"><Facts orderId={r.order.id} /></div>}</div></Card>;
}
function Send({ r }: { r: RefundRow }) {
  const toast = useToast(), [ref, setRef] = useState('');
  return <Card className="flex flex-wrap items-center gap-4 p-5"><OrderLink order={r.order} /><span className="flex-1">{money(r.amountMinor, r.currency)} to {r.order.name} by {method(r.payment.gateway).toLowerCase()}</span><Badge tone="warn">Not sent</Badge><Can do="finance.edit"><ConfirmButton size="sm" label="Mark as sent" title="Has the money left?" confirm="Yes, it was sent" ready={!!ref.trim()} onConfirm={async () => { await api(`/ops/refunds/${r.id}/sent`, { reference: ref }); toast('Refund completed. The customer gets an email'); }}><p>Send the money first, then enter its reference here.</p><Input className="mt-4" label="Reference of the payment you sent" value={ref} maxLength={100} onChange={(e) => setRef(e.target.value)} /></ConfirmButton></Can></Card>;
}
const Waiting = () => <Load from={useApi<Paged<RefundRow>>('/ops/refunds?status=requested&size=100')}>{({ items }) => <div className="space-y-4">{items.map((r) => <Decide key={r.id} r={r} />)}{!items.length && <Empty title="Nothing to approve" />}</div>}</Load>;
const ByHand = () => <Load from={useApi<Paged<RefundRow>>('/ops/refunds?status=manual&size=100')}>{({ items }) => <div className="space-y-3">{items.map((r) => <Send key={r.id} r={r} />)}{!items.length && <Empty title="Nothing to send" />}</div>}</Load>;
function FromSuppliers() {
  const list = useApi<(SupplierRefund & { iccid: string; supplier: string; order: { id: string; number: string } })[]>('/ops/supplier-refunds');
  if (!list.data?.length) return null;
  return <><h2 className="mt-12 mb-1 text-2xl">Credit we asked suppliers for</h2><p className="mb-4 text-muted">They answer by email. Record the answer here.</p><div className="space-y-3">{list.data.map((r) => <Card key={r.id} className="flex flex-wrap items-center gap-4 p-5"><OrderLink order={r.order} /><span className="min-w-0 flex-1">{r.supplier}, asked {dayTime(r.createdAt)} by {r.requestedBy}</span>{r.status === 'unknown' && <Badge tone="warn">Not confirmed</Badge>}<Can do="refunds.approve"><SupplierAnswer id={r.id} /></Can></Card>)}</div></>;
}
export default function Refunds() {
  return <><PageHead title="Refunds">One person asks, another approves. Within 30 days and before any data is used, unless we failed to deliver.</PageHead>
    <h2 className="mb-4 text-2xl">Waiting for approval</h2><Waiting />
    <h2 className="mt-12 mb-4 text-2xl">Approved, to be sent by hand</h2><ByHand />
    <FromSuppliers />
    <h2 className="mt-12 mb-4 text-2xl">All refunds</h2><ServerTable<RefundRow> path="/ops/refunds" label="All refunds" rowKey={(r) => r.id} pageSize={10} exportName="refunds" empty="No refunds yet." filters={[{ label: 'Status', param: 'status', options: ['requested', 'processing', 'manual', 'completed', 'rejected'].map((value) => ({ value, label: value === 'manual' ? 'To send by hand' : words(value) })) }]} columns={[{ key: 'o', header: 'Order', cell: (r) => <OrderLink order={r.order} />, value: (r) => r.order.number }, { key: 'd', header: 'Asked', cell: (r) => dayTime(r.createdAt), value: (r) => dayTime(r.createdAt) }, { key: 'n', header: 'Customer', cell: (r) => r.order.name, value: (r) => r.order.name }, { key: 'a', header: 'Amount', cell: (r) => money(r.amountMinor, r.currency), value: (r) => r.amountMinor / 100, align: 'right' }, { key: 'x', header: 'Reference', cell: (r) => r.gatewayRefundId ?? '–', value: (r) => r.gatewayRefundId }, { key: 's', header: 'Status', cell: (r) => <Badge tone={tone(r.status)}>{r.status === 'manual' ? 'To send by hand' : words(r.status)}</Badge>, value: (r) => words(r.status) }]} /></>;
}
