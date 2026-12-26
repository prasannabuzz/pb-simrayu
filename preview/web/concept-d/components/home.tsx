'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { destinations } from '@simrayu/mock-data';
import { faqs } from '@/lib/content';
import { Currency } from './chrome';
import { DeviceCheck } from './device';
import { ButtonLink, textLink } from './kit';
import { PlaceSearch, WindowLink } from './place-bits';
import { PlaneWindow } from './window';

const popular = destinations.filter((d) => d.kind === 'country' && d.popular).sort((a, b) => a.popular! - b.popular!);
const several = destinations.filter((d) => d.kind !== 'country');
const wrap = 'mx-auto max-w-[1360px] px-4 sm:px-8';
const steps: [number, string, string][] = [
  [0.12, 'Before you fly', 'Scan the code on home Wi-Fi. Your Nepali SIM stays where it is.'],
  [0.5, 'On the plane', 'Turn off data roaming on your Nepali SIM. Leave the eSIM alone for now.'],
  [1, 'When you land', 'Choose the eSIM for mobile data and switch on its roaming.'],
];
export function Faqs({ items }: { items: typeof faqs }) {
  return <div className="border-t-2 border-pine">{items.map((f) => <details key={f.q} className="group border-b border-pine/20"><summary className="flex min-h-15 list-none items-center justify-between gap-4 py-3 text-lg font-semibold text-pine [&::-webkit-details-marker]:hidden">{f.q}<span aria-hidden className="text-2xl leading-none text-forest group-open:rotate-45">+</span></summary><p className="pb-5 text-muted">{f.a}</p></details>)}</div>;
}
export function Home() {
  const router = useRouter();
  return (
    <>
      <section className="bg-mint pt-10 pb-12 sm:pt-14">
        <div className={`${wrap} grid items-end gap-x-12 gap-y-6 lg:grid-cols-[1.3fr_1fr]`}><h1 className="text-[48px] leading-[0.98] sm:text-7xl xl:text-[88px]">Pick your window seat</h1><div><p className="mb-4 text-lg text-pine">Choose a view, choose your data, and land connected. Pay in rupees.</p><PlaceSearch onPick={(d) => router.push(`/destinations/${d.slug}`)} /></div></div>
        <div className="mx-auto mt-10 max-w-[1920px] sm:mt-12"><ul aria-label="Popular from Nepal" className="row-scroll flex snap-x gap-4 overflow-x-auto px-4 pb-5 sm:gap-7 sm:px-8">{popular.map((d, i) => <li key={d.slug} className="w-[46vw] max-w-[250px] shrink-0 snap-center sm:w-[250px]"><WindowLink d={d} lift={i * 110} eager={i < 6} /></li>)}</ul></div>
        <div className={`${wrap} mt-6 flex flex-wrap items-center justify-between gap-4`}><ButtonLink href="/destinations">See every view</ButtonLink><Currency className="bg-white! lg:hidden" /></div>
      </section>
      <section className={`${wrap} pt-20 sm:pt-24`}><h2 className="text-4xl sm:text-5xl">Install at home, connect there</h2><ol className="mt-10 grid gap-10 md:grid-cols-3">{steps.map(([open, t, b]) => <li key={t} className="grid grid-cols-[88px_1fr] items-center gap-5 lg:grid-cols-[120px_1fr]"><span aria-hidden><PlaneWindow codes={['th']} open={open} small /></span><span><h3 className="text-2xl">{t}</h3><p className="mt-1.5 text-muted">{b}</p></span></li>)}</ol><p className="mt-8"><Link href="/help/install" className={textLink}>Read the install guide</Link></p></section>
      <section className={`${wrap} pt-20 sm:pt-28`}><div className="max-w-2xl"><h2 className="text-4xl sm:text-5xl">Several views, one eSIM</h2><p className="mt-4 text-lg text-muted">These keep working when you cross a border.</p></div><ul className="mt-9 grid grid-cols-2 gap-x-4 gap-y-9 sm:grid-cols-3 sm:gap-x-7 lg:grid-cols-5">{several.map((d) => <li key={d.slug}><WindowLink d={d} /></li>)}</ul></section>
      <section className={`${wrap} pt-20 sm:pt-28`}><div className="grid gap-8 rounded-[28px] bg-mint p-6 sm:p-12 lg:grid-cols-2 lg:gap-16"><div><h2 className="text-4xl sm:text-5xl">Will your phone take an eSIM?</h2><p className="mt-4 text-lg text-pine">Check before you pay. Most recent phones do.</p></div><DeviceCheck /></div></section>
      <section className={`${wrap} grid gap-x-16 gap-y-8 py-20 sm:py-28 lg:grid-cols-[1fr_1.4fr]`}><div><h2 className="text-4xl sm:text-5xl">Questions people ask</h2><p className="mt-4 text-lg text-muted">Need a person? <Link href="/contact" className={textLink}>Contact us</Link></p></div><Faqs items={faqs.slice(0, 5)} /></section>
    </>
  );
}
