'use client';
import { useEffect, useState } from 'react';
import { Badge, Button, Can, Card, Load, PageHead, Segmented, Textarea, ago, api, cx, dayTime, query, useAct, useApi, useStaff } from '@simrayu/kit/portal';
import { OrderLink } from '@/components/order-table';
import type { Paged, Ticket, TicketDetail } from '@/lib/types';

const STATUS = { open: ['Needs an answer', 'warn'], waiting: ['Waiting for customer', 'neutral'], resolved: ['Solved', 'good'] } as const;
const Status = ({ s }: { s: Ticket['status'] }) => <Badge tone={STATUS[s][1]}>{STATUS[s][0]}</Badge>;
type Kind = 'replies' | 'notes';

function Conversation({ id }: { id: string }) {
  const found = useApi<TicketDetail>(`/ops/tickets/${id}`), { me } = useStaff(), { act, busy } = useAct(), [kind, setKind] = useState<Kind>('replies'), [text, setText] = useState('');
  return <Load from={found}>{(t) => <Card className="p-5 sm:p-7"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><h2 className="text-2xl">{t.topic}</h2><p className="text-muted [overflow-wrap:anywhere]">{t.email}, {t.number}</p></div><Status s={t.status} /></div>
    <p className="mt-3 text-[15px]">{t.order ? <>About order <OrderLink order={t.order} />, {t.order.name}</> : t.orderNumber ? <>They wrote order number <strong className="font-semibold [overflow-wrap:anywhere]">{t.orderNumber}</strong>, but no order with that number belongs to this email address. Don’t share order details.</> : 'They didn’t give an order number.'}</p>
    <ol className="mt-5 space-y-3">{t.messages.map((m) => <li key={m.id} className={cx('w-fit max-w-xl rounded-[16px] p-4', m.kind === 'customer' ? 'bg-mist' : m.kind === 'reply' ? 'ml-auto bg-mint' : 'ml-auto border border-dashed border-pine/40')}><p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{m.text}</p><p className="mt-2 text-sm text-muted">{m.kind === 'customer' ? 'Customer' : m.author}{m.kind === 'note' && ', staff note'}, {dayTime(m.at)}</p></li>)}</ol>
    <Can do="support.edit"><form className="mt-6" onSubmit={async (e) => { e.preventDefault(); if (await act(() => api(`/ops/tickets/${id}/${kind}`, { text }), kind === 'replies' ? 'Your answer is on its way by email' : 'Note saved')) setText(''); }}>
      <div className="mb-4 w-fit max-w-full"><Segmented label="What to write" value={kind} onChange={setKind} options={[{ value: 'replies', label: 'Email the customer' }, { value: 'notes', label: 'Note for staff' }]} /></div>
      <Textarea label={kind === 'replies' ? 'Your answer' : 'Your note'} rows={5} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} hint={kind === 'replies' ? 'Never write a QR code or activation details here. Use “Send eSIM email” on the order instead.' : 'Only staff can see this.'} />
      <div className="mt-3 flex flex-wrap gap-2"><Button type="submit" disabled={busy || !text.trim()}>{kind === 'replies' ? 'Send answer' : 'Save note'}</Button>
        <Button variant="secondary" disabled={busy} onClick={() => act(() => api(`/ops/tickets/${id}`, { status: t.status === 'resolved' ? 'open' : 'resolved' }, 'PATCH'), t.status === 'resolved' ? 'Opened again' : 'Marked as solved')}>{t.status === 'resolved' ? 'Open again' : 'Mark as solved'}</Button>
        {(!t.staffId || t.staffId === me.id) && <Button variant="quiet" disabled={busy} onClick={() => act(() => api(`/ops/tickets/${id}`, { mine: !t.staffId }, 'PATCH'), t.staffId ? 'Anyone can take it now' : 'It’s yours')}>{t.staffId ? 'Give it back' : 'Take it'}</Button>}</div>
      {t.staffId && <p className="mt-3 text-[15px] text-muted">{t.staffId === me.id ? 'You are' : `${t.staffName} is`} looking after this.</p>}</form></Can></Card>}</Load>;
}
type Show = Ticket['status'] | 'mine';
export default function Support() {
  const [show, setShow] = useState<Show>('open'), [size, setSize] = useState(20), [picked, setPicked] = useState<string>();
  const list = useApi<Paged<Ticket>>(`/ops/tickets${query({ size, ...(show === 'mine' ? { mine: true } : { status: show }) })}`), first = list.data?.items[0]?.id;
  // Keep the open conversation on screen after answering it, even though it leaves this list.
  useEffect(() => { if (!picked && first) setPicked(first); }, [picked, first]);
  return <><PageHead title="Support" actions={<Segmented label="Show" value={show} onChange={(v) => { setShow(v); setPicked(undefined); }} options={[{ value: 'open', label: 'To answer' }, { value: 'waiting', label: 'Waiting' }, { value: 'resolved', label: 'Solved' }, { value: 'mine', label: 'Mine' }]} />}>Messages from the website’s contact form, linked to their orders.</PageHead>
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[320px_minmax(0,1fr)]"><Load from={list}>{({ items, total }) => <div>{items.length ? <ul className="space-y-3">{items.map((t) => <li key={t.id}><button type="button" aria-pressed={t.id === picked} onClick={() => setPicked(t.id)} className={cx('w-full rounded-card p-5 text-left shadow-soft', t.id === picked ? 'bg-mint' : 'bg-white hover:bg-mint/50')}><strong className="block font-display text-lg leading-tight text-pine">{t.topic}</strong><span className="mt-1 block truncate text-[15px]">{t.email}</span><span className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[15px] text-ink"><span>{ago(t.updatedAt)}</span><Status s={t.status} /></span></button></li>)}</ul> : <Card className="px-5 py-10 text-center text-muted">Nothing here.</Card>}{total > items.length && <Button variant="secondary" className="mt-4 w-full" onClick={() => setSize(Math.min(100, size + 20))} disabled={size >= 100}>Show more</Button>}</div>}</Load>
      {picked ? <Conversation key={picked} id={picked} /> : <Card className="px-6 py-10 text-center text-muted max-lg:hidden">Choose a conversation to read it.</Card>}</div></>;
}
