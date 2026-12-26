'use client';
import Link from 'next/link';
import { useState } from 'react';
import { ArrowDown, MapPinned, MessageCircleQuestion, ReceiptText, ShieldCheck, Wallet } from 'lucide-react';
import { destinations, fromPrice } from '@simrayu/mock-data';
import { Waves } from '@simrayu/ui';
import { wrap } from './chrome';
import { DeviceCheck } from './device';
import { LengthWord, PlaceWord, Planner, UseWord, useSuggestion, useTrip } from './guide';
import { ButtonLink, Card, Flag, cx } from './kit';
import { PlaceRow, WideCard, popular, wide } from './places';
import { Scene } from './scene';
import { faqs } from '@/lib/content';
import { useStore } from '@/lib/store';

const reasons = ['Work abroad', 'Study', 'Holidays', 'Close to home', 'Pilgrimage'] as const;
const steps = [['in', 'h-24 md:h-28', 'Choose', 'Tell us your trip, or pick the data and days yourself.'], ['bt', 'h-24 md:h-44', 'Install', 'Scan the code on home Wi‑Fi. Your Nepali SIM stays in the phone.'], ['sg', 'h-24 md:h-60', 'Land', 'Choose the eSIM for mobile data and switch on its roaming.']] as const;
const promises = [[ReceiptText, 'The price you see is the price you pay', 'Tax and fees are included before you reach the payment page.'], [Wallet, 'Pay the way you already do', 'Khalti, eSewa or a bank transfer, in rupees.'], [MapPinned, 'No guessing about coverage', 'If we can’t confirm something, the plan says so.'], [ShieldCheck, 'Your money back if we can’t deliver', 'You choose: a refund, or help finding another plan.']] as const;
const h2 = 'text-3xl leading-tight sm:text-5xl';

