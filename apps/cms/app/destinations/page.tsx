'use client';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { Badge, Button, Card, DataTable, Flag, Input, Load, PageHead, Textarea, api, useAct, useApi, useStaff } from '@simrayu/kit/portal';
import type { Place } from '@/lib/types';
function Edit({ p, onDone }: { p: Place; onDone: () => void }) {
  const { act, busy } = useAct(), [f, setF] = useState({ note: p.note, seoTitle: p.seoTitle, seoText: p.seoText });
  const save = async () => { if (await act(() => api(`/cms/destinations/${p.id}`, f, 'PATCH'), `${p.name} is updated on the website`)) onDone(); };
  return <Card className="mb-6 p-5 sm:p-7"><h2 className="text-2xl">{p.name}</h2><div className="mt-4 grid gap-4 lg:grid-cols-2"><Textarea label="Introduction" rows={3} maxLength={300} value={f.note} error={f.note.trim() ? undefined : 'Add a short description'} onChange={(e) => setF({ ...f, note: e.target.value })} /><Textarea label="Search description" rows={3} maxLength={400} hint="The introduction is used if this is empty." value={f.seoText} onChange={(e) => setF({ ...f, seoText: e.target.value })} /><Input label="Search title" maxLength={200} hint={`“${p.name} eSIM plans” is used if this is empty.`} value={f.seoTitle} onChange={(e) => setF({ ...f, seoTitle: e.target.value })} /></div><div className="mt-5 flex gap-2"><Button disabled={busy || !f.note.trim()} onClick={save}>Save to the website</Button><Button variant="secondary" onClick={onDone}>Close</Button></div></Card>;
}
export default function Destinations() {
  const publish = useStaff().can('content.publish'), [open, setOpen] = useState(useSearchParams().get('open'));
  return <><PageHead title="Destination pages">The words on each page. Saving changes the website within a minute. Plans, coverage and prices come from the catalogue.</PageHead><Load from={useApi<Place[]>('/cms/destinations')}>{(rows) => { const p = publish && rows.find((x) => x.slug === open); return <>{p && <Edit key={p.id} p={p} onDone={() => setOpen(null)} />}
    <DataTable label="Destination pages" rows={rows} rowKey={(x) => x.id} searchLabel="Destination" search={(x) => x.name} columns={[{ key: 'n', header: 'Destination', cell: (x) => <span className="flex items-center gap-3 font-semibold">{x.iso2 && <Flag code={x.iso2} size={24} />}{x.name}</span>, value: (x) => x.name }, { key: 'i', header: 'Introduction', cell: (x) => x.note, wide: true }, { key: 'v', header: 'In the shop', cell: (x) => (x.visible ? <Badge tone="good">Shown</Badge> : <Badge>Hidden</Badge>), value: (x) => (x.visible ? 'Shown' : 'Hidden') }, ...(publish ? [{ key: 'e', header: 'Edit', cell: (x: Place) => <Button size="sm" variant="secondary" aria-label={`Edit ${x.name}`} onClick={() => { setOpen(x.slug); scrollTo({ top: 0 }); }}>Edit</Button> }] : [])]} /></>; }}</Load></>;
}
