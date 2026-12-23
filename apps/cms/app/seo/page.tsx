'use client';
import Link from 'next/link';
import { Badge, DataTable, PageHead } from '@simrayu/kit/portal';
import { useCms, type Entry } from '@/lib/store';
const issues = (e: Entry) => [!e.seoTitle && 'No search title', e.seoTitle.length > 60 && 'Title is long', !e.seoText && 'No description', e.seoText.length > 155 && 'Description is long'].filter(Boolean) as string[];
export default function Seo() {
  return <><PageHead title="Search listings">How each page appears in search results, and what to fix.</PageHead><DataTable label="Search listings" rows={useCms().entries.filter((e) => e.type !== 'Banner')} rowKey={(e) => e.id} searchLabel="Page" search={(e) => e.title} filters={[{ label: 'Check', options: [{ label: 'Needs a fix', test: (e) => issues(e).length > 0 }] }]} columns={[{ key: 'p', header: 'Listing', cell: (e) => <div className="max-w-xl whitespace-normal"><Link href={`/content/${e.id}`} className="font-semibold text-forest underline underline-offset-4">{e.seoTitle || e.title || 'Untitled'}</Link><p className="text-sm text-muted">{e.seoText}</p></div>, value: (e) => e.seoTitle, wide: true }, { key: 'l', header: 'Title length', cell: (e) => e.seoTitle.length, value: (e) => e.seoTitle.length, align: 'right' }, { key: 'c', header: 'Check', cell: (e) => { const x = issues(e); return <Badge tone={x.length ? 'warn' : 'good'}>{x[0] ?? 'Good'}</Badge>; }, value: (e) => issues(e).length }]} /></>;
}
