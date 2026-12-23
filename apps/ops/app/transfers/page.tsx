'use client';
import { useState } from 'react';
import { Card, Check, ConfirmButton, Empty, PageHead, Rows, useToast } from '@simrayu/kit/portal';
import { formatMoney, type Order } from '@simrayu/mock-data';
import { OrderLink } from '@/components/order-table';
import { useOps } from '@/lib/store';
const checks = ['The money is on our bank statement', 'The amount matches exactly', 'The transaction number hasn’t been used before'];
function Review({ o }: { o: Order }) {
  const { act } = useOps(); const toast = useToast();
  const [done, setDone] = useState<boolean[]>(checks.map(() => false));
  return <Card className="grid gap-6 p-5 sm:p-7 lg:grid-cols-[1fr_1fr]"><div><h2 className="text-2xl"><OrderLink id={o.id} /></h2><Rows items={[['Customer', o.customer.name], ['Plan', o.plan.name], ['Expected', formatMoney(o.totalNpr, 'NPR')], ['Transaction number', `SAMPLE-${o.id.slice(3)}`]]} /></div>
    <div className="flex flex-col"><div className="grid h-24 place-items-center rounded-[14px] border border-dashed border-pine/40 bg-mist text-sm text-muted">Receipt image appears here</div><fieldset className="mt-4"><legend className="text-sm font-semibold text-pine">Check all three</legend>{checks.map((c, i) => <Check key={c} label={c} checked={done[i]} onChange={(e) => setDone(done.map((d, j) => (j === i ? e.target.checked : d)))} />)}</fieldset>
      <div className="mt-4 flex flex-wrap gap-2"><ConfirmButton label="Approve" disabled={!done.every(Boolean)} title={`Approve ${formatMoney(o.totalNpr, 'NPR')}?`} confirm="Approve" onConfirm={() => { act(o.id, { payment: 'paid', fulfilment: 'queued', note: undefined }, 'Approved bank transfer', 'Statement line checked'); toast('Approved. The eSIM is being ordered'); }}>The eSIM is ordered straight after this.</ConfirmButton><ConfirmButton variant="danger" label="Reject" title="Reject this transfer?" confirm="Reject" reason onConfirm={(r) => { act(o.id, { payment: 'failed', note: undefined }, 'Rejected bank transfer', r); toast('Rejected. The customer can try again'); }}>The customer sees that the transfer wasn’t matched.</ConfirmButton></div></div></Card>;
}
export default function Transfers() {
  const rows = useOps().orders.filter((o) => o.gateway === 'Bank transfer' && o.payment === 'pending');
  return <><PageHead title="Bank transfers">A receipt image is not proof. Check the bank statement every time.</PageHead><div className="space-y-4">{rows.map((o) => <Review key={o.id} o={o} />)}{!rows.length && <Empty title="No transfers waiting">New ones appear here when a customer sends a transaction number.</Empty>}</div></>;
}
