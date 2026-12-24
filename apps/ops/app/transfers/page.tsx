'use client';
import { useState } from 'react';
import { Can, Card, Check, ConfirmButton, Empty, Input, Load, Notice, PageHead, Rows, api, dayTime, money, useApi, useStaff, useToast } from '@simrayu/kit/portal';
import { PaymentReview, minor } from '@/components/money';
import { OrderLink } from '@/components/order-table';
import type { PaymentRow } from '@/lib/types';
const checks = ['The money is on our bank statement', 'The transaction number matches', 'It hasn’t been used for another order'];
function Transfer({ p }: { p: PaymentRow }) {
  const toast = useToast(), mine = useStaff().me.id === p.submittedByStaffId, [done, setDone] = useState(checks.map(() => false)), [ref, setRef] = useState(''), [text, setText] = useState(''), amount = minor(text);
  return <Card className="grid gap-6 p-5 sm:p-7 lg:grid-cols-2"><div><h2 className="text-2xl"><OrderLink order={p.order} /></h2><Rows items={[['Customer', p.order.name], ['Expected', money(p.amountMinor, p.currency)], ['Transaction number', p.submittedReference ?? 'None'], ['Payment reference', p.merchantReference], ['Sent', dayTime(p.createdAt)], ['Entered by', p.submittedByStaffId ? 'Staff' : 'Customer']]} /></div>
    <div>{mine ? <Notice title="You entered this one">Someone else must check the bank statement and approve it.</Notice> : <Can do="finance.edit">
      <fieldset><legend className="text-sm font-semibold text-pine">Check all three</legend>{checks.map((c, i) => <Check key={c} label={c} checked={done[i]} onChange={(e) => setDone(done.map((d, j) => (j === i ? e.target.checked : d)))} />)}</fieldset>
      <div className="mt-4 grid gap-4 sm:grid-cols-2"><Input label="Reference on the statement" value={ref} maxLength={80} onChange={(e) => setRef(e.target.value)} /><Input label="Amount on the statement (NPR)" inputMode="decimal" value={text} error={text && !amount ? 'Enter an amount such as 1250' : undefined} onChange={(e) => setText(e.target.value)} /></div></Can>}
      <Can do="finance.edit"><div className="mt-5 flex flex-wrap gap-2">{!mine && <ConfirmButton label="Approve" disabled={!done.every(Boolean) || !ref.trim() || !amount} title={`Approve ${amount ? money(amount) : 'this transfer'}?`} confirm="Approve" onConfirm={async () => { await api(`/ops/payments/${p.id}/bank-transfer`, { approve: true, statementReference: ref, amountMinor: amount }); toast(amount === p.amountMinor ? 'Approved. The eSIM is being ordered' : 'Saved. The amount is different, so it needs a decision'); }}>{amount === p.amountMinor ? 'The eSIM is ordered straight after this.' : <>The customer should have paid {money(p.amountMinor)}. The order will wait for a decision, and no eSIM is ordered yet.</>}</ConfirmButton>}<ConfirmButton variant="danger" label="Reject" title="Reject this transfer?" confirm="Reject" reason onConfirm={async (reason) => { await api(`/ops/payments/${p.id}/bank-transfer`, { approve: false, reason }); toast('Rejected. The customer can try again'); }}>The customer sees that the transfer wasn’t matched, and can try again.</ConfirmButton></div></Can></div></Card>;
}
export default function Transfers() {
  return <><PageHead title="Bank transfers">A receipt image is not proof. Check the bank statement every time.</PageHead><Load from={useApi<PaymentRow[]>('/ops/payments/waiting')}>{(all) => { const rows = all.filter((p) => p.status === 'submitted'), odd = all.filter((p) => p.status === 'review'); return <>
    <div className="space-y-4">{rows.map((p) => <Transfer key={p.id} p={p} />)}{!rows.length && <Empty title="No transfers waiting">New ones appear here when a customer sends a transaction number.</Empty>}</div>
    {odd.length > 0 && <><h2 className="mt-12 mb-4 text-2xl">Payments that don’t match</h2><div className="space-y-4">{odd.map((p) => <PaymentReview key={p.id} p={p} order={p.order} />)}</div></>}</>; }}</Load></>;
}
