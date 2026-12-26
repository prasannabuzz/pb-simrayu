'use client';
import Link from 'next/link';
import { useState } from 'react';
import { ArrowDown, Earth, MessageCircleQuestion, ReceiptText, ShieldCheck, Wallet } from 'lucide-react';
import { coupons } from '@simrayu/mock-data';
import { DeviceCheck } from './device';
import { ButtonLink, Card, Lines, textLink } from './kit';
import { PlacePanel } from './places';
import { Luggage, Scene } from './scene';
import { faqs, posts } from '@/lib/content';

const offer = coupons.find((c) => c.code === 'FIRSTTRIP')!;
const why = [[Wallet, 'Pay in rupees with Khalti, eSewa or a bank transfer'], [Earth, 'eSIMs for one country, a region or the whole world'], [ReceiptText, 'The price you see includes tax and fees'], [ShieldCheck, 'Your money back if we can’t deliver']] as const;
const steps = [['fields', 'Choose your eSIM', 'Pick where you’re going and how much data you want.'], ['peaks', 'Install it at home', 'Scan the code on Wi-Fi. Your Nepali SIM stays in the phone.'], ['city', 'Land and connect', 'Choose the eSIM for mobile data and switch on its roaming.']];
const pic: Record<string, string> = { fields: 'in', peaks: 'bt', city: 'sg' };
export function Faqs({ items }: { items: typeof faqs }) {
  return <div className="grid items-start gap-3 md:grid-cols-2 md:gap-4">{items.map((f) => <details key={f.q} className="group rounded-[16px] bg-white px-5 shadow-soft"><summary className="flex min-h-17 list-none items-center justify-between gap-4 py-3 text-lg font-semibold text-pine [&::-webkit-details-marker]:hidden">{f.q}<ArrowDown size={20} aria-hidden className="shrink-0 transition-transform group-open:rotate-180" /></summary><p className="pb-5 text-muted">{f.a}</p></details>)}</div>;
}
export function Home() {
  const [tab, setTab] = useState<'how' | 'phone'>('how'), wrap = 'mx-auto max-w-[1240px] px-4 sm:px-8';
  return (
    <>
      <section className={`${wrap} grid items-center gap-x-10 pt-4 md:grid-cols-[1.25fr_1fr] md:pt-12`}><Luggage className="mx-auto w-52 md:order-2 md:w-full md:max-w-[420px]" /><div><h1 className="text-[40px] leading-[1.05] sm:text-6xl">{offer.percent}% off your first eSIM</h1><p className="mt-4 max-w-lg text-xl text-pine">Start your trip online, not in a SIM queue. Use the code <strong>{offer.code}</strong> at checkout.</p><p className="mt-3 max-w-lg text-[15px] text-muted">Ends {new Date(offer.ends).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}. The discount is smaller on plans that are already near their lowest price.</p><ButtonLink href="/destinations" size="lg" className="mt-7">Browse the eSIM store</ButtonLink></div></section>
      <nav aria-label="On this page" className={`${wrap} mt-10 grid gap-3 sm:grid-cols-3 sm:gap-4 md:mt-14`}>{[['#how', 'How it works'], ['#places', 'Locations'], ['#questions', 'Questions']].map(([h, l]) => <a key={h} href={h} className="flex min-h-15 items-center justify-between rounded-[16px] bg-white px-5 font-semibold text-pine shadow-soft hover:bg-mint">{l}<ArrowDown size={20} aria-hidden /></a>)}</nav>
      <section className="mx-auto mt-14 max-w-[1320px] px-3 sm:px-6"><div className="relative overflow-hidden rounded-[36px] bg-mint px-5 pt-12 pb-36 text-center sm:rounded-[64px] sm:px-12 sm:pt-16 sm:pb-44"><h2 className="mx-auto max-w-2xl text-3xl sm:text-5xl">Why buy from SIMrayu</h2><ul className="mx-auto mt-10 grid max-w-5xl grid-cols-2 gap-x-5 gap-y-9 lg:grid-cols-4">{why.map(([I, t]) => <li key={t}><span className="mx-auto grid size-20 place-items-center rounded-full bg-white text-pine sm:size-24"><I aria-hidden size={36} strokeWidth={1.8} /></span><p className="mx-auto mt-4 max-w-52 text-[17px] leading-snug font-semibold text-pine sm:text-lg">{t}</p></li>)}</ul>
        <svg aria-hidden viewBox="0 0 1200 130" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-28 w-full sm:h-32"><path d="M0 70c180-70 330-20 520 0s420-90 680-30v90H0Z" fill="#8fd3b0" /><path d="M0 100C200 40 380 110 600 96s380-60 600-10v44H0Z" fill="#01924f" /><path d="M0 122c260-30 480 6 700-4s340-18 500-4v16H0Z" fill="#003522" /></svg></div></section>
      <section id="how" className={`${wrap} scroll-mt-24 pt-20 sm:pt-24`}><h2 className="sr-only">How it works</h2><div className="mx-auto max-w-[920px]"><Lines label="Learn more" value={tab} onChange={setTab} options={[{ value: 'how', label: 'How it works' }, { value: 'phone', label: 'Will my phone work?' }]} /></div>
        {tab === 'how' ? <><ol className="mt-9 grid gap-5 md:grid-cols-3">{steps.map(([s, t, b]) => <li key={t} className="overflow-hidden rounded-[24px] bg-white shadow-soft"><Scene place={pic[s]!} className="h-40" /><div className="p-6"><h3 className="text-2xl">{t}</h3><p className="mt-2 text-muted">{b}</p></div></li>)}</ol><p className="mt-6 text-center"><Link href="/help/install" className={textLink}>Read the install guide</Link></p></> : <Card className="mx-auto mt-9 max-w-[920px]"><DeviceCheck /></Card>}</section>
      <section id="places" className="mx-auto max-w-[1320px] scroll-mt-20 px-3 pt-20 sm:px-6 sm:pt-24"><PlacePanel all /></section>
      <section id="questions" className={`${wrap} scroll-mt-24 pt-20 sm:pt-24`}><div className="mb-7 flex flex-wrap items-center justify-between gap-4"><h2 className="text-3xl sm:text-5xl">Questions people ask</h2><ButtonLink href="/help" variant="secondary">Go to the help centre</ButtonLink></div><Faqs items={faqs} />
        <div className="mt-5 flex flex-wrap items-center gap-5 rounded-[24px] bg-mint p-6 sm:p-8"><MessageCircleQuestion size={40} aria-hidden className="text-forest" /><div className="min-w-60 flex-1"><h3 className="text-2xl">Need a person?</h3><p className="text-pine">Tell us what’s happening and we’ll help you fix it.</p></div><ButtonLink href="/contact" variant="dark">Contact us</ButtonLink></div></section>
      <section className={`${wrap} pt-20 pb-24 sm:pt-24`}><h2 className="text-3xl sm:text-5xl">Before you travel</h2><ul className="mt-7 grid gap-5 md:grid-cols-3">{posts.map((p, i) => <li key={p.slug}><Link href={`/blog/${p.slug}`} className="block h-full overflow-hidden rounded-[24px] bg-white shadow-soft hover:shadow-[0_0_0_2.5px_var(--color-pine)]"><Scene place={['th', 'ae', 'ca'][i]!} className="h-36" /><span className="block p-6"><strong className="font-display text-xl leading-tight text-pine">{p.title}</strong><span className="mt-2 block text-muted">{p.summary}</span></span></Link></li>)}</ul></section>
    </>
  );
}
