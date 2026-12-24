import type { Metadata } from 'next';
import Link from 'next/link';
import { Page, Title } from '@/components/chrome';
import { getPosts } from '@/lib/server';
export const metadata: Metadata = { title: 'Travel notes' };
export default async function Blog() { const posts = await getPosts(); return <Page narrow><Title sub="Short, useful reads before you go.">Travel notes</Title>{posts.length ? <ul className="grid gap-4">{posts.map((p) => <li key={p.slug}><Link href={`/blog/${p.slug}`} className="group block rounded-card bg-white p-6 shadow-soft hover:bg-mint"><h2 className="text-2xl group-hover:underline">{p.title}</h2><p className="mt-1 text-lg text-muted">{p.summary}</p></Link></li>)}</ul> : <p className="text-lg text-muted">Nothing here yet.</p>}</Page>; }
