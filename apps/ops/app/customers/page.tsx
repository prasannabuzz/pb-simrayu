'use client';
import { Badge, DataTable, PageHead } from '@simrayu/kit/portal';
import { customers, isRevenue, type Customer } from '@simrayu/mock-data';
import { npr } from '@/components/order-table';
import { useOps } from '@/lib/store';
export default function Customers() {
  const { orders } = useOps(); const mine = (id: string) => orders.filter((o) => o.customer.id === id); const spent = (id: string) => mine(id).filter(isRevenue).reduce((a, o) => a + o.totalNpr, 0);
  return <><PageHead title="Customers">Everyone who has ordered or made an account.</PageHead><DataTable label="Customers" rows={customers} rowKey={(c) => c.id} searchLabel="Name, email or phone" search={(c) => `${c.name} ${c.email} ${c.phone}`} exportName="customers-sample" filters={[{ label: 'Group', options: ['New', 'Repeat', 'Business'].map((s) => ({ label: s, test: (c: Customer) => c.segment === s })) }]} columns={[{ key: 'n', header: 'Name', cell: (c) => <strong className="font-semibold whitespace-normal">{c.name}</strong>, value: (c) => c.name }, { key: 'e', header: 'Email', cell: (c) => c.email, value: (c) => c.email }, { key: 'p', header: 'Phone', cell: (c) => c.phone, value: (c) => c.phone }, { key: 'g', header: 'Group', cell: (c) => c.segment, value: (c) => c.segment }, { key: 'o', header: 'Orders', cell: (c) => mine(c.id).length, value: (c) => mine(c.id).length, align: 'right' }, { key: 's', header: 'Spent', cell: (c) => npr(spent(c.id)), value: (c) => spent(c.id) / 100, align: 'right' }, { key: 'st', header: 'Status', cell: (c) => <Badge tone={c.status === 'active' ? 'good' : 'bad'}>{c.status === 'active' ? 'Active' : 'Restricted'}</Badge>, value: (c) => c.status }]} /></>;
}
