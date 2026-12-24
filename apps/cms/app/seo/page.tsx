'use client';
import Link from 'next/link';
import { Badge, DataTable, Load, PageHead, useApi } from '@simrayu/kit/portal';
import { editorOf, typeName, type Place, type Row } from '@/lib/types';
interface Listing { id: string; href: string; type: string; title: string; text: string }
const issues = (l: Listing) => [l.title.length > 50 && 'Title is long', !l.text && 'No description', l.text.length > 155 && 'Description is long'].filter(Boolean) as string[];
export default function Seo() {
  const entries = useApi<Row[]>('/cms/entries'), places = useApi<Place[]>('/cms/destinations');
  return <><PageHead title="Search listings">How each page appears in search results, and what to fix.</PageHead><Load from={entries}>{(rows) => <Load from={places}>{(all) => {
    const list: Listing[] = [...rows.filter((r) => r.type !== 'faq').map((r) => ({ id: r.id, href: editorOf(r), type: typeName[r.type], title: r.seoTitle || r.title, text: r.seoText || r.summary })), ...all.filter((p) => p.visible).map((p) => ({ id: p.id, href: `/destinations?open=${p.slug}`, type: 'Destination', title: p.seoTitle || `${p.name} eSIM plans`, text: p.seoText || p.note }))];
    return <DataTable label="Search listings" pageSize={15} rows={list} rowKey={(l) => l.id} searchLabel="Page" search={(l) => `${l.title} ${l.text}`} filters={[{ label: 'Check', options: [{ label: 'Needs a fix', test: (l) => issues(l).length > 0 }] }, { label: 'Type', options: [...new Set(list.map((l) => l.type))].map((t) => ({ label: t, test: (l: Listing) => l.type === t })) }]} columns={[{ key: 'p', header: 'Listing', cell: (l) => <div className="max-w-xl whitespace-normal"><Link href={l.href} className="font-semibold text-forest underline underline-offset-4">{l.title}</Link><p className="text-sm text-muted">{l.text}</p></div>, value: (l) => l.title, wide: true }, { key: 't', header: 'Type', cell: (l) => l.type, value: (l) => l.type }, { key: 'l', header: 'Title length', cell: (l) => l.title.length, value: (l) => l.title.length, align: 'right' }, { key: 'c', header: 'Check', cell: (l) => { const x = issues(l); return x.length ? <Badge tone="warn">{x.join(', ')}</Badge> : <Badge tone="good">Good</Badge>; } }]} />;
  }}</Load>}</Load></>;
}
