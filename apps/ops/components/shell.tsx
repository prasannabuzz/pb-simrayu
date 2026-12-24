'use client';
import { BadgePercent, Banknote, ChartNoAxesColumn, Contact, CreditCard, Factory, Gift, Headset, History, LayoutDashboard, Package, ReceiptText, RotateCcw, Scale, Send, Settings2, Tags, Users, UserCog } from 'lucide-react';
import { AppShell, StaffGate, api, query, useApi, useStaff, type Hit } from '@simrayu/kit/portal';
import type { OrderRow, Paged, Summary } from '@/lib/types';

const find = async (search: string): Promise<Hit[]> => (await api<Paged<OrderRow>>(`/ops/orders${query({ search, size: 6 })}`)).items.map((o) => ({ href: `/orders/${o.id}`, label: o.number, note: `${o.name}, ${o.label.toLowerCase()}` }));
function Frame({ children }: { children: React.ReactNode }) {
  const orders = useStaff().can('orders.view'), { data: n } = useApi<Summary>(orders ? '/ops/summary' : null);
  return (
    <AppShell product="Operations" search={{ label: orders ? 'Find an order, customer or page' : 'Find a page', find: orders ? find : undefined }} nav={[
      { label: 'Daily work', items: [
        { href: '/', label: 'Dashboard', tab: 'Dashboard', icon: <LayoutDashboard />, needs: 'orders.view' }, { href: '/orders', label: 'Orders', tab: 'Orders', icon: <ReceiptText />, needs: 'orders.view' },
        { href: '/fulfilment', label: 'Fulfilment', icon: <Send />, needs: 'orders.view' },
        { href: '/transfers', label: 'Bank transfers', tab: 'Transfers', icon: <Banknote />, count: n?.transfersWaiting, needs: 'finance.view' },
        { href: '/refunds', label: 'Refunds', icon: <RotateCcw />, count: n?.refundsWaiting, needs: 'refunds.view' },
        { href: '/support', label: 'Support', tab: 'Support', icon: <Headset />, count: n?.ticketsOpen, needs: 'support.view' }] },
      { label: 'Shop', items: [{ href: '/catalogue', label: 'Catalogue', icon: <Package />, needs: 'pricing.view' }, { href: '/pricing', label: 'Pricing and rates', icon: <Tags />, needs: 'pricing.view' }, { href: '/suppliers', label: 'Suppliers', icon: <Factory />, needs: 'suppliers.view' }] },
      { label: 'Marketing', items: [{ href: '/promotions', label: 'Promotions', icon: <BadgePercent />, needs: 'promotions.edit' }, { href: '/friend-codes', label: 'Friend codes', icon: <Gift />, needs: 'promotions.edit' }, { href: '/groups', label: 'Customer groups', icon: <Contact />, needs: 'segments.edit' }] },
      { label: 'Business', items: [{ href: '/customers', label: 'Customers', icon: <Users />, needs: 'customers.view' }, { href: '/payments', label: 'Payments', icon: <CreditCard />, needs: 'finance.view' }, { href: '/reconcile', label: 'Compare statements', icon: <Scale />, needs: 'finance.view' }, { href: '/reports', label: 'Reports', icon: <ChartNoAxesColumn />, needs: 'finance.view' }] },
      { label: 'Control', items: [{ href: '/settings', label: 'Settings', icon: <Settings2 />, needs: 'finance.view' }, { href: '/staff', label: 'Staff and roles', icon: <UserCog />, needs: 'users.manage' }, { href: '/audit', label: 'Audit log', icon: <History />, needs: 'audit.view' }] },
    ]}>{children}</AppShell>
  );
}
export const Shell = ({ apiUrl, children }: { apiUrl: string; children: React.ReactNode }) => <StaffGate apiUrl={apiUrl} product="Operations"><Frame>{children}</Frame></StaffGate>;
