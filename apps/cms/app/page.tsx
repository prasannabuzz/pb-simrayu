'use client';
import Link from 'next/link';
import { Badge, ButtonLink, Can, DataTable, Load, PageHead, dayTime, useApi } from '@simrayu/kit/portal';
import { editorOf, statusName, statusTone, typeName, type Row, type Status, type Type } from '@/lib/types';
const types: Type[] = ['blog', 'page', 'policy', 'guide', 'faq', 'banner'], statuses: Status[] = ['draft', 'in_review', 'scheduled', 'published', 'unpublished'];
export default function Content() {
  return <><PageHead title="All content" actions={<Can do="content.edit"><ButtonLink href="/content/new?type=blog">New blog post</ButtonLink><ButtonLink href="/content/new?type=banner" variant="secondary">New app banner</ButtonLink></Can>}>Everything written on the website. Orders, prices and plans are in Operations.</PageHead>
    <Load from={useApi<Row[]>('/cms/entries')}>{(rows) => <DataTable label="Content" pageSize={15} rows={rows} rowKey={(r) => r.id} searchLabel="Title" search={(r) => `${r.title} ${r.summary}`} filters={[{ label: 'Type', options: types.map((t) => ({ label: typeName[t], test: (r: Row) => r.type === t })) }, { label: 'Status', options: statuses.map((s) => ({ label: statusName[s], test: (r: Row) => r.status === s })) }]} columns={[
      { key: 't', header: 'Title', cell: (r) => <Link href={editorOf(r)} className="font-semibold text-forest underline underline-offset-4">{r.title}</Link>, value: (r) => r.title, wide: true }, { key: 'y', header: 'Type', cell: (r) => typeName[r.type], value: (r) => typeName[r.type] },
      { key: 's', header: 'Newest version', cell: (r) => <Badge tone={statusTone[r.status]}>{statusName[r.status]}</Badge>, value: (r) => statusName[r.status] }, { key: 'l', header: 'Live', cell: (r) => (r.live ? 'Yes' : 'No'), value: (r) => (r.live ? 'Yes' : 'No') },
      { key: 'u', header: 'Changed', cell: (r) => <>{dayTime(r.updatedAt)}<span className="block text-sm text-muted">{r.author}</span></>, value: (r) => r.updatedAt }]} />}</Load></>;
}
