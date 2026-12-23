'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { destinationBySlug, formatMoney, orderLabel } from '@simrayu/mock-data';
import { Page } from '@/components/chrome';
import { DataLine } from '@/components/data-line';
import { Badge, Button, ButtonLink, Empty, Input, Segmented, textLink, useToast } from '@/components/kit';
import { MapPage } from '@/components/map';
import { PlaceIcon } from '@/components/trip';
import { planOf, useStore } from '@/lib/store';
export default function Account() {
  const { orders, signedIn, setSignedIn, ready } = useStore();
  const [tab, setTab] = useState<'esims' | 'orders' | 'profile'>('esims');
  const toast = useToast(), router = useRouter();
  if (!ready) return <Page narrow><p className="text-muted">Loading your account</p></Page>;
  if (!signedIn) return <Page narrow><Empty page title="Sign in to see your eSIMs" action={<div className="flex flex-wrap gap-2"><ButtonLink href="/sign-in">Sign in</ButtonLink><ButtonLink href="/sign-in?new=1" variant="secondary">Sign up</ButtonLink></div>}>Bought as a guest? <Link href="/track" className={textLink}>Find your order</Link> instead.</Empty></Page>;
  const esims = orders.filter((o) => o.fulfilment === 'fulfilled' && !o.topUpFor);
  const codes = [...new Set(esims.flatMap((o) => destinationBySlug(planOf(o).destination)!.code ?? []))];
  // One country reads best as a trip. Several are shown as places, each opening its own page.
  return <MapPage small {...(codes.length > 1 ? { places: codes } : { route: codes.map((c) => planOf(esims.find((o) => destinationBySlug(planOf(o).destination)!.code === c)!).destination) })}>
    <div className="mb-6 flex items-center justify-between gap-4"><h1 className="text-4xl sm:text-5xl">My eSIMs</h1><Button variant="quiet" className="px-0!" onClick={() => { setSignedIn(false); router.push('/'); }}>Sign out</Button></div>
    <Segmented label="Account section" value={tab} onChange={setTab} options={[{ value: 'esims', label: 'eSIMs' }, { value: 'orders', label: 'Orders and payments' }, { value: 'profile', label: 'Profile' }]} />
    {tab === 'esims' && <ul>{esims.map((o) => { const p = planOf(o), total = p.dataGb === null ? null : p.dataGb + o.extraGb, left = total === null ? null : Math.max(0, total - o.usedGb); return <li key={o.id} className="border-b-2 border-pine py-7 last:border-0"><h2 className="flex items-center gap-3 text-2xl"><PlaceIcon d={destinationBySlug(p.destination)!} size={36} />{p.name}</h2><p className="mt-3 text-lg font-semibold text-pine">{left === null ? 'Unlimited data' : `${left} GB left`}, {p.days} days</p>{left !== null && <DataLine left={left} total={total!} />}<div className="mt-4 flex flex-wrap gap-2"><ButtonLink href={`/orders/${o.id}`}>Open</ButtonLink>{p.topUp && <ButtonLink href={`/orders/${o.id}/top-up`} variant="secondary">Add data</ButtonLink>}</div></li>; })}</ul>}
    {tab === 'orders' && <ul className="mt-3">{orders.map((o) => { const s = orderLabel(o); return <li key={o.id}><Link href={`/orders/${o.id}`} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 border-b border-pine/20 px-1 py-4 hover:bg-mist"><strong className="text-lg text-pine">{planOf(o).name}{o.topUpFor && ' top-up'}</strong><span className="tnum text-right font-semibold">{formatMoney(o.amount, o.currency)}</span><span className="text-[15px] text-muted">{o.id}, {o.created}, {o.method}</span><span className="text-right"><Badge tone={s.tone}>{s.label}</Badge></span></Link></li>; })}</ul>}
    {tab === 'profile' && <form className="space-y-5 pt-7" onSubmit={(e) => { e.preventDefault(); toast('Saved for this visit only'); }}><Input label="Name" defaultValue="Sample Customer" /><Input label="Email" type="email" defaultValue="sample@example.com" hint="Changing this needs a confirmation email." /><Input label="Phone" type="tel" /><Button type="submit">Save</Button></form>}
  </MapPage>;
}
