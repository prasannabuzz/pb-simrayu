import Link from 'next/link';
import { faqs } from '@/lib/content';
import { Buy } from './buy';
import { DeviceCheck } from './device';
import { textLink } from './kit';
const steps = [['Before you fly', 'Open the chat on home Wi-Fi and scan the code. Your Nepali SIM stays where it is.'], ['On the plane', 'Turn off data roaming on your Nepali SIM.'], ['When you land', 'Choose the eSIM for mobile data and switch on its roaming.']];
export function Faqs({ items }: { items: typeof faqs }) {
  return <div className="space-y-2">{items.map((f) => <details key={f.q} className="rounded-card bg-mist px-5"><summary className="min-h-14 content-center text-lg font-semibold text-pine">{f.q}</summary><p className="pb-5 text-muted">{f.a}</p></details>)}</div>;
}
export function Home() {
  const wrap = 'mx-auto max-w-[1160px] px-4 sm:px-8';
  return (
    <>
      <Buy />
      <div className="bg-white"><section className={`${wrap} grid gap-10 pt-20 sm:pt-28 lg:grid-cols-[1fr_1.5fr]`}><h2 className="text-4xl sm:text-5xl">After you buy</h2><ol className="space-y-7">{steps.map(([t, b]) => <li key={t} className="border-l-4 border-lime pl-5"><h3 className="text-2xl">{t}</h3><p className="mt-1 text-lg text-muted">{b}</p></li>)}<li className="pl-6"><Link href="/help/install" className={textLink}>Read the install guide</Link></li></ol></section>
        <section className={`${wrap} pt-20 sm:pt-28`}><div className="grid gap-8 rounded-[24px] bg-mint p-6 sm:p-12 lg:grid-cols-2 lg:gap-16"><div><h2 className="text-4xl sm:text-5xl">Will your phone take an eSIM?</h2><p className="mt-4 text-lg text-pine">Check before you pay. Most recent phones do.</p></div><DeviceCheck /></div></section>
        <section className={`${wrap} grid gap-x-16 gap-y-8 py-20 sm:py-28 lg:grid-cols-[1fr_1.5fr]`}><div><h2 className="text-4xl sm:text-5xl">Questions people ask</h2><p className="mt-4 text-lg text-muted">Need a person? <Link href="/contact" className={textLink}>Contact us</Link></p></div><Faqs items={faqs.slice(0, 5)} /></section></div>
    </>
  );
}
