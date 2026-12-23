'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { destinationBySlug, formatMoney, orderLabel } from '@simrayu/mock-data';
import { Page } from '@/components/chrome';
import { DataLeft } from '@/components/data-left';
import { Badge, Button, ButtonLink, Empty, Input, Segmented, textLink, useToast } from '@/components/kit';
import { PlaceMark } from '@/components/bits';
import { Scene } from '@/components/scene';
import { planOf, useStore } from '@/lib/store';
export default function Account() {
  const { orders, signedIn, setSignedIn, ready } = useStore();
  const [tab, setTab] = useState<'esims' | 'orders' | 'profile'>('esims');
  const toast = useToast(), router = useRouter();
  if (!ready) return <Page narrow><p className="text-muted">Loading your account</p></Page>;
  if (!signedIn) return <Page narrow><Empty page title="Sign in to see your eSIMs" action={<div className="flex flex-wrap gap-2"><ButtonLink href="/sign-in">Sign in</ButtonLink><ButtonLink href="/sign-in?new=1" variant="secondary">Sign up</ButtonLink></div>}>Bought as a guest? <Link href="/track" className={textLink}>Find your order</Link> instead.</Empty></Page>;
  const esims = orders.filter((o) => o.fulfilment === 'fulfilled' && !o.topUpFor);
  return <Page>
    <div className="mb-6 flex items-center justify-between gap-4"><h1 className="text-5xl leading-none sm:text-6xl">My eSIMs</h1><Button variant="quiet" className="px-0!" onClick={() => { setSignedIn(false); router.push('/'); }}>Sign out</Button></div>
    <Segmented label="Account section" value={tab} onChange={setTab} options={[{ value: 'esims', label: 'eSIMs' }, { value: 'orders', label: 'Orders and payments' }, { value: 'profile', label: 'Profile' }]} />
    {tab === 'esims' && <ul className="mt-9 grid gap-5 md:grid-cols-2">{esims.map((o) => { const p = planOf(o), d = destinationBySlug(p.destination)!, total = p.dataGb === null ? null : p.dataGb + o.extraGb, left = total === null ? null : Math.max(0, total - o.usedGb); return <li key={o.id} className="overflow-hidden rounded-[24px] bg-white shadow-soft"><Scene place={d.code ?? d.slug} className="h-32" /><div className="p-6"><h2 className="flex items-center gap-3 text-2xl"><PlaceMark d={d} />{d.name}</h2><p className="mt-3 text-lg font-semibold text-pine">{left === null ? 'Unlimited data' : `${left} GB left`}, {p.days} days</p>{left !== null && <DataLeft left={left} total={total!} />}<div className="mt-4 flex flex-wrap gap-2"><ButtonLink href={`/orders/${o.id}`}>Open</ButtonLink>{p.topUp && <ButtonLink href={`/orders/${o.id}/top-up`} variant="secondary">Add data</ButtonLink>}</div></div></li>; })}</ul>}
    {tab === 'orders' && <ul className="mt-6 grid gap-3">{orders.map((o) => { const s = orderLabel(o); return <li key={o.id}><Link href={`/orders/${o.id}`} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 rounded-[16px] bg-white px-5 py-4 shadow-soft hover:bg-mint"><strong className="text-lg text-pine">{planOf(o).name}{o.topUpFor && ' top-up'}</strong><span className="tnum text-right font-semibold">{formatMoney(o.amount, o.currency)}</span><span className="text-[15px] text-muted">{o.id}, {o.created}, {o.method}</span><span className="text-right"><Badge tone={s.tone}>{s.label}</Badge></span></Link></li>; })}</ul>}
    {tab === 'profile' && <form className="mt-6 max-w-xl space-y-5 rounded-card bg-white p-6 shadow-soft sm:p-8" onSubmit={(e) => { e.preventDefault(); toast('Saved for this visit only'); }}><Input label="Name" defaultValue="Sample Customer" /><Input label="Email" type="email" defaultValue="sample@example.com" hint="Changing this needs a confirmation email." /><Input label="Phone" type="tel" /><Button type="submit">Save</Button></form>}
  </Page>;
}
