import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Notice } from '@/components/kit';
import { Page, Title } from '@/components/chrome';
import { policies } from '@/lib/content';
type P = { params: Promise<{ slug: string }> };
export const generateStaticParams = () => Object.keys(policies).map((slug) => ({ slug }));
export async function generateMetadata({ params }: P): Promise<Metadata> { return { title: policies[(await params).slug]?.title }; }
export default async function Policy({ params }: P) { const p = policies[(await params).slug]; if (!p) notFound(); return <Page narrow><Title sub={p.intro}>{p.title}</Title><Notice tone="warn" title="Draft layout, not legal text">A lawyer must write or approve the final policy before launch.</Notice><div className="mt-8 space-y-7">{p.sections.map(([t, b]) => <section key={t}><h2 className="text-2xl">{t}</h2><p className="mt-2 text-lg">{b}</p></section>)}</div></Page>; }
