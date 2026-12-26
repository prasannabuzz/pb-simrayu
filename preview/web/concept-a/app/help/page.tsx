import type { Metadata } from 'next';
import Link from 'next/link';
import { Page, Title } from '@/components/chrome';
import { Faqs } from '@/components/home';
import { faqs } from '@/lib/content';
export const metadata: Metadata = { title: 'Help' };
const topics = [['/help/install', 'Install your eSIM', 'Steps for iPhone and Android'], ['/devices', 'Check your phone', 'Does it support eSIM?'], ['/track', 'Find an order', 'Get your code again'], ['/policies/refunds', 'Refunds', 'When you can get money back']];
export default function Help() { return <Page><Title sub="Most fixes take a minute.">How can we help?</Title><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{topics.map(([h, t, b]) => <Link key={h} href={h} className="rounded-card border border-mint bg-white p-5 hover:border-forest"><span className="block font-display text-lg font-semibold text-pine">{t}</span><span className="text-muted">{b}</span></Link>)}</div><h2 className="mt-14 mb-5 text-3xl">Common questions</h2><Faqs items={faqs} /><p className="mt-6">Didn’t find it? <Link href="/contact" className="font-semibold text-forest underline underline-offset-4">Contact us</Link></p></Page>; }
