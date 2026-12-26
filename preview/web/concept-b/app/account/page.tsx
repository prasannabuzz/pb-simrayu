'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { destinationBySlug, formatMoney, orderLabel } from '@simrayu/mock-data';
import { Page, Title } from '@/components/chrome';
import { Badge, Button, ButtonLink, Empty, Input, Segmented, useToast } from '@/components/kit';
import { DataLeft, DestinationIcon } from '@/components/shop';
import { planOf, useStore } from '@/lib/store';
export default function Account() {
  const { orders, signedIn, setSignedIn, ready } = useStore();
  const [tab, setTab] = useState<'esims' | 'orders' | 'profile'>('esims');
  const toast = useToast(), router = useRouter();
  if (!ready) return <Page><p className="text-muted">Loading your account</p></Page>;
  if (!signedIn) return <Page narrow><Empty page title="Sign in to see your eSIMs" action={<div className="flex flex-wrap gap-2"><ButtonLink href="/sign-in">Sign in</ButtonLink><ButtonLink href="/sign-in?new=1" variant="secondary">Sign up</ButtonLink></div>}>Bought as a guest? <Link href="/track" className="underline">Find your order</Link> instead.</Empty></Page>;
  const esims = orders.filter((o) => o.fulfilment === 'fulfilled' && !o.topUpFor);
  return <Page><div className="flex flex-wrap items-start justify-between gap-x-4"><Title>My eSIMs</Title><Button variant="quiet" className="px-0!" onClick={() => { setSignedIn(false); router.push('/'); }}>Sign out</Button></div>
    <Segmented label="Account section" value={tab} onChange={setTab} options={[{ value: 'esims', label: 'eSIMs' }, { value: 'orders', label: 'Orders and payments' }, { value: 'profile', label: 'Profile' }]} />
    <div>{tab === 'esims' && <ul>{esims.map((o) => { const p = planOf(o), total = p.dataGb === null ? null : p.dataGb + o.extraGb; return <li key={o.id} className="grid items-center gap-x-10 gap-y-5 border-b border-mint py-8 md:grid-cols-[1.2fr_1fr_auto]"><div><h2 className="flex items-center gap-4 text-3xl"><DestinationIcon d={destinationBySlug(p.destination)!} size={44} />{p.name}</h2><p className="mt-2 text-lg text-muted">{total === null ? 'Unlimited data' : `${total - o.usedGb} GB left`}, {p.days} days</p></div>{total === null ? <span /> : <DataLeft left={total - o.usedGb} total={total} />}<div className="flex flex-wrap gap-2"><ButtonLink href={`/orders/${o.id}`}>Open</ButtonLink>{p.topUp && <ButtonLink href={`/orders/${o.id}/top-up`} variant="secondary">Add data</ButtonLink>}</div></li>; })}</ul>}
      {tab === 'orders' && <ul>{orders.map((o) => { const s = orderLabel(o); return <li key={o.id}><Link href={`/orders/${o.id}`} className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-mint px-1 py-5 hover:bg-mist"><span className="flex-1"><strong className="block text-lg text-pine">{planOf(o).name}{o.topUpFor && ' top-up'}</strong><span className="text-muted">{o.id}, {o.created}, {o.method}</span></span><Badge tone={s.tone}>{s.label}</Badge><span className="tnum font-semibold">{formatMoney(o.amount, o.currency)}</span></Link></li>; })}</ul>}
      {tab === 'profile' && <form className="max-w-lg space-y-5 pt-8" onSubmit={(e) => { e.preventDefault(); toast('Saved for this visit only'); }}><Input label="Name" defaultValue="Sample Customer" /><Input label="Email" type="email" defaultValue="sample@example.com" hint="Changing this needs a confirmation email." /><Input label="Phone" type="tel" /><Button type="submit">Save</Button></form>}</div></Page>;
}
