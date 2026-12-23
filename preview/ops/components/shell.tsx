'use client';
import { BadgePercent, Banknote, ChartNoAxesColumn, CreditCard, Factory, Headset, History, LayoutDashboard, Package, ReceiptText, RotateCcw, Send, Tags, Users, UserCog } from 'lucide-react';
import { AppShell } from '@simrayu/ui';
import { needsAttention, tickets } from '@simrayu/mock-data';
import { OpsProvider, useOps } from '@/lib/store';

function Frame({ children }: { children: React.ReactNode }) {
  const { orders } = useOps();
  const n = (f: (o: (typeof orders)[number]) => boolean) => orders.filter(f).length;
  return (
    <AppShell product="Operations" user="Demo Administrator" banner="Earlier design, kept for reference. All orders, people and money here are samples. Changes reset when you reload." nav={[
      { label: 'Daily work', items: [
        { href: '/', label: 'Dashboard', icon: <LayoutDashboard /> }, { href: '/orders', label: 'Orders', icon: <ReceiptText /> },
        { href: '/fulfilment', label: 'Fulfilment', icon: <Send />, count: n((o) => needsAttention(o) && ['unknown', 'failed'].includes(o.fulfilment) && o.payment === 'paid') },
        { href: '/transfers', label: 'Bank transfers', icon: <Banknote />, count: n((o) => o.gateway === 'Bank transfer' && o.payment === 'pending') },
        { href: '/refunds', label: 'Refunds', icon: <RotateCcw />, count: n((o) => !!o.refundRequested || o.payment === 'refund_pending') },
        { href: '/support', label: 'Support', icon: <Headset />, count: tickets.filter((t) => t.status === 'Open').length }] },
      { label: 'Shop', items: [{ href: '/catalogue', label: 'Catalogue', icon: <Package /> }, { href: '/pricing', label: 'Pricing and rates', icon: <Tags /> }, { href: '/promotions', label: 'Promotions', icon: <BadgePercent /> }, { href: '/suppliers', label: 'Suppliers', icon: <Factory /> }] },
      { label: 'Business', items: [{ href: '/customers', label: 'Customers', icon: <Users /> }, { href: '/payments', label: 'Payments', icon: <CreditCard /> }, { href: '/reports', label: 'Reports', icon: <ChartNoAxesColumn /> }] },
      { label: 'Control', items: [{ href: '/staff', label: 'Staff and roles', icon: <UserCog /> }, { href: '/audit', label: 'Audit log', icon: <History /> }] },
    ]}>{children}</AppShell>
  );
}
export const Shell = ({ children }: { children: React.ReactNode }) => <OpsProvider><Frame>{children}</Frame></OpsProvider>;