export function Faqs({ items }: { items: typeof faqs }) {
  return <div className="grid items-start gap-3 md:grid-cols-2 md:gap-4">{items.map((f) => <details key={f.q} className="group rounded-[16px] bg-white px-5 shadow-soft"><summary className="flex min-h-17 list-none items-center justify-between gap-4 py-3 text-lg font-semibold text-pine [&::-webkit-details-marker]:hidden">{f.q}<ArrowDown size={20} aria-hidden className="shrink-0 transition-transform group-open:rotate-180" /></summary><p className="pb-5 text-muted">{f.a}</p></details>)}</div>;
}
export function Home() {
  const { trip } = useTrip(), s = useSuggestion(trip.slug), { money } = useStore();
  const [why, setWhy] = useState<(typeof reasons)[number]>('Work abroad');
  return (
    <>
      <section className="relative">
        <div aria-hidden className="absolute inset-x-0 top-0 h-[400px] sm:h-[440px]"><div className="h-full bg-pine" /><div className="bg-pine"><Waves tone="dark" seed={1} className="-mb-px h-24 sm:h-36" /></div></div>
        <div className={`${wrap} relative pt-9 sm:pt-12`}>
          <div className="on-dark text-white"><h1 className="text-[42px] leading-[1.02] sm:text-6xl lg:text-7xl">Your signal, wherever you land.</h1><p className="mt-4 max-w-xl text-lg text-mint">Tell us your trip and we’ll find the eSIM. Pay in rupees, and keep your Nepali number.</p></div>
          <div className="mt-8 rounded-[28px] bg-white p-5 shadow-[0_14px_44px_rgb(0_53_34/0.18)] sm:p-9 lg:p-10">
            <p className="mb-9 font-display text-[31px] leading-[1.28] font-extrabold tracking-[-0.02em] text-pine sm:text-5xl sm:leading-[1.24]">I’m going to <PlaceWord /> for <LengthWord end="," /> mostly for <UseWord end="." /></p>
            <Planner slug={trip.slug} plan={s.plan} why={s.why} suggested={s.suggested} onPick={s.pick} />
          </div>
        </div>
      </section>

      <section className={`${wrap} grid gap-10 pt-20 lg:grid-cols-[1fr_1.35fr] lg:gap-12`}>
        <div className="on-dark h-fit rounded-[24px] bg-ink p-3 text-white sm:p-4"><h2 className="px-3 pt-2 pb-3 text-2xl">Departures from Kathmandu</h2><ul>{popular.slice(0, 6).map((d) => <li key={d.slug} className="border-t border-white/12"><Link href={`/destinations/${d.slug}`} className="flex min-h-14 items-center gap-4 rounded-[10px] px-3 hover:bg-white/8"><Flag code={d.code!} size={30} /><span className="flex-1 font-display text-lg font-semibold">{d.name}</span><span className="tnum whitespace-nowrap text-lime">from {money(fromPrice(d.slug))}</span></Link></li>)}</ul></div>
        <div className="min-w-0"><h2 className={h2}>What takes you abroad?</h2>
          <div role="group" aria-label="Reason for travel" className="mt-5 flex flex-wrap gap-2">{reasons.map((r) => <button key={r} type="button" aria-pressed={why === r} onClick={() => setWhy(r)} className={cx('min-h-11 rounded-full px-4 font-semibold', why === r ? 'bg-pine text-white' : 'bg-mint text-pine hover:bg-white')}>{r}</button>)}</div>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2">{destinations.filter((d) => d.kind === 'country' && d.tags?.includes(why)).slice(0, 6).map((d) => <PlaceRow key={d.slug} d={d} />)}</ul>
          <ButtonLink href="/destinations?type=country" variant="secondary" className="mt-6">See every country</ButtonLink></div>
      </section>

      <section className={`${wrap} pt-20 sm:pt-24`}><h2 className={h2}>More than one stop?</h2><p className="mt-2 text-lg text-muted">One eSIM can cover the whole trip.</p>
        <ul className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-6">{wide.map((d, i) => <WideCard key={d.slug} d={d} className={i < 2 ? 'lg:col-span-3' : i === 4 ? 'md:col-span-2' : 'lg:col-span-2'} />)}</ul></section>

      <section className="mx-auto max-w-[1320px] px-3 pt-20 sm:px-6 sm:pt-24"><div className="rounded-[32px] bg-mint px-5 py-12 sm:rounded-[56px] sm:px-14 sm:py-16"><div className="mx-auto max-w-[1080px]"><h2 className={h2}>Three steps, then you’re online</h2>
        <ol className="mt-9 grid gap-5 md:grid-cols-3 md:items-end md:max-lg:gap-4 lg:-mt-8">{steps.map(([place, h, t, b], i) => <li key={t} className="overflow-hidden rounded-[24px] bg-white shadow-soft"><Scene place={place} className={h} /><div className="p-6"><h3 className="text-2xl">{i + 1}. {t}</h3><p className="mt-1.5 text-muted">{b}</p></div></li>)}</ol>
        <ButtonLink href="/help/install" className="mt-8">Read the install guide</ButtonLink></div></div></section>

      <section className={`${wrap} grid items-start gap-10 pt-20 sm:pt-24 lg:grid-cols-2 lg:gap-16`}>
        <div><h2 className={h2}>What you can count on</h2><ul className="mt-8 space-y-7">{promises.map(([I, t, b]) => <li key={t} className="flex gap-5"><span className="grid size-14 shrink-0 place-items-center rounded-full bg-white text-forest shadow-soft"><I aria-hidden size={26} /></span><span><strong className="block font-display text-xl leading-tight text-pine">{t}</strong><span className="mt-1 block text-muted">{b}</span></span></li>)}</ul></div>
        <Card as="section"><h2 className="text-3xl">Will your phone take an eSIM?</h2><p className="mt-2 mb-6 text-muted">Check before you pay. Tap your model.</p><DeviceCheck /></Card>
      </section>

      <section className={`${wrap} pt-20 sm:pt-24`}><div className="mb-7 flex flex-wrap items-center justify-between gap-4"><h2 className={h2}>Good questions</h2><ButtonLink href="/help" variant="secondary">Go to the help centre</ButtonLink></div><Faqs items={faqs.slice(0, 6)} />
        <div className="mt-5 flex flex-wrap items-center gap-5 rounded-[24px] bg-mint p-6 sm:p-8"><MessageCircleQuestion size={40} aria-hidden className="text-forest" /><div className="min-w-60 flex-1"><h3 className="text-2xl">Need a person?</h3><p className="text-pine">Tell us what’s happening and we’ll help you fix it.</p></div><ButtonLink href="/contact">Contact us</ButtonLink></div></section>
    </>
  );
}
