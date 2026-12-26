import type { Metadata } from 'next';
import Link from 'next/link';
import { Page, Title } from '@/components/chrome';
import { posts } from '@/lib/content';
export const metadata: Metadata = { title: 'Travel notes' };
export default function Blog() { return <Page narrow><Title sub="Short, useful reads before you go.">Travel notes</Title><ul className="grid gap-4">{posts.map((p) => <li key={p.slug}><Link href={`/blog/${p.slug}`} className="group block rounded-card bg-white p-6 shadow-soft hover:bg-blush"><h2 className="text-2xl group-hover:underline">{p.title}</h2><p className="mt-1 text-lg text-stone">{p.summary}</p><p className="mt-2 text-sm text-stone">{p.read} read</p></Link></li>)}</ul></Page>; }
