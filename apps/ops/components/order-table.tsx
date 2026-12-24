'use client';
import Link from 'next/link';
import { Badge, ServerTable, dayTime, money, words, type Column } from '@simrayu/kit/portal';
import { labelTone, method, methodOptions, options, type OrderRow } from '@/lib/types';

const link = 'font-semibold text-forest underline underline-offset-4';
export const OrderLink = ({ order }: { order: { id: string; number: string } }) => <Link href={`/orders/${order.id}`} className={link}>{order.number}</Link>;
export const Label = ({ label }: { label: string }) => <Badge tone={labelTone(label)}>{label}</Badge>;
const columns: Column<OrderRow>[] = [
  { key: 'id', header: 'Order', cell: (o) => <OrderLink order={o} />, value: (o) => o.number },
  { key: 'date', header: 'Placed', cell: (o) => dayTime(o.createdAt), value: (o) => dayTime(o.createdAt) },
  { key: 'customer', header: 'Customer', cell: (o) => o.name, value: (o) => o.name },
  { key: 'plan', header: 'Plan', cell: (o) => `${o.plan}${o.quantity > 1 ? ` × ${o.quantity}` : ''}`, value: (o) => o.plan },
  { key: 'pay', header: 'Paid with', cell: (o) => method(o.method), value: (o) => method(o.method) },
  { key: 'total', header: 'Total', cell: (o) => money(o.totalMinor, o.currency), value: (o) => o.totalMinor / 100, align: 'right' },
  { key: 'currency', header: 'Currency', cell: () => null, value: (o) => o.currency },
  { key: 'status', header: 'Status', cell: (o) => <Label label={o.label} />, value: (o) => o.label },
];
/** On screen the currency is part of the total. In a spreadsheet it needs its own column. */
const shown = columns.filter((c) => c.key !== 'currency');
const PAYMENTS = ['pending', 'processing', 'paid', 'review', 'failed', 'cancelled', 'expired', 'refund_pending', 'partially_refunded', 'refunded'], SUPPLIER = ['not_started', 'queued', 'submitted', 'unknown', 'fulfilled', 'failed', 'cancelled'];
export const OrderTable = () => <ServerTable<OrderRow> path="/ops/orders" label="Orders" columns={shown} exportColumns={columns} rowKey={(o) => o.id} searchLabel="Order, customer or eSIM number" exportName="orders" filters={[{ label: 'Payment', param: 'payment', options: options(PAYMENTS, words) }, { label: 'Supplier', param: 'fulfilment', options: options(SUPPLIER, words) }, { label: 'Paid with', param: 'method', options: methodOptions }, { label: 'Attention', param: 'needsAttention', options: [{ value: 'true', label: 'Needs a person' }] }]} sorts={[{ value: 'oldest', label: 'Oldest first' }, { value: 'highest', label: 'Highest total' }, { value: 'lowest', label: 'Lowest total' }]} />;
/** A short list without search, for one kind of order. */
export const OrderList = ({ query, empty, label }: { query: string; empty: string; label: string }) => <ServerTable<OrderRow> path="/ops/orders" fixed={query} label={label} columns={shown} rowKey={(o) => o.id} pageSize={10} empty={empty} />;
