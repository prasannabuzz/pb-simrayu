'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { destinationBySlug, destinations, planById, plansFor, suggest } from '@simrayu/mock-data';
import { Notice, Rows } from './kit';
import { Answer, LengthWord, SizeBars, UseWord, useTrip, verdict } from './guide';
import { CoverageFlags, DestinationIcon, PlaceRow, activation, yesNo } from './shop';

/** One page does the work of the destination and plan pages: pick a size and its details appear underneath. */
export function PlaceView({ slug, planId }: { slug: string; planId?: string }) {
  const d = destinationBySlug(slug)!;
  const { trip, setTrip } = useTrip();
  const s = suggest(slug, trip.days, trip.use);
  const [picked, setPicked] = useState(planId);
  useEffect(() => { if (trip.slug !== slug) setTrip({ slug }); }, [slug]);
  const [last, setLast] = useState(`${trip.days}/${trip.use}`);
  if (last !== `${trip.days}/${trip.use}`) { setLast(`${trip.days}/${trip.use}`); setPicked(undefined); }
  const p = planById(picked ?? s.plan.id)!;
  const wider = destinations.filter((r) => r.covers && d.code && r.covers.includes(d.code)).slice(0, 3);
  const link = 'font-semibold text-forest underline underline-offset-4';
  return (
    <div className="mx-auto max-w-[1200px] px-4 pt-6 sm:px-8 sm:pt-10">
      <h1 className="flex flex-wrap items-center gap-x-5 gap-y-3 text-5xl leading-none sm:text-7xl"><DestinationIcon d={d} size={72} />{d.name}</h1>
      <p className="mt-6 font-display text-2xl leading-snug font-bold text-pine sm:text-3xl">I’m staying <LengthWord end="," /> mostly for <UseWord end="." /></p>
      <div className="mt-10 grid gap-8 lg:grid-cols-[1.35fr_1fr] lg:gap-12">
        <SizeBars slug={slug} value={p.id} suggested={s.plan.id} onPick={setPicked} />
        <Answer slug={slug} plan={p} why={verdict(p, { ...trip, slug }, s.needGb, s.short)} isPick={p.id === s.plan.id} />
      </div>
      <p className="mt-6"><Link href={`/compare?place=${slug}`} className={link}>See all {plansFor(slug).length} sizes in a table</Link></p>

      <div className="mt-20 grid gap-x-16 gap-y-14 lg:grid-cols-2">
        <section><h2 className="text-3xl">What’s in {p.name}</h2><Rows className="mt-4 border-y-2 border-pine" items={[['Data', p.dataGb === null ? 'Unlimited, with fair use' : `${p.dataGb} GB`], ['Lasts', `${p.days} days`], ['Days start', activation(p)], ['Network', p.network], ['Speed', p.tech === '4G/5G' ? '4G, and 5G where available' : '4G'], ['Calls', p.voiceMin === null ? 'Data only' : `${p.voiceMin} minutes`], ['Texts', p.sms === null ? 'Data only' : `${p.sms} texts`], ['Share with other devices', yesNo(p.hotspot)], ['Top-ups', p.topUp ? 'Yes' : 'No'], ['Supplier', p.supplier]]} />{p.fairUse && <Notice tone="warn" className="mt-4" title="Fair use">{p.fairUse}</Notice>}</section>
        <section><h2 className="text-3xl">Good to know</h2><dl className="mt-4 space-y-6 text-lg">{[
          ['Your phone', <>It needs eSIM and must not be locked to a carrier. <Link href="/devices" className={link}>Check your phone</Link></>],
          ['When to install', p.activation === 'installation' ? 'This plan’s days start as soon as you install it, so wait until just before you travel.' : 'Install it on Wi-Fi before you leave. The days start when you connect abroad.'],
          ['If something goes wrong', <>If we can’t deliver, you get your money back. After delivery, ask within 30 days and before using any data. <Link href="/policies/refunds" className={link}>Refund policy</Link></>],
        ].map(([t, b], i) => <div key={i}><dt className="font-display text-xl font-bold text-pine">{t}</dt><dd className="mt-1 text-muted">{b}</dd></div>)}</dl></section>
      </div>
      <section className="mt-20"><h2 className="text-3xl">Where it works</h2><div className="mt-5"><CoverageFlags d={d} /></div></section>
      {wider.length > 0 && <section className="mt-20 max-w-xl"><h2 className="text-3xl">Going further than {d.name}?</h2><ul className="mt-4 border-t-2 border-pine">{wider.map((r) => <li key={r.slug}><PlaceRow d={r} /></li>)}</ul></section>}
    </div>
  );
}
