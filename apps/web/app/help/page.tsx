import type { Metadata } from 'next';
import Link from 'next/link';
import { Page, Title } from '@/components/chrome';
import { Faqs } from '@/components/home';
import { textLink } from '@/components/kit';
import { getFaqs } from '@/lib/server';
export const metadata: Metadata = { title: 'Help' };
const topics = [['/help/install', 'Install your eSIM', 'Steps for iPhone and Android'], ['/devices', 'Check your phone', 'Does it support eSIM?'], ['/track', 'Find an order', 'Get your code again'], ['/policies/refunds', 'Refunds', 'When you can get money back']];
export default async function Help() { const faqs = await getFaqs(); return <Page><Title>How can we help?</Title><ul className="grid gap-3 sm:grid-cols-2">{topics.map(([h, t, b]) => <li key={h}><Link href={h} className="block h-full rounded-card bg-white p-6 text-pine shadow-soft hover:bg-mint"><span className="font-display text-2xl font-bold">{t}</span><span className="mt-1 block">{b}</span></Link></li>)}</ul>{faqs.length > 0 && <><h2 className="mt-14 mb-5 text-3xl">Questions people ask</h2><Faqs items={faqs} /></>}<p className="mt-8 text-lg">Need a person? <Link href="/contact" className={textLink}>Contact us</Link></p></Page>; }
