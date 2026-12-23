'use client';
import { useState } from 'react';
import { Button, Card, DataTable, Flag, Input, PageHead, Textarea, useToast } from '@simrayu/kit/portal';
import { destinations as seed } from '@simrayu/mock-data';
export default function Destinations() {
  const [list, setList] = useState(seed.map((d) => ({ slug: d.slug, name: d.name, code: d.code, note: d.note, seo: `${d.name} eSIM plans | SIMrayu` }))); const [open, setOpen] = useState<string | null>(null); const toast = useToast(); const d = list.find((x) => x.slug === open);
  const up = (p: object) => setList(list.map((x) => (x.slug === open ? { ...x, ...p } : x)));
  return <><PageHead title="Destination pages">Edit the words on each page. Plans, coverage and prices come from the catalogue.</PageHead>{d && <Card className="mb-6 p-5 sm:p-7"><h2 className="text-2xl">{d.name}</h2><div className="mt-4 grid gap-4 lg:grid-cols-2"><Textarea label="Introduction" rows={3} value={d.note} onChange={(e) => up({ note: e.target.value })} /><Input label="Search title" value={d.seo} onChange={(e) => up({ seo: e.target.value })} /></div><Button className="mt-4" onClick={() => { setOpen(null); toast('Saved for this demo'); }}>Done</Button></Card>}<DataTable label="Destination pages" rows={list} rowKey={(x) => x.slug} searchLabel="Destination" search={(x) => x.name} columns={[{ key: 'n', header: 'Destination', cell: (x) => <span className="flex items-center gap-3 font-semibold">{x.code && <Flag code={x.code} size={24} />}{x.name}</span>, value: (x) => x.name }, { key: 'i', header: 'Introduction', cell: (x) => x.note, wide: true }, { key: 'e', header: 'Edit', cell: (x) => <Button size="sm" variant="secondary" aria-label={`Edit ${x.name}`} onClick={() => { setOpen(x.slug); scrollTo({ top: 0 }); }}>Edit</Button> }]} /></>;
}
