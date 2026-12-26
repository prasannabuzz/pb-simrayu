'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { Badge, Button, Card, ConfirmButton, Input, Load, Notice, Textarea, api, day, dayTime, isoDay, useAct, useApi, useStaff } from '@simrayu/kit/portal';
import { address, statusName, statusTone, typeName, type Entry, type Revision, type Words } from '@/lib/types';

const FIELDS = ['title', 'summary', 'body', 'seoTitle', 'seoText', 'picture', 'link'] as const;
const wordsOf = (r: Words) => Object.fromEntries(FIELDS.map((k) => [k, r[k]])) as unknown as Words;
const same = (a: Words, b: Words) => FIELDS.every((k) => a[k] === b[k]);

/** What is being written, and the saved version it started from. */
export function useDraft(entry: Entry) {
  const newest = entry.revisions[0], [base, setBase] = useState<Revision>(newest), [f, setF] = useState<Words>(() => wordsOf(newest)), dirty = !same(f, base);
  const take = (r: Revision) => { setBase(r); setF(wordsOf(r)); };
  // Someone else saved. Show theirs, unless that would throw away what is typed here.
  if (newest.number > base.number && !dirty) take(newest);
  useEffect(() => { if (!dirty) return; const stay = (e: BeforeUnloadEvent) => e.preventDefault(); addEventListener('beforeunload', stay); return () => removeEventListener('beforeunload', stay); }, [dirty]);
  const save = async (note = '') => { const sent = f, r = await api<Revision>(`/cms/entries/${entry.id}/revisions`, { ...f, note }); setBase(r); setF((now) => (same(now, sent) ? wordsOf(r) : now)); return r.id; };
  const now = entry.revisions.find((r) => r.id === base.id) ?? base;
  return {
    entry, f, up: (p: Partial<Words>) => setF({ ...f, ...p }), dirty, now, save, live: entry.revisions.find((r) => r.status === 'published'),
    theirs: newest.number > base.number ? newest : undefined, take,
    /** The version to act on. What is typed is saved first, and a finished version is copied into a new one. */
    ready: async () => (dirty || !['draft', 'in_review', 'scheduled'].includes(now.status) ? save() : now.id),
  };
}
export type Draft = ReturnType<typeof useDraft>;

export const State = ({ d }: { d: Draft }) => <Badge tone={statusTone[d.now.status]}>{statusName[d.now.status]}</Badge>;
/** Says plainly what visitors see now. */
export function Situation({ d }: { d: Draft }) {
  const { live, now, theirs, entry } = d;
  return <div className="mb-5 space-y-3">
    {theirs && <Notice tone="warn" title={`${theirs.author} saved a newer version`}>If you save now, yours replaces it. Theirs stays under past versions.<Button size="sm" variant="secondary" className="mt-3 block" onClick={() => d.take(theirs)}>Drop mine and show theirs</Button></Notice>}
    {entry.type === 'policy' && !live && <Notice tone="warn" title="Not legal text yet">The website shows a draft with a warning until a lawyer approves this policy and it is published.</Notice>}
    {live && live.id !== now.id && <Notice>The website still shows version {live.number}, published {day(live.publishedAt)}. Your changes appear after you publish them.</Notice>}
    {now.status === 'scheduled' && <Notice title={`Goes live ${dayTime(now.publishAt)}`}>Nepal time. Saving a change cancels this, so schedule it again afterwards.</Notice>}
  </div>;
}

export function SearchWords({ d, fallback = 'The title' }: { d: Draft; fallback?: string }) {
  return <Card className="space-y-4 p-5 sm:p-7"><h2 className="text-2xl">How it looks in search</h2><Input label="Search title" maxLength={200} hint={`${d.f.seoTitle.length} characters. Aim for 50 or fewer, as “| SIMrayu” is added. ${fallback} is used if this is empty.`} value={d.f.seoTitle} onChange={(e) => d.up({ seoTitle: e.target.value })} /><Textarea label="Search description" rows={2} maxLength={400} hint={`${d.f.seoText.length} characters. Aim for 155 or fewer. The summary is used if this is empty.`} value={d.f.seoText} onChange={(e) => d.up({ seoText: e.target.value })} /></Card>;
}

