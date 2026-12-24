'use client';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ButtonLink, Card, Empty } from '@/components/kit';
import { Page, Title } from '@/components/chrome';
import { api, messageOf } from '@/lib/api';
import { useOrder } from '@/lib/order';
import { planTitle, toPlan, type ApiPlan, type Plan } from '@/lib/plans';
import { tokenFor, useStore } from '@/lib/store';
export default function TopUp() {
  const { id } = useParams<{ id: string }>(), { money } = useStore(), { order: o, missing, error } = useOrder(id);
  const [plans, setPlans] = useState<Plan[] | null>(null), [err, setErr] = useState(''), esim = o?.stage === 'ready' && o.kind === 'sim' ? o.esims?.[0]?.id : undefined;
  useEffect(() => { if (esim) api<ApiPlan[]>(`/orders/${id}/esims/${esim}/top-ups`, { token: tokenFor(id) }).then((l) => setPlans(l.map(toPlan).sort((a, b) => a.price.USD - b.price.USD)), (e) => setErr(messageOf(e))); }, [id, esim]);
  if (o?.stage === 'ready' && o.access === 'link') return <Page narrow><Empty page title="Open your eSIM first" action={<ButtonLink href={`/orders/${id}`}>Open order</ButtonLink>}>We need to check it’s you before you add data.</Empty></Page>;
  if (missing || (o && !esim) || plans?.length === 0) return <Page narrow><Empty page title="This eSIM can’t be topped up" action={<ButtonLink href="/destinations">Buy a new eSIM</ButtonLink>} /></Page>;
  if (!o || !plans) return <Page narrow><p role="status" className="text-muted">{err || error || 'Loading your eSIM'}</p></Page>;
  return <Page><Title sub={`For the ${o.package.title} eSIM in order ${o.number}. There’s nothing new to install.`}>Add data</Title><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{plans.map((x) => <Card key={x.id} className="p-5"><h2 className="text-2xl">{planTitle(x)}</h2><p className="text-muted">for {x.days} days</p><p className="tnum mt-5 font-display text-2xl font-bold text-pine">{money(x.price)}</p><ButtonLink href={`/checkout/${x.id}?topup=${o.number}`} className="mt-3 w-full" aria-label={`Add ${planTitle(x)} for ${x.days} days`}>Add</ButtonLink></Card>)}</div></Page>;
}
