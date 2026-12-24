import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Article } from '@/components/article';
import { Notice } from '@/components/kit';
import { Page, Title } from '@/components/chrome';
import { getPolicy, listing } from '@/lib/server';
type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { return listing(await getPolicy((await params).slug)); }
export default async function Policy({ params }: P) { const p = await getPolicy((await params).slug); if (!p) notFound(); return <Page narrow><Title sub={p.summary}>{p.title}</Title>{p.state === 'unknown' && <Notice tone="warn" title="We can’t load this policy right now">Please open this page again in a few minutes.</Notice>}{p.state === 'draft' && <Notice tone="warn" title="Draft layout, not legal text" className="mb-8">A lawyer must write or approve the final policy before launch.</Notice>}<Article body={p.body} /></Page>; }
