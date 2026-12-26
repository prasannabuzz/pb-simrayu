import type { Metadata } from 'next';
import { ButtonLink, Mark } from '@/components/kit';
import { Article } from '@/components/article';
import { Page, Title } from '@/components/chrome';
import { getAbout } from '@/lib/server';
export async function generateMetadata(): Promise<Metadata> { const w = await getAbout(); return { title: w.seoTitle === w.title ? 'About' : w.seoTitle, description: w.seoText || undefined }; }
export default async function About() { const w = await getAbout(), at = w.body.search(/^## /m), cut = at < 0 ? w.body.length : at; return <Page narrow><Title sub={w.summary || undefined}>{w.title}</Title><Article body={w.body.slice(0, cut)} /><div className="my-10 grid place-items-center rounded-card bg-panel py-14"><Mark size={150} /></div><Article body={w.body.slice(cut)} /><ButtonLink href="/destinations" className="mt-8">Find a plan</ButtonLink></Page>; }
