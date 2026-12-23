'use client';
import Link from 'next/link';
import { Badge, DataTable, type Column } from '@simrayu/kit/portal';
import { formatMoney, needsAttention, orderLabel, type Order } from '@simrayu/mock-data';

export const npr = (n: number) => formatMoney(Math.round(n / 100) * 100, 'NPR');
export const OrderLink = ({ id }: { id: string }) => <Link href={`/orders/${id}`} className="font-semibold text-forest underline underline-offset-4">{id}</Link>;
export const Label = ({ o }: { o: Order }) => { const l = orderLabel(o); return <Badge tone={l.tone}>{l.label}</Badge>; };
const columns: Column<Order>[] = [
  { key: 'id', header: 'Order', cell: (o) => <OrderLink id={o.id} />, value: (o) => o.id },
  { key: 'date', header: 'Placed', cell: (o) => `${o.date}, ${o.time}`, value: (o) => `${o.date} ${o.time}` },
  { key: 'customer', header: 'Customer', cell: (o) => o.customer.name, value: (o) => o.customer.name },
  { key: 'plan', header: 'Plan', cell: (o) => `${o.plan.name}${o.quantity > 1 ? ` × ${o.quantity}` : ''}`, value: (o) => o.plan.name },
  { key: 'pay', header: 'Paid with', cell: (o) => o.gateway, value: (o) => o.gateway },
  { key: 'total', header: 'Total', cell: (o) => npr(o.totalNpr), value: (o) => o.totalNpr / 100, align: 'right' },
  { key: 'status', header: 'Status', cell: (o) => <Label o={o} />, value: (o) => orderLabel(o).label },
];
export function OrderTable({ rows, simple }: { rows: Order[]; simple?: boolean }) {
  const labels = [...new Set(rows.map((o) => orderLabel(o).label))];
  return <DataTable label="Orders" rows={rows} columns={columns} rowKey={(o) => o.id} pageSize={simple ? 8 : 15} {...(simple ? {} : { exportName: 'orders-sample', searchLabel: 'Order, customer or plan', search: (o: Order) => `${o.id} ${o.customer.name} ${o.customer.email} ${o.plan.name} ${o.supplierRef ?? ''}`, filters: [{ label: 'Status', options: labels.map((l) => ({ label: l, test: (o: Order) => orderLabel(o).label === l })) }, { label: 'Paid with', options: ['Khalti', 'eSewa', 'Bank transfer'].map((g) => ({ label: g, test: (o: Order) => o.gateway === g })) }, { label: 'Attention', options: [{ label: 'Needs attention', test: needsAttention }] }] })} />;
}
