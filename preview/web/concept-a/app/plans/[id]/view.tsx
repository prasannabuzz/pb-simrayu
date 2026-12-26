'use client';
import Link from 'next/link';
import { ButtonLink, Card, Notice, Rows } from '@simrayu/ui';
import { destinationBySlug, planById, planTitle } from '@simrayu/mock-data';
import { Page } from '@/components/chrome';
import { CoverageFlags, DataBars, DestinationIcon, activation, yesNo } from '@/components/shop';
import { useStore } from '@/lib/store';

export function PlanView({ id }: { id: string }) {
  const p = planById(id)!;
  const d = destinationBySlug(p.destination)!;
  const { money, currency } = useStore();
  return (
    <Page>
      <nav aria-label="Breadcrumb" className="text-sm text-muted"><Link href="/destinations" className="hover:underline">Destinations</Link> / <Link href={`/destinations/${d.slug}`} className="hover:underline">{d.name}</Link></nav>
      <div className="mt-5 grid gap-8 lg:grid-cols-[1.5fr_1fr]">
        <div>
          <div className="flex items-center gap-4"><DestinationIcon d={d} size={52} /><h1 className="text-4xl leading-tight font-extrabold sm:text-5xl">{p.name}</h1></div>
          <Card className="mt-7 px-5 py-2"><Rows items={[['Data', p.dataGb === null ? 'Unlimited, with fair use' : `${p.dataGb} GB`], ['Lasts', `${p.days} days`], ['Days start', activation(p)], ['Network', p.network], ['Speed', p.tech === '4G/5G' ? '4G, and 5G where available' : '4G'], ['Calls', p.voiceMin === null ? 'Data only' : `${p.voiceMin} minutes`], ['Texts', p.sms === null ? 'Data only' : `${p.sms} texts`], ['Share with other devices', yesNo(p.hotspot)], ['Top-ups', p.topUp ? 'Yes' : 'No'], ['Supplier', p.supplier]]} /></Card>
          {p.fairUse && <Notice tone="warn" className="mt-4" title="Fair use">{p.fairUse}</Notice>}
          <section className="mt-10"><h2 className="text-2xl">Where it works</h2><div className="mt-3"><CoverageFlags d={d} /></div></section>
          <section className="mt-10"><h2 className="text-2xl">Before you buy</h2><ul className="mt-3 list-disc space-y-2 pl-5 text-[17px]"><li>Your phone needs eSIM and must not be locked to a carrier. <Link href="/devices" className="font-semibold text-forest underline underline-offset-4">Check your phone</Link></li><li>Install on Wi-Fi. {p.activation === 'installation' ? 'This plan’s days start as soon as you install it, so wait until just before you travel.' : 'You can install this plan before you leave.'}</li><li>Your phone may show a different network name abroad. That is normal.</li><li>Most eSIMs install once. Keep yours until the trip is over.</li></ul></section>
          <section className="mt-10"><h2 className="text-2xl">Refunds</h2><p className="mt-3 text-[17px]">If we can’t deliver, you get your money back. After delivery, ask within 30 days and before using any data. <Link href="/policies/refunds" className="font-semibold text-forest underline underline-offset-4">Read the refund policy</Link></p></section>
        </div>
        <aside><Card className="p-6 lg:sticky lg:top-24">
          <div className="flex items-end justify-between"><p><span className="font-display text-2xl font-bold text-pine">{planTitle(p)}</span><span className="text-muted">, {p.days} days</span></p><DataBars gb={p.dataGb} /></div>
          <p className="tnum mt-5 font-display text-4xl font-extrabold text-pine">{money(p.price)}</p><p className="mt-1 text-sm text-muted">Final price{currency === 'USD' ? '. Khalti and eSewa charge in NPR.' : ', nothing added later.'}</p>
          <ButtonLink href={`/checkout/${p.id}`} size="lg" className="mt-5 w-full">Buy this eSIM</ButtonLink>
          <ButtonLink href={`/destinations/${d.slug}`} variant="quiet" className="mt-2 w-full">See other plans</ButtonLink>
        </Card></aside>
      </div>
    </Page>
  );
}
