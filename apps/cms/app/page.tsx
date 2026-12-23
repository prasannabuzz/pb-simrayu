'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Badge, Button, DataTable, PageHead } from '@simrayu/kit/portal';
import { statusTone, useCms, type Entry } from '@/lib/store';
export default function Content() {
  const { entries, create } = useCms(); const router = useRouter();
  return <><PageHead title="All content" actions={<Button onClick={() => router.push(`/content/${create()}`)}>New blog post</Button>}>Pages, posts, policies and banners. Orders, prices and stock are managed in Operations.</PageHead><DataTable label="Content" pageSize={15} rows={entries} rowKey={(e) => e.id} searchLabel="Title" search={(e) => `${e.title} ${e.summary}`} filters={[{ label: 'Type', options: ['Blog', 'Page', 'Policy', 'Guide', 'Banner'].map((t) => ({ label: t, test: (e: Entry) => e.type === t })) }, { label: 'Status', options: Object.keys(statusTone).map((s) => ({ label: s, test: (e: Entry) => e.status === s })) }]} columns={[{ key: 't', header: 'Title', cell: (e) => <Link href={`/content/${e.id}`} className="font-semibold text-forest underline underline-offset-4">{e.title || 'Untitled'}</Link>, value: (e) => e.title, wide: true }, { key: 'y', header: 'Type', cell: (e) => e.type, value: (e) => e.type }, { key: 's', header: 'Status', cell: (e) => <Badge tone={statusTone[e.status]}>{e.status}</Badge>, value: (e) => e.status }, { key: 'u', header: 'Changed', cell: (e) => e.updated, value: (e) => e.updated }]} /></>;
}
