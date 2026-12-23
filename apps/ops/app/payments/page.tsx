'use client';
import { Badge, DataTable, PageHead, Stat } from '@simrayu/kit/portal';
import { isRevenue, paymentTone, words, type Order } from '@simrayu/mock-data';
import { OrderLink, npr } from '@/components/order-table';
import { useOps } from '@/lib/store';
export default function Payments() {
  const { orders } = useOps();
  const states = [...new Set(orders.map((o) => o.payment))];
  return <><PageHead title="Payments">What came in through each method. Fees are samples.</PageHead><div className="mb-5 grid gap-4 sm:grid-cols-3">{(['Khalti', 'eSewa', 'Bank transfer'] as const).map((g) => { const l = orders.filter((o) => o.gateway === g && isRevenue(o)); return <Stat key={g} label={g} value={npr(l.reduce((a, o) => a + o.totalNpr, 0))} note={`${l.length} payments, ${npr(l.reduce((a, o) => a + o.feeNpr, 0))} in fees`} />; })}</div>
    <DataTable label="Payments" rows={orders} rowKey={(o) => o.id} pageSize={15} exportName="payments-sample" searchLabel="Order or customer" search={(o) => `${o.id} ${o.customer.name}`} filters={[{ label: 'Status', options: states.map((s) => ({ label: words(s), test: (o: Order) => o.payment === s })) }, { label: 'Method', options: ['Khalti', 'eSewa', 'Bank transfer'].map((g) => ({ label: g, test: (o: Order) => o.gateway === g })) }]} columns={[{ key: 'd', header: 'Date', cell: (o) => o.date, value: (o) => `${o.date} ${o.time}` }, { key: 'o', header: 'Order', cell: (o) => <OrderLink id={o.id} />, value: (o) => o.id }, { key: 'm', header: 'Method', cell: (o) => o.gateway, value: (o) => o.gateway }, { key: 'a', header: 'Amount', cell: (o) => npr(o.totalNpr), value: (o) => o.totalNpr / 100, align: 'right' }, { key: 'f', header: 'Fee', cell: (o) => npr(isRevenue(o) ? o.feeNpr : 0), value: (o) => (isRevenue(o) ? o.feeNpr : 0) / 100, align: 'right' }, { key: 's', header: 'Status', cell: (o) => <Badge tone={paymentTone[o.payment]}>{words(o.payment)}</Badge>, value: (o) => words(o.payment) }]} /></>;
}
