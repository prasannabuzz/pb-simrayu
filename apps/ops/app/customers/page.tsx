'use client';
import { Badge, Can, ConfirmButton, PageHead, ServerTable, api, day, useToast } from '@simrayu/kit/portal';
import type { Customer } from '@/lib/types';
function Restrict({ c }: { c: Customer }) {
  const toast = useToast(), on = c.status === 'active';
  return <ConfirmButton size="sm" variant={on ? 'danger' : 'secondary'} label={on ? 'Restrict' : 'Restore'} title={on ? `Restrict ${c.name}?` : `Restore ${c.name}?`} confirm={on ? 'Restrict' : 'Restore'} onConfirm={async () => { await api(`/ops/customers/${c.id}`, { status: on ? 'restricted' : 'active' }, 'PATCH'); toast(on ? 'Restricted and signed out' : 'Restored'); }}>{on ? 'They are signed out and can’t sign in again. Their orders and eSIMs keep working.' : 'They can sign in again.'}</ConfirmButton>;
}
export default function Customers() {
  return <><PageHead title="Customers">Everyone with an account. People who bought without one are in Orders.</PageHead><ServerTable<Customer> path="/ops/customers" label="Customers" rowKey={(c) => c.id} searchLabel="Name or email" exportName="customers" empty="Nobody found." columns={[{ key: 'n', header: 'Name', cell: (c) => <strong className="font-semibold whitespace-normal">{c.name}</strong>, value: (c) => c.name }, { key: 'e', header: 'Email', cell: (c) => c.email, value: (c) => c.email }, { key: 'p', header: 'Phone', cell: (c) => c.phone || 'Not given', value: (c) => c.phone }, { key: 'o', header: 'Orders', cell: (c) => c._count.orders, value: (c) => c._count.orders, align: 'right' }, { key: 'd', header: 'Since', cell: (c) => day(c.createdAt), value: (c) => day(c.createdAt) }, { key: 'st', header: 'Status', cell: (c) => <Badge tone={c.status === 'active' ? 'good' : 'bad'}>{c.status === 'active' ? 'Active' : 'Restricted'}</Badge>, value: (c) => c.status }, { key: 'x', header: 'Change', cell: (c) => <Can do="customers.edit"><Restrict c={c} /></Can> }]} /></>;
}
