'use client';
import Link from 'next/link';
import { useState } from 'react';
import { ButtonLink, Flag, Segmented, Waves } from '@simrayu/ui';
import { destinations, plans } from '@simrayu/mock-data';
import { faqs } from '@/lib/content';
import { DestinationCard, DestinationSearch, DeviceCheck, From, PlanCard, RegionCard } from './shop';

const countries = destinations.filter((d) => d.kind === 'country');
const top = countries.filter((d) => d.popular).sort((a, b) => a.popular! - b.popular!);
const reasons = ['Work abroad', 'Study', 'Holidays', 'Close to home', 'Pilgrimage'] as const;
const Section = ({ children, className = '' }: { children: React.ReactNode; className?: string }) => <section className={`mx-auto max-w-6xl px-4 pt-20 sm:px-6 ${className}`}>{children}</section>;

export function Home() {
  const [why, setWhy] = useState<(typeof reasons)[number]>('Work abroad');
  return (
    <>
      <section className="on-dark relative bg-pine text-white">
        <div className="relative z-10 mx-auto grid max-w-6xl gap-10 px-4 pt-14 pb-10 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:gap-16 lg:pt-20">
          <div className="min-w-0">
            <h1 className="text-[44px] leading-[1.02] font-extrabold sm:text-6xl lg:text-7xl">Your signal, wherever you land.</h1>
            <p className="mt-5 max-w-md text-lg text-mint">Pick a place, pay in rupees and scan a code. Your Nepali number stays in your phone.</p>
            <div className="mt-8 max-w-lg"><DestinationSearch big /></div>
          </div>
          <div className="min-w-0 rounded-[20px] border border-white/15 bg-ink p-2 sm:p-3">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 px-3 pt-2 pb-3"><h2 className="text-lg">Departures from Kathmandu</h2><span className="text-sm text-mint">1 GB, 7 days</span></div>
            <ul>{top.slice(0, 6).map((d) => <li key={d.slug} className="border-t border-white/10"><Link href={`/destinations/${d.slug}`} className="flex min-h-13 items-center gap-4 rounded-[10px] px-3 hover:bg-white/8"><Flag code={d.code!} size={30} /><span className="flex-1 font-display text-lg font-semibold">{d.name}</span><From slug={d.slug} className="text-lime" /></Link></li>)}</ul>
          </div>
        </div>
        <Waves tone="dark" seed={1} className="h-20 sm:h-28" />
      </section>

      <Section>
        <h2 className="text-3xl sm:text-4xl">What takes you abroad?</h2>
        <div className="mt-5"><Segmented label="Reason for travel" value={why} onChange={setWhy} options={reasons.map((r) => ({ value: r, label: r }))} /></div>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{countries.filter((d) => d.tags?.includes(why)).slice(0, 6).map((d) => <DestinationCard key={d.slug} d={d} />)}</div>
        <ButtonLink href="/destinations" variant="secondary" className="mt-6">See all destinations</ButtonLink>
      </Section>

      <Section>
        <h2 className="text-3xl sm:text-4xl">More than one stop?</h2><p className="mt-2 text-lg text-muted">One eSIM can cover the whole trip.</p>
        <div className="mt-6 grid gap-3 md:grid-cols-2 lg:grid-cols-6">{destinations.filter((d) => d.kind !== 'country').map((d, i) => <div key={d.slug} className={`grid ${i < 2 ? 'lg:col-span-3' : 'lg:col-span-2'}`}><RegionCard d={d} /></div>)}</div>
      </Section>

      <Section>
        <h2 className="text-3xl sm:text-4xl">A good place to start</h2><p className="mt-2 text-lg text-muted">5 GB for 30 days suits most trips of maps, messages and photos.</p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{['thailand', 'united-arab-emirates', 'japan', 'asia'].map((s) => plans.find((p) => p.destination === s && p.featured)!).map((p) => <PlanCard key={p.id} plan={p} showPlace />)}</div>
      </Section>

      <section className="mt-20 bg-mint">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="text-3xl sm:text-4xl">Three steps, then you’re online</h2>
          <ol className="mt-10 grid gap-8 md:grid-cols-3">
            {[['Choose', 'Search your destination and pick the data and days you need.'], ['Install', 'Scan the code on home Wi-Fi. It takes a few minutes.'], ['Land', 'Switch the eSIM on when you arrive. That’s it.']].map(([t, b], i) => (
              <li key={t}><div aria-hidden className="mb-5 hidden h-32 items-end md:flex"><div className="w-full rounded-t-[14px] bg-forest" style={{ height: 36 + i * 46 }} /></div><h3 className="text-2xl">{i + 1}. {t}</h3><p className="mt-1.5 text-pine">{b}</p></li>
            ))}
          </ol>
          <ButtonLink href="/help/install" className="mt-9">Read the install guide</ButtonLink>
        </div>
      </section>

      <Section className="grid gap-10 lg:grid-cols-[1fr_1.6fr]">
        <h2 className="text-3xl sm:text-4xl">What you can count on</h2>
        <dl className="grid gap-x-10 gap-y-8 sm:grid-cols-2">{[['The price you see is the price you pay', 'Tax and fees are included before you reach the payment page.'], ['Pay the way you already do', 'Khalti, eSewa or a bank transfer, in rupees.'], ['No guessing about coverage', 'If we can’t confirm something, the plan says so.'], ['Your order is easy to find', 'No account needed. Look it up with your order number and email.']].map(([t, b]) => <div key={t}><dt className="font-display text-xl font-semibold text-pine">{t}</dt><dd className="mt-1.5 text-muted">{b}</dd></div>)}</dl>
      </Section>

      <Section><div className="rounded-[20px] border border-mint bg-white p-6 sm:p-10"><DeviceCheck /></div></Section>

      <Section>
        <h2 className="text-3xl sm:text-4xl">What travellers say</h2>
        <div className="mt-6 rounded-card border border-dashed border-forest/35 p-8 text-muted">Reviews from real customers will go here after launch. This section stays hidden on the live site until there are some.</div>
      </Section>

      <Section className="grid gap-8 lg:grid-cols-[1fr_1.6fr]">
        <div><h2 className="text-3xl sm:text-4xl">Good questions</h2><p className="mt-2 text-muted">Still stuck? A person can help.</p><ButtonLink href="/contact" variant="secondary" className="mt-5">Contact us</ButtonLink></div>
        <Faqs items={faqs.slice(0, 5)} />
      </Section>
    </>
  );
}
export function Faqs({ items }: { items: typeof faqs }) {
  return <div className="divide-y divide-mint rounded-card border border-mint bg-white">{items.map((f) => <details key={f.q} className="group px-5"><summary className="flex min-h-14 list-none items-center justify-between gap-4 py-3 font-display text-lg font-semibold text-pine [&::-webkit-details-marker]:hidden">{f.q}<span aria-hidden className="text-2xl leading-none text-forest group-open:rotate-45">+</span></summary><p className="pb-5 text-muted">{f.a}</p></details>)}</div>;
}
