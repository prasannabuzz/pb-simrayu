import type { Metadata } from 'next';
import { sections } from '@simrayu/kit/text';
import { Page, Title } from '@/components/chrome';
import { Card } from '@/components/kit';
import { InstallSteps } from '@/components/install';
import { getInstall } from '@/lib/server';
export async function generateMetadata(): Promise<Metadata> { const w = await getInstall(); return { title: w.seoTitle === w.title ? 'Install guide' : w.seoTitle, description: w.seoText || undefined }; }
/** The steps are part of the website. The list of fixes is written in the CMS. */
export default async function Install() { const w = await getInstall(), fixes = sections(w.body); return <Page narrow><Title sub={w.summary}>{w.title}</Title><Card><InstallSteps title="Step by step" /></Card>{fixes.length > 0 && <><h2 className="mt-12 text-3xl">If something goes wrong</h2><div className="mt-5 space-y-6">{fixes.map((s, i) => <section key={i}>{s.heading && <h3 className="text-xl">{s.heading}</h3>}{s.text.map((t, j) => <p key={j} className="mt-1 text-muted">{t}</p>)}</section>)}</div></>}</Page>; }
