'use client';
import Link from 'next/link';
import { Fragment, useState, type ReactNode } from 'react';
import { ArrowDown, MapPinned, MessageCircleQuestion, ReceiptText, ShieldCheck, Wallet } from 'lucide-react';
import type { Device, Plan } from '@/lib/plans';
import { wrap } from './chrome';
import { DeviceCheck } from './device';
import { LengthWord, PlaceWord, Planner, UseWord, useSuggestion, useTrip } from './guide';
import { Button, ButtonLink, Flag, cx } from './kit';
import { NoPlans, PlaceRow, WideCard, popularOf, wideOf } from './places';
import { Scene } from './scene';
import { homeParts, type HomePart } from '@simrayu/kit/text';
import type { Testimonial } from '@simrayu/shop';
import type { Faq, Words } from '@/lib/content';
import { usePlans, useStore } from '@/lib/store';

const reasons = ['Work abroad', 'Study', 'Holidays', 'Close to home', 'Pilgrimage'] as const;
const steps = [['in', 'h-24 md:h-28', 'Choose', 'Tell us your trip, or pick the data and days yourself.'], ['bt', 'h-24 md:h-44', 'Install', 'Scan the code on home Wi‑Fi. Your Nepali SIM stays in the phone.'], ['sg', 'h-24 md:h-60', 'Land', 'Choose the eSIM for mobile data and switch on its roaming.']] as const;
const promises = [[ReceiptText, 'The price you see is the price you pay', 'Tax and fees are included before you reach the payment page.'], [Wallet, 'Pay the way you already do', 'Khalti, eSewa or a bank transfer, in rupees.'], [MapPinned, 'No guessing about coverage', 'If we can’t confirm something, the plan says so.'], [ShieldCheck, 'Your money back if we can’t deliver', 'You choose: a refund, or help finding another plan.']] as const;
const h2 = 'text-3xl leading-tight sm:text-5xl';

