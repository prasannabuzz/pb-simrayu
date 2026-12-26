'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Badge, Button, ButtonLink, Card, Empty, Input, Segmented, useToast } from '@simrayu/ui';
import { destinationBySlug, formatMoney, orderLabel } from '@simrayu/mock-data';
import { Page, Title } from '@/components/chrome';
import { DestinationIcon } from '@/components/shop';
import { planOf, useStore } from '@/lib/store';
export default function Account() {
  const { orders, signedIn, setSignedIn, ready } = useStore();
  const [tab, setTab] = useState<'esims' | 'orders' | 'profile'>('esims');
  const toast = useToast(); const router = useRouter();
  if (!ready) return <Page><p className="text-muted">Loading your account</p></Page>;
  if (!signedIn) return <Page narrow><Empty page title="Sign in to see your eSIMs" action={<ButtonLink href="/sign-in">Sign in</ButtonLink>}>Bought as a guest? <Link href="/track" className="underline">Find your order</Link> instead.</Empty></Page>;
  const esims = orders.filter((o) => o.fulfilment === 'fulfilled' && !o.topUpFor);
  return <Page><div className="flex flex-wrap items-start justify-between gap-4"><Title>My eSIMs</Title><Button variant="quiet" onClick={() => { setSignedIn(false); router.push('/'); }}>Sign out</Button></div>
    <Segmented label="Account section" value={tab} onChange={setTab} options={[{ value: 'esims', label: 'eSIMs' }, { value: 'orders', label: 'Orders and payments' }, { value: 'profile', label: 'Profile' }]} />
    <div className="mt-6">{tab === 'esims' && <div className="grid gap-4 md:grid-cols-2">{esims.map((o) => { const p = planOf(o); return <Card key={o.id} className="p-6"><h2 className="flex items-center gap-3 text-xl"><DestinationIcon d={destinationBySlug(p.destination)!} size={36} />{p.name}</h2><p className="mt-4 font-display text-2xl font-bold text-pine">{p.dataGb === null ? 'Unlimited' : `${p.dataGb + o.extraGb - o.usedGb} GB left`}</p><div className="mt-4 flex flex-wrap gap-2"><ButtonLink href={`/orders/${o.id}`} size="sm">Open</ButtonLink>{p.topUp && <ButtonLink href={`/orders/${o.id}/top-up`} size="sm" variant="secondary">Add data</ButtonLink>}</div></Card>; })}</div>}
      {tab === 'orders' && <ul className="space-y-3">{orders.map((o) => { const s = orderLabel(o); return <li key={o.id}><Link href={`/orders/${o.id}`} className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-card border border-mint bg-white p-4 hover:border-forest"><span className="flex-1"><strong className="block text-pine">{planOf(o).name}{o.topUpFor && ' top-up'}</strong><span className="text-sm text-muted">{o.id}, {o.created}, {o.method}</span></span><Badge tone={s.tone}>{s.label}</Badge><span className="tnum font-semibold">{formatMoney(o.amount, o.currency)}</span></Link></li>; })}</ul>}
      {tab === 'profile' && <Card className="max-w-lg p-6"><form className="space-y-4" onSubmit={(e) => { e.preventDefault(); toast('Saved for this visit only'); }}><Input label="Name" defaultValue="Sample Customer" /><Input label="Email" type="email" defaultValue="sample@example.com" hint="Changing this needs a confirmation email." /><Input label="Phone" type="tel" /><Button type="submit">Save</Button></form></Card>}</div></Page>;
}
