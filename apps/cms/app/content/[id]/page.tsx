'use client';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { Badge, Button, ButtonLink, Card, ConfirmButton, Empty, Input, Logo, Notice, PageHead, Segmented, Textarea, cx, useToast } from '@simrayu/kit/portal';
import { statusTone, useCms, type Entry, type Status } from '@/lib/store';

export default function Editor() {
  const { id } = useParams<{ id: string }>();
  const entry = useCms().entries.find((e) => e.id === id);
  return entry ? <Form key={id} entry={entry} /> : <Empty page title="That content isn’t here" action={<ButtonLink href="/">All content</ButtonLink>}>New drafts disappear when the prototype reloads.</Empty>;
}
function Form({ entry }: { entry: Entry }) {
  const { save } = useCms(); const toast = useToast();
  const [f, setF] = useState(entry); const [size, setSize] = useState<'phone' | 'wide'>('phone'); const [err, setErr] = useState<Record<string, string>>({}); const [when, setWhen] = useState(entry.when ?? '2026-12-24T09:00');
  const up = (p: Partial<Entry>) => setF({ ...f, ...p });
  const dirty = JSON.stringify(f) !== JSON.stringify(entry);
  const commit = (status: Status, note: string) => {
    const er: Record<string, string> = {};
    if (!f.title.trim()) er.title = 'Add a title';
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(f.slug)) er.slug = 'Use lowercase letters, numbers and dashes';
    if (status !== 'Draft' && !f.body.trim()) er.body = 'Write something before sharing it';
    if (status === 'Scheduled' && when <= '2026-12-22T00:00') er.when = 'Choose a future time';
    setErr(er);
    if (Object.keys(er).length) return;
    const next = { ...f, status, when: status === 'Scheduled' ? when : undefined, updated: '2026-12-22' };
    save(next, note); setF(next); toast(note);
  };
  return <><PageHead title={f.title || 'Untitled'} actions={<Badge tone={statusTone[entry.status]}>{entry.status}</Badge>}>{f.type}{dirty ? '. You have unsaved changes.' : ''}</PageHead>
    {f.type === 'Policy' && <Notice tone="warn" className="mb-5">Policies need legal approval before they can be published. Publishing is switched off here.</Notice>}
    <div className="grid gap-6 xl:grid-cols-[1.2fr_1fr]"><div className="space-y-5"><Card className="space-y-4 p-5 sm:p-7"><Input label="Title" value={f.title} error={err.title} onChange={(e) => up({ title: e.target.value })} /><Input label="Web address" hint={`simrayu.com/…/${f.slug}`} value={f.slug} error={err.slug} onChange={(e) => up({ slug: e.target.value })} /><Textarea label="Summary" rows={2} value={f.summary} onChange={(e) => up({ summary: e.target.value })} /><Textarea label="Text" rows={12} hint="Leave an empty line between paragraphs." value={f.body} error={err.body} onChange={(e) => up({ body: e.target.value })} /></Card>
      <Card className="space-y-4 p-5 sm:p-7"><h2 className="text-2xl">How it looks in search</h2><Input label="Search title" hint={`${f.seoTitle.length} characters. Aim for 60 or fewer.`} value={f.seoTitle} onChange={(e) => up({ seoTitle: e.target.value })} /><Textarea label="Search description" rows={2} hint={`${f.seoText.length} characters. Aim for 155 or fewer.`} value={f.seoText} onChange={(e) => up({ seoText: e.target.value })} /></Card>
      <Card className="p-5 sm:p-7"><h2 className="text-2xl">Share it</h2><div className="mt-3 flex flex-wrap items-end gap-2"><Button variant="secondary" onClick={() => commit('Draft', 'Draft saved')}>Save draft</Button><Button variant="secondary" onClick={() => commit('In review', 'Sent for review')}>Send for review</Button>{entry.status === 'Published' ? <ConfirmButton variant="danger" label="Unpublish" title="Take this off the website?" confirm="Unpublish" onConfirm={() => commit('Unpublished', 'Unpublished')}>You can publish it again later.</ConfirmButton> : null}{f.type !== 'Policy' && <ConfirmButton label="Publish" title="Publish this?" confirm="Publish" onConfirm={() => commit('Published', 'Published in the demo')}>On the live system, it appears on the website within a minute.</ConfirmButton>}</div>{f.type !== 'Policy' && <div className="mt-5 flex flex-wrap items-end gap-2 border-t border-mint pt-5"><Input label="Publish later (Nepal time)" type="datetime-local" value={when} error={err.when} onChange={(e) => setWhen(e.target.value)} /><Button variant="secondary" onClick={() => commit('Scheduled', 'Scheduled')}>Schedule</Button></div>}</Card></div>
      <div><div className="sticky top-26"><div className="mb-3 flex items-center justify-between"><h2 className="text-2xl">Preview</h2><Segmented label="Preview size" value={size} onChange={setSize} options={[{ value: 'phone', label: 'Phone' }, { value: 'wide', label: 'Wide' }]} /></div><div className="rounded-card bg-white p-4 shadow-soft"><article className={cx('mx-auto min-h-80 rounded-[14px] bg-mist p-6 [overflow-wrap:anywhere]', size === 'phone' && 'max-w-[320px]')}><Logo width={120} /><h3 className="mt-6 text-3xl leading-[1.08]">{f.title || 'Title'}</h3><p className="mt-3 text-lg text-muted">{f.summary}</p><div className="mt-5 space-y-4">{f.body.split(/\n\s*\n/).filter(Boolean).map((p, i) => <p key={i}>{p}</p>)}</div></article></div></div></div></div></>;
}