export function Faqs({ items }: { items: Faq[] }) {
  return <div className="grid items-start gap-3 md:grid-cols-2 md:gap-4">{items.map((f) => <details key={f.q} className="group rounded-[16px] bg-white px-5 shadow-soft"><summary className="flex min-h-17 list-none items-center justify-between gap-4 py-3 text-lg font-semibold text-pine [&::-webkit-details-marker]:hidden">{f.q}<ArrowDown size={20} aria-hidden className="shrink-0 transition-transform group-open:rotate-180" /></summary><p className="pb-5 text-muted">{f.a}</p></details>)}</div>;
}
interface Start { slug: string; plans: Plan[] }
function Suggested({ slug, plans }: Start) { const s = useSuggestion(slug, plans); return <Planner slug={slug} plans={plans} plan={s.plan} why={s.why} suggested={s.suggested} onPick={s.pick} />; }
/** The planner on the front page. While another place loads, the last one stays, faded, so the page does not jump. */
function TripPlans({ start }: { start: Start | null }) {
  const { trip } = useTrip(), { shown, loading, failed, retry } = usePlans(trip.slug, start);
  if (failed) return <div role="alert" className="rounded-card bg-danger-soft p-6"><p className="font-semibold text-danger">We couldn’t load these plans.</p><Button variant="secondary" className="mt-4" onClick={retry}>Try again</Button></div>;
  if (!shown) return <p role="status" className="min-h-96 text-muted">Loading plans</p>;
  if (!shown.plans.length) return <NoPlans />;
  return <div aria-busy={loading} inert={loading} className={cx('transition-opacity', loading && 'opacity-50')}><Suggested {...shown} /></div>;
}
/** `words` holds the opening text and which sections to show, in order. Both come from the CMS. */
export function Home({ start, devices, words, faqs, reviews }: { start: Start | null; devices: Device[]; words: Words; faqs: Faq[]; reviews: Testimonial[] }) {
  const { money, places } = useStore(), popular = popularOf(places), wide = wideOf(places);
  const [why, setWhy] = useState<(typeof reasons)[number]>('Work abroad');
  const parts: Record<HomePart, ReactNode> = {
      places: places.length > 0 && <section className={`${wrap} grid gap-10 pt-20 lg:grid-cols-[1fr_1.35fr] lg:gap-12`}>
        <div className="on-dark h-fit rounded-[24px] bg-ink p-3 text-white sm:p-4"><h2 className="px-3 pt-2 pb-3 text-2xl">Departures from Kathmandu</h2><ul>{popular.slice(0, 6).map((d) => <li key={d.slug} className="border-t border-white/12"><Link href={`/destinations/${d.slug}`} className="flex min-h-14 items-center gap-4 rounded-[10px] px-3 hover:bg-white/8"><Flag code={d.code!} size={30} /><span className="flex-1 font-display text-lg font-semibold">{d.name}</span><span className="tnum whitespace-nowrap text-lime">{d.from && `from ${money(d.from)}`}</span></Link></li>)}</ul></div>
        <div className="min-w-0"><h2 className={h2}>What takes you abroad?</h2>
          <div role="group" aria-label="Reason for travel" className="mt-5 flex flex-wrap gap-2">{reasons.map((r) => <button key={r} type="button" aria-pressed={why === r} onClick={() => setWhy(r)} className={cx('min-h-11 rounded-full px-4 font-semibold', why === r ? 'bg-pine text-white' : 'bg-mint text-pine hover:bg-white')}>{r}</button>)}</div>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2">{places.filter((d) => d.kind === 'country' && d.tags.includes(why)).slice(0, 6).map((d) => <PlaceRow key={d.slug} d={d} />)}</ul>
          <ButtonLink href="/destinations?type=country" variant="secondary" className="mt-6">See every country</ButtonLink></div>
      </section>,

      stops: places.length > 0 && <section className={`${wrap} pt-20 sm:pt-24`}><h2 className={h2}>More than one stop?</h2><p className="mt-2 text-lg text-muted">One eSIM can cover the whole trip.</p>
        <ul className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-6">{wide.map((d, i) => <WideCard key={d.slug} d={d} className={i < 2 ? 'lg:col-span-3' : i === 4 ? 'md:col-span-2' : 'lg:col-span-2'} />)}</ul></section>,

      steps: <section className="mx-auto max-w-[1320px] px-3 pt-20 sm:px-6 sm:pt-24"><div className="rounded-[32px] bg-panel px-5 py-12 sm:rounded-[56px] sm:px-14 sm:py-16"><div className="mx-auto max-w-[1080px]"><h2 className={h2}>Three steps, then you’re online</h2>
        <ol className="mt-9 grid gap-5 md:grid-cols-3 md:items-end md:max-lg:gap-4 lg:-mt-8">{steps.map(([place, h, t, b], i) => <li key={t} className="overflow-hidden rounded-[24px] bg-white shadow-soft"><Scene place={place} className={h} /><div className="p-6"><h3 className="text-2xl">{i + 1}. {t}</h3><p className="mt-1.5 text-muted">{b}</p></div></li>)}</ol>
        <ButtonLink href="/help/install" className="mt-8">Read the install guide</ButtonLink></div></div></section>,

      promises: <section className={`${wrap} pt-20 sm:pt-24`}><h2 className={h2}>What you can count on</h2>
        <ul className="mt-9 grid gap-x-12 gap-y-8 md:grid-cols-2">{promises.map(([I, t, b]) => <li key={t} className="flex gap-5"><span className="grid size-14 shrink-0 place-items-center rounded-full bg-white text-forest shadow-soft"><I aria-hidden size={26} /></span><span><strong className="block font-display text-xl leading-tight text-pine">{t}</strong><span className="mt-1 block text-muted">{b}</span></span></li>)}</ul></section>,

      phone: devices.length > 0 && <section className={`${wrap} pt-20 sm:pt-24`}><div className="rounded-[28px] bg-white p-5 shadow-soft sm:p-10"><DeviceCheck devices={devices} heading /></div></section>,

      reviews: reviews.length > 0 && <section className={`${wrap} pt-20 sm:pt-24`}><h2 className={h2}>What travellers say</h2><p className="mt-2 text-lg text-muted">From customers whose orders we delivered, in their own words.</p>
        <ul className="mt-8 gap-5 md:columns-2 lg:columns-3">{reviews.map((r) => <li key={r.id} className="mb-5 break-inside-avoid"><figure className="rounded-[24px] bg-white p-6 shadow-soft sm:p-7"><blockquote className="text-lg whitespace-pre-line text-pine [overflow-wrap:anywhere]">“{r.text}”</blockquote><figcaption className="mt-5 [overflow-wrap:anywhere]"><strong className="block font-display text-lg text-pine">{r.name}</strong><span className="text-muted">eSIM for {r.place}</span></figcaption></figure></li>)}</ul></section>,

      questions: <section className={`${wrap} pt-20 sm:pt-24`}><div className="mb-7 flex flex-wrap items-center justify-between gap-4"><h2 className={h2}>Good questions</h2><ButtonLink href="/help" variant="secondary">Go to the help centre</ButtonLink></div><Faqs items={faqs.slice(0, 6)} />
        <div className="mt-5 flex flex-wrap items-center gap-5 rounded-[24px] bg-panel p-6 sm:p-8"><MessageCircleQuestion size={40} aria-hidden className="text-forest" /><div className="min-w-60 flex-1"><h3 className="text-2xl">Need a person?</h3><p className="text-pine">Tell us what’s happening and we’ll help you fix it.</p></div><ButtonLink href="/contact">Contact us</ButtonLink></div></section>,
  };
  return (
    <>
      <section className={`${wrap} pt-9 sm:pt-12`}>
        <div><h1 className="text-[42px] leading-[1.02] sm:text-6xl lg:text-7xl">{words.title}</h1><p className="mt-4 max-w-xl text-lg text-pine">{words.summary}</p></div>
        <div className="mt-8 rounded-[28px] bg-white p-5 shadow-[0_10px_36px_--alpha(var(--color-pine)/12%)] sm:p-9 lg:p-10">
          {places.length ? <><p className="mb-9 font-display text-[31px] leading-[1.28] font-extrabold tracking-[-0.02em] text-pine sm:text-5xl sm:leading-[1.24]">I’m going to <PlaceWord /> for <LengthWord end="," /> mostly for <UseWord end="." /></p>
          <TripPlans start={start} /></> : <NoPlans />}
        </div>
      </section>

      {homeParts(words.body).map((p) => <Fragment key={p}>{parts[p]}</Fragment>)}
    </>
  );
}
