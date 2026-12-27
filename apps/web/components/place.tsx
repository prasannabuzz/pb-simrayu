'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { suggest, type Place, type Plan } from '@/lib/plans';
import { useStore } from '@/lib/store';
import { CoverageFlags, PlaceMark, planFacts } from './bits';
import { Crumbs, Page } from './chrome';
import { LengthWord, Planner, UseWord, useTrip, verdict } from './guide';
import { ButtonLink, Card, Empty, Notice, Rows, textLink } from './kit';
import { PlaceRow } from './places';
import { Scene } from './scene';

/** One page for a place and all its plans: pick a bar and its details change underneath. */
export function PlaceView({ place: d, plans, planId }: { place: Place; plans: Plan[]; planId?: string }) {
  if (!plans.length) return <Page narrow><Empty page title={`No ${d.name} plans right now`} action={<ButtonLink href="/destinations">See other places</ButtonLink>}>We can’t sell this one at the moment. Please try again later.</Empty></Page>;
  return <PlacePlans d={d} plans={plans} planId={planId} />;
}
function PlacePlans({ d, plans, planId }: { d: Place; plans: Plan[]; planId?: string }) {
  const slug = d.slug, { places } = useStore(), { trip, setTrip } = useTrip(), s = suggest(plans, trip.days, trip.use);
  const [picked, setPicked] = useState(planId), now = `${trip.days}/${trip.use}`, [last, setLast] = useState(now);
  useEffect(() => { if (trip.slug !== slug) setTrip({ slug }); }, [slug]);
  if (last !== now) { setLast(now); setPicked(undefined); } // a new trip brings back our suggestion
  const p = plans.find((x) => x.id === picked) ?? s.plan, wider = places.filter((r) => r.covers?.some((c) => c.slug === d.slug));
  return (
    <div className="mx-auto max-w-[1200px] px-4 pt-5 sm:px-8 sm:pt-7">
      <Crumbs items={[['Destinations', d.code ? '/destinations?type=country' : '/destinations?type=region'], [d.name]]} />
      <div className="mt-3 rounded-[28px] bg-white shadow-soft">
        <div className="overflow-hidden rounded-t-[28px] bg-panel md:grid md:grid-cols-[1.15fr_1fr]"><Scene place={d.code ?? d.slug} className="h-24 md:order-2 md:h-60" />
          <div className="flex flex-col justify-center p-5 sm:p-9 lg:px-10"><h1 className="flex flex-wrap items-center gap-x-4 gap-y-2 text-4xl leading-none sm:text-6xl"><PlaceMark d={d} size={56} />{d.name}</h1><p className="mt-4 text-lg text-pine">{d.note}</p></div></div>
        <div className="p-5 sm:p-9 lg:p-10">
          <p className="mb-6 font-display text-[26px] sm:mb-9 leading-[1.3] font-extrabold tracking-[-0.015em] text-pine sm:text-4xl">I’m staying <LengthWord end="," /> mostly for <UseWord end="." /></p>
          <Planner slug={slug} plans={plans} plan={p} why={verdict(p, plans, { ...trip, slug }, s.needGb, s.short)} suggested={s.plan.id} onPick={setPicked} />
          <p className="mt-6"><Link href={`/compare?place=${slug}`} className={textLink}>Compare all {plans.length} plans in a table</Link></p>
        </div>
      </div>
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
        <Card as="section"><h2 className="text-2xl sm:text-3xl">What’s in {p.name}</h2><Rows className="mt-3" items={[['Lasts', `${p.days} days`], ...planFacts(p).filter(([k]) => k !== 'Fair use')]} />{p.fairUse && <Notice tone="warn" className="mt-4" title="Fair use">{p.fairUse}</Notice>}</Card>
        <Card as="section"><h2 className="text-2xl sm:text-3xl">Good to know</h2><dl className="mt-4 space-y-5">{[
          ['Your phone', <>It needs eSIM and must not be locked to a carrier. <Link href="/devices" className={textLink}>Check your phone</Link></>],
          ['When to install', p.activation === 'installation' ? 'This plan’s days start as soon as you install it, so wait until just before you travel.' : p.activation === 'first-use' ? 'Install it on Wi-Fi before you leave. The days start when you connect abroad.' : 'Install it on Wi-Fi just before you travel. We haven’t confirmed when this plan’s days start.'],
          ['If something goes wrong', <>If we can’t deliver, you get your money back. After delivery, ask within 30 days and before using any data. <Link href="/policies/refunds" className={textLink}>Refund policy</Link></>],
        ].map(([t, b], i) => <div key={i}><dt className="font-display text-xl font-bold text-pine">{t}</dt><dd className="mt-1 text-muted">{b}</dd></div>)}</dl></Card>
      </div>
      {d.covers && <Card as="section" className="mt-6"><h2 className="mb-4 text-2xl sm:text-3xl">Works in {d.covers.length} countries</h2><CoverageFlags d={d} /></Card>}
      {wider.length > 0 && <section className="mt-16"><h2 className="text-3xl">Going further than {d.name}?</h2><p className="mt-1 text-lg text-muted">These eSIMs work here and in other countries.</p><ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{wider.map((r) => <PlaceRow key={r.slug} d={r} />)}</ul></section>}
    </div>
  );
}