/** Save, review, publish and schedule. `check` gives a message when something is missing, and `wrong` is true while something typed can’t be saved. */
export function Workflow({ d, check, wrong = false }: { d: Draft; check: (sharing: boolean) => boolean; wrong?: boolean }) {
  const { can } = useStaff(), { act, busy } = useAct(), [when, setWhen] = useState(`${isoDay(1)}T09:00`), [lawyer, setLawyer] = useState('');
  const { entry, now, dirty, live } = d, policy = entry.type === 'policy', publish = can('content.publish'), done = now.status === 'published' && !dirty;
  const post = (path: string, body: object = {}) => api(`/cms/${path}`, body), approved = policy ? { approvedBy: lawyer.trim() } : {}, ok = !policy || lawyer.trim().length >= 3;
  const at = `${when}:00+05:45`, later = !!when && Date.parse(at) > Date.now();
  // The question opens only when there is something to publish.
  const complete = !wrong && !!d.f.title.trim() && (!!d.f.body.trim() || entry.type === 'banner');
  const signed = policy && <Input className="mt-4" label="Which lawyer approved this exact text?" hint="Kept with this version and in the audit log." value={lawyer} onChange={(e) => setLawyer(e.target.value)} />;
  if (!can('content.edit')) return <Notice>Your role can read this but not change it.</Notice>;
  return <Card className="p-5 sm:p-7"><h2 className="text-2xl">Share it</h2>
    <div className="mt-3 flex flex-wrap items-end gap-2">
      <Button variant="secondary" disabled={busy || !dirty || wrong} onClick={() => check(false) && act(() => d.save(), 'Draft saved')}>Save draft</Button>
      {now.status !== 'in_review' || dirty ? <Button variant="secondary" disabled={busy || done || wrong || now.status === 'scheduled'} onClick={() => check(true) && act(async () => post(`revisions/${await d.ready()}/submit`), 'Sent for review')}>Send for review</Button>
        : <Button variant="secondary" disabled={busy} onClick={() => act(() => post(`revisions/${now.id}/return`), 'Back to draft')}>Back to draft</Button>}
      {publish && <ConfirmButton label="Publish" title="Publish this?" confirm="Publish" disabled={busy || done || !complete} ready={ok} onConfirm={async () => { await post(`revisions/${await d.ready()}/publish`, approved); }}>{entry.type === 'banner' && entry.slug !== 'home' ? 'It appears on the Home screen of the app within a few minutes.' : 'It appears on the website within a minute.'}{signed}</ConfirmButton>}
      {publish && live && !['page', 'guide'].includes(entry.type) && entry.slug !== 'home' && <ConfirmButton variant="danger" label="Take down" title="Take this off the website?" confirm="Take down" onConfirm={() => post(`entries/${entry.id}/unpublish`)}>{policy ? 'The website goes back to the draft with its warning.' : entry.type === 'banner' ? 'The app stops showing it within a few minutes. You can publish it again later.' : 'Visitors can’t open it any more. You can publish it again later.'}</ConfirmButton>}
    </div>
    {publish ? <div className="mt-5 flex flex-wrap items-end gap-2 border-t border-mint pt-5"><Input label="Publish later (Nepal time)" type="datetime-local" value={when} error={later ? undefined : 'Choose a time in the future'} onChange={(e) => setWhen(e.target.value)} />
      <ConfirmButton variant="secondary" label="Schedule" title="Publish this later?" confirm="Schedule" disabled={busy || done || !later || !complete} ready={ok} onConfirm={async () => { await post(`revisions/${await d.ready()}/schedule`, { publishAt: at, ...approved }); }}>It goes live by itself on {later ? dayTime(at) : 'that day'}, Nepal time.{signed}</ConfirmButton>
      {now.status === 'scheduled' && <Button variant="secondary" disabled={busy} onClick={() => act(() => post(`revisions/${now.id}/return`), 'Schedule cancelled')}>Cancel the schedule</Button>}</div>
      : <p className="mt-4 text-muted">A content manager publishes it after review.</p>}
  </Card>;
}

export function PastVersions({ d }: { d: Draft }) {
  const edit = useStaff().can('content.edit');
  return <Card className="p-5 sm:p-7"><h2 className="text-2xl">Past versions</h2><p className="mt-1 text-muted">Every save is kept. Restoring one adds a new draft, so nothing is lost.</p>
    <ol className="mt-4 divide-y divide-mint">{d.entry.revisions.map((r) => <li key={r.id} className="flex flex-wrap items-start gap-x-4 gap-y-2 py-4"><div className="min-w-52 flex-1"><p className="flex flex-wrap items-center gap-2 font-semibold">Version {r.number}<Badge tone={statusTone[r.status]}>{statusName[r.status]}</Badge></p><p className="mt-1 text-sm text-muted">{dayTime(r.createdAt)}, {r.author}{r.approvedBy && `. Approved by ${r.approvedBy}`}{r.note && `. ${r.note}`}</p>
      <details className="mt-1"><summary className="min-h-8 cursor-pointer text-sm font-semibold text-forest">Show the text</summary><div className="mt-2 space-y-2 rounded-[14px] bg-mist p-4 text-sm whitespace-pre-wrap [overflow-wrap:anywhere]"><strong>{r.title}</strong>{r.summary && <p>{r.summary}</p>}<p>{r.body}</p></div></details></div>
      {edit && r.id !== d.now.id && <ConfirmButton size="sm" variant="secondary" label="Restore" title={`Bring back version ${r.number}?`} confirm="Restore as a draft" onConfirm={async () => d.take(await api<Revision>(`/cms/revisions/${r.id}/restore`, {}))}>It becomes a new draft. The website doesn’t change until you publish it.{d.dirty && ' What you typed and didn’t save is lost.'}</ConfirmButton>}</li>)}</ol></Card>;
}

export const Where = ({ d }: { d: Draft }) => <>{typeName[d.entry.type]} at {address(d.entry.type, d.entry.slug)}{d.dirty && '. You have unsaved changes.'}</>;
/** Reads one entry, and starts again when another is opened. */
export function WithEntry({ id, children }: { id: string; children: (e: Entry) => ReactNode }) { return <Load from={useApi<Entry>(`/cms/entries/${id}`)}>{(e) => <div key={e.id}>{children(e)}</div>}</Load>; }
