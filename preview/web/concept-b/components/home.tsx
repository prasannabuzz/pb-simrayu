'use client';
import Link from 'next/link';
import { destinations } from '@simrayu/mock-data';
import { faqs } from '@/lib/content';
import { ButtonLink } from './kit';
import { Answer, LengthWord, PlaceWord, SizeBars, UseWord, useSuggestion, useTrip } from './guide';
import { DestinationIcon, DeviceCheck } from './shop';

const popular = destinations.filter((d) => d.kind === 'country' && d.popular).sort((a, b) => a.popular! - b.popular!);
const wide = destinations.filter((d) => d.kind !== 'country');
const wrap = 'mx-auto max-w-[1200px] px-4 sm:px-8';
const moments = [
  ['At home, on Wi-Fi', 'Scan the code we send you. It takes a few minutes, and your Nepali SIM stays where it is.'],
  ['Before take-off', 'Turn off data roaming on your Nepali SIM. Leave the eSIM alone for now.'],
  ['When you land', 'Choose the eSIM for mobile data and switch on its roaming. You’re connected.'],
];
export function Home() {
  const { trip } = useTrip();
  const s = useSuggestion(trip.slug);
  return (
    <>
      <section className={`${wrap} pt-6 sm:pt-10`}>
        <h1 className="text-lg font-semibold! tracking-normal! text-forest sm:text-xl">Tell us your trip. We’ll find the eSIM.</h1>
        <p className="mt-3 max-w-5xl font-display text-[38px] leading-[1.22] font-extrabold tracking-[-0.02em] text-pine sm:text-6xl lg:text-7xl lg:leading-[1.16]">I’m going to <PlaceWord /> for <LengthWord end="," /> mostly for <UseWord end="." /></p>
        <div className="mt-10 grid gap-8 lg:grid-cols-[1.35fr_1fr] lg:gap-12">
          <SizeBars slug={trip.slug} value={s.plan.id} suggested={s.suggested} onPick={s.pick} />
          <Answer slug={trip.slug} {...s} />
        </div>
      </section>

      <section className={`${wrap} pt-24`}>
        <h2 className="text-3xl sm:text-5xl">From your door to theirs</h2>
        <ol className="mt-10 border-l-4 border-emerald">{moments.map(([t, b]) => <li key={t} className="relative grid gap-x-10 gap-y-1 pb-10 pl-7 last:pb-0 before:absolute before:top-1.5 before:-left-[12px] before:size-5 before:rounded-[6px] before:bg-emerald md:grid-cols-[280px_1fr]"><h3 className="text-2xl">{t}</h3><p className="max-w-xl text-lg text-muted">{b}</p></li>)}</ol>
        <ButtonLink href="/help/install" variant="secondary" className="mt-9">Read the install guide</ButtonLink>
      </section>

      <section className="on-dark mt-24 bg-pine text-white"><div className={`${wrap} grid gap-10 py-16 lg:grid-cols-2 lg:gap-16`}>
        <div><h2 className="text-3xl sm:text-5xl">Can your phone use an eSIM?</h2><p className="mt-4 max-w-md text-lg text-mint">Find out before you pay. Most recent phones can.</p></div>
        <DeviceCheck dark />
      </div></section>

      <section className={`${wrap} pt-24`}>
        <h2 className="text-3xl sm:text-5xl">Rather just look around?</h2>
        <ul className="mt-8 flex flex-wrap gap-x-8 gap-y-3">{[...popular, ...wide].map((d) => <li key={d.slug}><Link href={`/destinations/${d.slug}`} className="inline-flex min-h-11 items-center gap-3 font-display text-2xl font-semibold group text-forest sm:text-3xl"><DestinationIcon d={d} size={32} /><span className="underline decoration-mint decoration-4 underline-offset-8 group-hover:decoration-lime">{d.name}</span></Link></li>)}</ul>
        <ButtonLink href="/destinations" variant="secondary" className="mt-9">See all places</ButtonLink>
      </section>

      <section className={`${wrap} grid gap-10 pt-24 lg:grid-cols-[1fr_1.6fr]`}>
        <div><h2 className="text-3xl sm:text-5xl">Before you ask</h2><p className="mt-4 text-lg text-muted">Something else? <Link href="/contact" className="font-semibold text-forest underline underline-offset-4">Write to us</Link></p></div>
        <Faqs items={faqs.slice(0, 5)} />
      </section>
    </>
  );
}
export function Faqs({ items }: { items: typeof faqs }) {
  return <div className="border-t-2 border-pine">{items.map((f) => <details key={f.q} className="group border-b border-mint"><summary className="flex min-h-16 list-none items-center justify-between gap-4 py-3 font-display text-xl font-semibold text-pine [&::-webkit-details-marker]:hidden">{f.q}<span aria-hidden className="text-3xl leading-none text-emerald group-open:rotate-45">+</span></summary><p className="max-w-2xl pb-6 text-lg text-muted">{f.a}</p></details>)}</div>;
}
