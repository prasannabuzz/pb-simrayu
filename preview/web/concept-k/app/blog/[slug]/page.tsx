import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Page, Title } from '@/components/chrome';
import { posts } from '@/lib/content';
type P = { params: Promise<{ slug: string }> };
export const generateStaticParams = () => posts.map(({ slug }) => ({ slug }));
export async function generateMetadata({ params }: P): Promise<Metadata> { const { slug } = await params; return { title: posts.find((p) => p.slug === slug)?.title }; }
export default async function Post({ params }: P) { const { slug } = await params; const p = posts.find((x) => x.slug === slug); if (!p) notFound(); return <Page narrow><Link href="/blog" className="text-sm text-rhododendron underline underline-offset-4">All notes</Link><article className="mt-5"><Title sub={p.summary}>{p.title}</Title><div className="space-y-5 text-lg leading-relaxed">{p.body.map((b) => <p key={b}>{b}</p>)}</div></article></Page>; }
