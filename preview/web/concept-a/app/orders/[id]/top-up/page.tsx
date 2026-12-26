'use client';
import { useParams } from 'next/navigation';
import { ButtonLink, Card, Empty } from '@simrayu/ui';
import { planTitle, plansFor } from '@simrayu/mock-data';
import { Page, Title } from '@/components/chrome';
import { DataBars } from '@/components/shop';
import { planOf, useStore } from '@/lib/store';
export default function TopUp() {
  const { id } = useParams<{ id: string }>();
  const { order, ready, money } = useStore();
  const o = order(id);
  if (!ready) return <Page narrow><p className="text-muted">Loading your eSIM</p></Page>;
  if (!o || o.fulfilment !== 'fulfilled' || !planOf(o).topUp) return <Page narrow><Empty page title="This eSIM can’t be topped up" action={<ButtonLink href="/destinations">Buy a new eSIM</ButtonLink>} /></Page>;
  const p = planOf(o);
  return <Page><Title sub={`For the ${p.name} eSIM in order ${o.id}. There’s nothing new to install.`}>Add data</Title><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{plansFor(p.destination).filter((x) => x.dataGb !== null && x.voiceMin === null).map((x) => <Card key={x.id} className="p-5"><div className="flex items-start justify-between"><div><h2 className="text-2xl">{planTitle(x)}</h2><p className="text-muted">for {x.days} days</p></div><DataBars gb={x.dataGb} /></div><p className="tnum mt-5 font-display text-2xl font-bold text-pine">{money(x.price)}</p><ButtonLink href={`/checkout/${x.id}?topup=${o.id}`} className="mt-3 w-full" aria-label={`Add ${planTitle(x)} for ${x.days} days`}>Add</ButtonLink></Card>)}</div></Page>;
}
