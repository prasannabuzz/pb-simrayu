'use client';
import { Notice, PageHead } from '@simrayu/kit/portal';
import { OrderTable } from '@/components/order-table';
import { useOps } from '@/lib/store';
export default function Fulfilment() {
  const rows = useOps().orders.filter((o) => o.payment === 'paid' && ['queued', 'submitted', 'unknown', 'failed'].includes(o.fulfilment) || o.delivery === 'send_failed');
  return <><PageHead title="Fulfilment">Paid orders the supplier hasn’t finished, and eSIMs that didn’t reach the customer.</PageHead><Notice tone="warn" className="mb-5" title="If a supplier timed out, search first">Ordering again straight away could buy a second eSIM.</Notice><OrderTable rows={rows} simple /></>;
}
