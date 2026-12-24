'use client';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { Badge, Button, ButtonLink, Can, Card, Load, PageHead, api, useAct, useApi, useStaff } from '@simrayu/kit/portal';
import { statusName, statusTone, type Row } from '@/lib/types';
function List({ rows }: { rows: Row[] }) {
  const { act, busy } = useAct(), publish = useStaff().can('content.publish'), list = [...rows].sort((a, b) => a.position - b.position || (a.id < b.id ? -1 : 1));
  const move = (i: number, d: number) => { const ids = list.map((x) => x.id); [ids[i], ids[i + d]] = [ids[i + d], ids[i]]; void act(() => api('/cms/faqs/order', { ids }), 'New order saved'); };
  return <ol className="space-y-3">{list.map((r, i) => <li key={r.id}><Card className="flex flex-wrap items-center gap-3 p-5"><div className="min-w-56 flex-1"><p className="font-display text-xl font-bold text-pine">{r.title}</p><p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted"><Badge tone={statusTone[r.status]}>{statusName[r.status]}</Badge>{r.live ? r.status !== 'published' && 'An earlier version is on the website' : 'Not on the website'}</p></div>
    {publish && <><Button size="sm" variant="quiet" disabled={busy || i === 0} aria-label={`Move “${r.title}” up`} onClick={() => move(i, -1)}><ArrowUp size={16} aria-hidden />Up</Button><Button size="sm" variant="quiet" disabled={busy || i === list.length - 1} aria-label={`Move “${r.title}” down`} onClick={() => move(i, 1)}><ArrowDown size={16} aria-hidden />Down</Button></>}<ButtonLink size="sm" variant="secondary" href={`/content/${r.id}`} aria-label={`Edit “${r.title}”`}>Edit</ButtonLink></Card></li>)}</ol>;
}
export default function Faqs() {
  return <><PageHead title="Questions" actions={<Can do="content.edit"><ButtonLink href="/content/new?type=faq">Add a question</ButtonLink></Can>}>Shown in the help centre in this order. The first six are also on the homepage. Moving one changes the website at once.</PageHead><Load from={useApi<Row[]>('/cms/entries?type=faq')}>{(rows) => <List rows={rows} />}</Load></>;
}
