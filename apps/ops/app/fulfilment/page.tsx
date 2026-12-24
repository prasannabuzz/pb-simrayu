'use client';
import { Notice, PageHead } from '@simrayu/kit/portal';
import { OrderList } from '@/components/order-table';
const lists = [['The supplier didn’t answer clearly', 'fulfilment=unknown', 'No unclear orders.'], ['The supplier couldn’t deliver', 'fulfilment=failed', 'No failed orders.'], ['With the supplier now', 'fulfilment=submitted', 'No orders are with the supplier.'], ['Waiting to be ordered', 'fulfilment=queued', 'No orders are in the queue.'], ['The email didn’t arrive', 'delivery=send_failed', 'Every email arrived.']] as const;
export default function Fulfilment() {
  return <><PageHead title="Fulfilment">Paid orders the supplier hasn’t finished, and eSIMs that didn’t reach the customer.</PageHead><Notice tone="warn" className="mb-8" title="If the supplier didn’t answer clearly, never order again straight away">We keep searching by ourselves for a while. Ordering again too early could buy a second eSIM. Open the order to see what to do.</Notice>
    {lists.map(([title, query, empty]) => <section key={query} className="mb-10"><h2 className="mb-4 text-2xl">{title}</h2><OrderList label={title} query={query} empty={empty} /></section>)}</>;
}
