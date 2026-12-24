import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Article } from '@/components/article';
import { Page, Title } from '@/components/chrome';
import { getPost, listing } from '@/lib/server';
type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { return listing(await getPost((await params).slug)); }
export default async function Post({ params }: P) { const p = await getPost((await params).slug); if (!p) notFound(); return <Page narrow><Link href="/blog" className="text-sm text-forest underline underline-offset-4">All notes</Link><article className="mt-5"><Title sub={p.summary}>{p.title}</Title><p className="-mt-4 mb-6 text-sm text-muted">{Math.max(1, Math.round(p.body.split(/\s+/).length / 200))} min read</p><Article body={p.body} /></article></Page>; }
