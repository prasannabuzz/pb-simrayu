'use client';
import { useState } from 'react';
import { ApiError, Badge, Button, ButtonLink, Can, Card, Check, ConfirmButton, Empty, Input, Load, Notice, PageHead, Textarea, api, day, messageOf, useApi, useToast } from '@simrayu/kit/portal';
import type { Testimonials } from '@/lib/types';

const blank = { orderNumber: '', text: '', name: '', permission: '', agreed: false };
function Add() {
  const [f, setF] = useState(blank), [err, setErr] = useState<Record<string, string>>({}), [failed, setFailed] = useState(''), [busy, setBusy] = useState(false), toast = useToast();
  const up = (p: Partial<typeof blank>) => setF((now) => ({ ...now, ...p }));
  const send = async () => {
    setBusy(true); setErr({}); setFailed('');
    try { await api('/cms/testimonials', f); setF(blank); toast('Added. It waits for approval'); }
    catch (e) { if (e instanceof ApiError && Object.keys(e.fields).length) setErr(e.fields); else setFailed(messageOf(e)); }
    setBusy(false);
  };
  return (
    <Card className="p-5 sm:p-7"><h2 className="text-2xl">Add one</h2>
      <form noValidate className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); if (!busy) void send(); }}>
        <Input label="Order number" hint="We check that it was delivered." value={f.orderNumber} error={err.orderNumber} onChange={(e) => up({ orderNumber: e.target.value })} />
        <Textarea label="Their words, unchanged" rows={5} maxLength={600} hint={`${f.text.length} of 600 characters`} value={f.text} error={err.text} onChange={(e) => up({ text: e.target.value })} />
        <Input label="Name to show" hint="As they agreed, such as a first name only." maxLength={60} value={f.name} error={err.name} onChange={(e) => up({ name: e.target.value })} />
        <Input label="Where their permission is kept" hint="Such as a support message number. Only staff see this." maxLength={200} value={f.permission} error={err.permission} onChange={(e) => up({ permission: e.target.value })} />
        <div><Check label="The customer agreed in writing to show these words, this name and where they travelled" checked={f.agreed} aria-invalid={!!err.agreed || undefined} onChange={(e) => up({ agreed: e.target.checked })} />{err.agreed && <p role="alert" className="mt-1.5 text-[13px] font-semibold text-danger">{err.agreed}</p>}</div>
        {failed && <Notice tone="bad">{failed}</Notice>}
        <Button type="submit" disabled={busy}>Send for approval</Button>
      </form></Card>
  );
}
function Status({ d, live }: { d: Testimonials; live: number }) {
  if (live < d.needed) return <Notice title="Not on the homepage yet">The section appears when {d.needed} are published. {live === 0 ? 'None are' : live === 1 ? 'One is' : `${live} are`} published now.</Notice>;
  if (!d.onHomepage) return <Notice tone="warn" title="The homepage section is switched off">Tick “What travellers say” on the homepage and publish it. <ButtonLink size="sm" variant="secondary" className="mt-3" href="/homepage">Open the homepage</ButtonLink></Notice>;
  return <Notice tone="good" title="On the homepage">Visitors see {live > d.shown ? `the newest ${d.shown} of ${live}` : `all ${live}`}. Changes take about a minute.</Notice>;
}
function List({ d }: { d: Testimonials }) {
  const toast = useToast(), live = d.items.filter((t) => t.publishedAt).length, items = [...d.items].sort((a, b) => Number(!!a.publishedAt) - Number(!!b.publishedAt));
  const act = (id: string, what: string, done: string) => async () => { await (what ? api(`/cms/testimonials/${id}/${what}`, {}) : api(`/cms/testimonials/${id}`, undefined, 'DELETE')); toast(done); };
  return (
    <div className="space-y-5"><Status d={d} live={live} />
      {items.length === 0 ? <Empty title="No testimonials yet">Add one when a customer writes something kind and agrees to share it.</Empty> : <ul className="space-y-4">{items.map((t) => (
        <Card as="li" key={t.id} className="p-5 sm:p-7"><div className="flex flex-wrap items-center gap-2"><Badge tone={t.publishedAt ? 'good' : 'info'}>{t.publishedAt ? 'Published' : 'Waiting for approval'}</Badge><span className="text-sm text-muted">{t.order}, {t.place}</span></div>
          <blockquote className="mt-3 text-lg whitespace-pre-line text-pine [overflow-wrap:anywhere]">“{t.text}”</blockquote><p className="mt-2 font-semibold text-pine [overflow-wrap:anywhere]">{t.name}</p>
          <p className="mt-3 text-sm text-muted [overflow-wrap:anywhere]">Permission: {t.permission}. Added by {t.addedBy}, {day(t.createdAt)}.{t.publishedAt && ` Approved by ${t.publishedBy}, ${day(t.publishedAt)}.`}</p>
          <div className="mt-4 flex flex-wrap gap-2">{t.publishedAt
            ? <Can do="content.publish"><ConfirmButton size="sm" variant="secondary" label="Take down" title="Take this down?" confirm="Take down" onConfirm={act(t.id, 'unpublish', 'Taken down')}>It leaves the website within a minute and waits here.{live === d.needed && ` Fewer than ${d.needed} will be left, so the whole section is hidden.`}</ConfirmButton></Can>
            : <><Can do="content.publish"><ConfirmButton size="sm" label="Publish" title="Publish this testimonial?" confirm="Publish" onConfirm={act(t.id, 'publish', 'Published')}>Check that the words match what the customer wrote, and that the permission is where it says.</ConfirmButton></Can><Can do="content.edit"><ConfirmButton size="sm" variant="danger" label="Remove" title="Remove it for good?" confirm="Remove" onConfirm={act(t.id, '', 'Removed')}>The words and the name are deleted and can’t be brought back.</ConfirmButton></Can></>}</div></Card>))}</ul>}</div>
  );
}
export default function Page() {
  return <><PageHead title="Testimonials">Only real customers, with a delivered order and their written permission. Customers who agree on the feedback form appear here by themselves.</PageHead><div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 xl:grid-cols-[1.4fr_1fr]"><Load from={useApi<Testimonials>('/cms/testimonials')}>{(d) => <List d={d} />}</Load><Can do="content.edit"><Add /></Can></div></>;
}
