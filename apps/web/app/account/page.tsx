'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { PlaceMark } from '@/components/bits';
import { Page } from '@/components/chrome';
import { DataLeft } from '@/components/data-left';
import { Badge, Button, ButtonLink, Check, Empty, Input, Notice, Segmented, textLink, useToast } from '@/components/kit';
import { Scene } from '@/components/scene';
import { api, ApiError, messageOf, stageLabel, type Customer, type Friends, type OrderLine, type Usage } from '@/lib/api';
import { formatMoney, gb, toPlan } from '@/lib/plans';
import { usePlace, useStore } from '@/lib/store';

function EsimCard({ o }: { o: OrderLine }) {
  const p = toPlan(o.package), d = usePlace(p.place.slug) ?? p.place, [u, setU] = useState<Usage | null>(null), [failed, setFailed] = useState(false), id = o.esims[0]?.id;
  useEffect(() => { if (id) api<Usage>(`/orders/${o.number}/esims/${id}/usage`).then(setU, () => setFailed(true)); }, [o.number, id]);
  const left = u?.remainingMb != null ? gb(u.remainingMb) : null, total = u?.totalMb != null ? gb(u.totalMb) : null;
  return <li className="overflow-hidden rounded-[24px] bg-white shadow-soft"><Scene place={d.code ?? d.slug} className="h-32" /><div className="p-6"><h2 className="flex items-center gap-3 text-2xl"><PlaceMark d={d} />{d.name}</h2><p className="mt-3 text-lg font-semibold text-pine">{p.dataGb === null ? 'Unlimited data' : left !== null ? `${left} GB left` : `${p.dataGb} GB plan`}, {p.days} days</p>{left !== null && total ? <DataLeft left={left} total={total} /> : failed && <p className="mt-2 text-muted">We can’t see the data left right now.</p>}<div className="mt-4 flex flex-wrap gap-2"><ButtonLink href={`/orders/${o.number}`}>Open</ButtonLink>{p.topUp && <ButtonLink href={`/orders/${o.number}/top-up`} variant="secondary">Add data</ButtonLink>}</div></div></li>;
}
function Profile({ me }: { me: Customer }) {
  const { update } = useStore(), toast = useToast(), [name, setName] = useState(me.name), [phone, setPhone] = useState(me.phone ?? ''), [offers, setOffers] = useState(me.marketing), [errs, setErrs] = useState<Record<string, string>>({}), [busy, setBusy] = useState(false);
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErrs({});
    try { const r = await api<{ customer: Customer }>('/auth/me', { method: 'PATCH', body: { name, phone: phone.trim() || null, marketing: offers } }); update(r.customer); toast('Saved'); }
    catch (x) { if (x instanceof ApiError && Object.keys(x.fields).length) setErrs(x.fields); else toast(messageOf(x)); }
    setBusy(false);
  };
  return <form noValidate className="mt-6 max-w-xl space-y-5 rounded-card bg-white p-6 shadow-soft sm:p-8" onSubmit={save}><Input label="Name" autoComplete="name" value={name} error={errs.name} onChange={(e) => setName(e.target.value)} /><Input label="Email" type="email" value={me.email} readOnly hint="To change this, contact us." /><Input label="Phone" type="tel" autoComplete="tel" value={phone} error={errs.phone} onChange={(e) => setPhone(e.target.value)} /><Check label="Email me offers and travel tips" checked={offers} onChange={(e) => setOffers(e.target.checked)} /><Button type="submit" disabled={busy}>Save</Button></form>;
}
/** Shown only while friend codes are on, or when there is a discount to use. */
function Invite() {
  const [f, setF] = useState<Friends | null>(null), ready = f?.rewards.filter((r) => r.state === 'ready').length ?? 0;
  useEffect(() => { api<Friends>('/referrals/mine').then(setF, () => {}); }, []);
  if (!f || (!f.on && !ready)) return null;
  return <section className="mt-9 flex flex-wrap items-center justify-between gap-x-8 gap-y-4 rounded-card bg-panel p-6 sm:p-8"><div className="max-w-xl"><h2 className="text-2xl">{ready ? `You have ${ready === 1 ? 'a discount' : `${ready} discounts`} to use` : 'Invite a friend'}</h2><p className="mt-1 text-pine">{ready ? `Use ${ready === 1 ? 'it' : 'them'} on your next eSIM.${f.on ? ' Invite more friends to earn more.' : ''}` : `They get ${f.friendPercent}% off their first eSIM. You get ${f.rewardPercent}% off your next one.`}</p></div><ButtonLink href="/account/invite">{ready ? 'See my discounts' : 'Get my link'}</ButtonLink></section>;
}
export default function Account() {
  const { customer, ready } = useStore(), [tab, setTab] = useState<'esims' | 'orders' | 'profile'>('esims'), [orders, setOrders] = useState<OrderLine[] | null>(null), [err, setErr] = useState(''), email = customer?.email;
  const load = useCallback(() => { setErr(''); api<OrderLine[]>('/orders').then(setOrders, (e) => setErr(messageOf(e))); }, []);
  useEffect(() => { setOrders(null); if (email) load(); }, [email, load]);
  if (!ready) return <Page narrow><p role="status" className="text-muted">Loading your account</p></Page>;
  if (!customer) return <Page narrow><Empty page title="Sign in to see your eSIMs" action={<div className="flex flex-wrap gap-2"><ButtonLink href="/sign-in">Sign in</ButtonLink><ButtonLink href="/sign-in?new=1" variant="secondary">Sign up</ButtonLink></div>}>Bought as a guest? <Link href="/track" className={textLink}>Find your order</Link> instead.</Empty></Page>;
  const esims = orders?.filter((o) => o.stage === 'ready' && o.kind === 'sim'), waiting = err ? <Notice tone="bad" className="mt-9" title={err}><Button size="sm" variant="secondary" className="mt-2" onClick={load}>Try again</Button></Notice> : !orders && <p role="status" className="mt-9 text-muted">Loading your orders</p>;
  const none = (title: string) => <div className="mt-9"><Empty title={title} action={<ButtonLink href="/destinations">Find a plan</ButtonLink>}>Bought before signing up? Orders made with {customer.email} join your account by themselves.</Empty></div>;
  return <Page>
    <h1 className="mb-6 text-5xl leading-none sm:text-6xl">My eSIMs</h1>
    <Segmented label="Account section" value={tab} onChange={setTab} options={[{ value: 'esims', label: 'eSIMs' }, { value: 'orders', label: 'Orders and payments' }, { value: 'profile', label: 'Profile' }]} />
    {tab === 'esims' && (waiting || (esims?.length ? <ul className="mt-9 grid gap-5 md:grid-cols-2">{esims.map((o) => <EsimCard key={o.number} o={o} />)}</ul> : none('No eSIMs yet')))}
    {tab === 'orders' && (waiting || (orders?.length ? <ul className="mt-6 grid gap-3">{orders.map((o) => { const s = stageLabel[o.stage]; return <li key={o.number}><Link href={`/orders/${o.number}`} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 rounded-[16px] bg-white px-5 py-4 shadow-soft hover:bg-mint"><strong className="text-lg text-pine">{o.package.title}</strong><span className="tnum text-right font-semibold">{formatMoney(o.totalMinor, o.currency)}</span><span className="text-[15px] text-muted">{o.number}, {new Date(o.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span><span className="text-right"><Badge tone={s.tone}>{s.label}</Badge></span></Link></li>; })}</ul> : none('No orders yet')))}
    {tab === 'profile' && <><Profile me={customer} /><p className="mt-6 text-[17px] text-muted">Leaving SIMrayu? <Link href="/account/delete" className={textLink}>Delete your account</Link>.</p></>}
    <Invite />
  </Page>;
}
