import type { Metadata } from 'next';
import Link from 'next/link';
import { Page, Title } from '@/components/chrome';
import { Faqs } from '@/components/home';
import { faqs } from '@/lib/content';
export const metadata: Metadata = { title: 'Help' };
const topics = [['/help/install', 'Install your eSIM', 'Steps for iPhone and Android'], ['/devices', 'Check your phone', 'Does it support eSIM?'], ['/track', 'Find an order', 'Get your code again'], ['/policies/refunds', 'Refunds', 'When you can get money back']];
export default function Help() { return <Page><Title>What do you need?</Title><ul className="grid gap-x-16 border-t-2 border-pine md:grid-cols-2">{topics.map(([h, t, b]) => <li key={h}><Link href={h} className="flex min-h-24 flex-col justify-center border-b border-mint px-1 py-4 hover:bg-mint"><span className="font-display text-2xl font-bold text-forest underline decoration-lime decoration-4 underline-offset-6">{t}</span><span className="mt-2 text-muted">{b}</span></Link></li>)}</ul><h2 className="mt-20 mb-6 text-3xl sm:text-4xl">Common questions</h2><Faqs items={faqs} /><p className="mt-8 text-lg">Didn’t find it? <Link href="/contact" className="font-semibold text-forest underline underline-offset-4">Write to us</Link></p></Page>; }
