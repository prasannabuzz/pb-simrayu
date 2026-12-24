'use client';
import { useState } from 'react';
import { Badge, Button, Can, Check, ConfirmButton, DataTable, Input, Load, PageHead, Segmented, ServerTable, Textarea, api, money, useAct, useApi, useStaff, useToast, type Column } from '@simrayu/kit/portal';
import { minor } from '@/components/money';
import { PlaceMark } from '@/components/place-mark';
import type { Destination, Plan, Price } from '@/lib/types';

const priceOf = (p: Plan, c: 'NPR' | 'USD') => p.prices.find((x) => x.currency === c);
const amount = (n: number | null | undefined) => (n ? String(n / 100) : '');
function EditPlan({ p }: { p: Plan }) {
  const { can } = useStaff(), toast = useToast(), own = (c: 'NPR' | 'USD') => amount(priceOf(p, c)?.manualOverrideMinor);
  const [v, setV] = useState({ title: p.title, fairUse: p.fairUse ?? '', featured: p.featured, NPR: own('NPR'), USD: own('USD') });
  const bad = (['NPR', 'USD'] as const).find((c) => v[c].trim() && !minor(v[c]));
  const save = async () => {
    if (can('catalogue.edit') && (v.title !== p.title || v.fairUse !== (p.fairUse ?? '') || v.featured !== p.featured)) await api(`/ops/packages/${p.id}`, { title: v.title, featured: v.featured, fairUse: v.fairUse.trim() || null }, 'PATCH');
    if (can('pricing.edit')) for (const currency of ['NPR', 'USD'] as const) if (v[currency].trim() !== own(currency)) await api(`/ops/packages/${p.id}/manual-price`, { currency, amountMinor: minor(v[currency]) }, 'PUT');
    toast('Saved');
  };
  return <ConfirmButton size="sm" variant="secondary" label="Edit" title={p.title} confirm="Save" ready={!!v.title.trim() && !bad} onConfirm={save}><p>{p.validityDays} days{p.network && ` on ${p.network}`}. These come from the supplier and can’t be changed.</p>
    <Can do="catalogue.edit"><div className="mt-5 space-y-4 text-ink"><Input label="Name in the shop" value={v.title} maxLength={150} onChange={(e) => setV({ ...v, title: e.target.value })} /><Textarea label="Fair use note (optional)" rows={2} maxLength={500} value={v.fairUse} onChange={(e) => setV({ ...v, fairUse: e.target.value })} /><Check label="Suggest this plan first" checked={v.featured} onChange={(e) => setV({ ...v, featured: e.target.checked })} /></div></Can>
    <Can do="pricing.edit"><fieldset className="mt-5 text-ink"><legend className="font-semibold text-pine">Your own price</legend><p className="text-[15px] text-muted">Leave empty to use the calculated price. It can’t go below the lowest price allowed.</p><div className="mt-3 grid grid-cols-2 gap-4">{(['NPR', 'USD'] as const).map((c) => <Input key={c} label={c} inputMode="decimal" placeholder={amount(priceOf(p, c)?.amountMinor)} value={v[c]} error={bad === c ? 'Enter an amount' : undefined} onChange={(e) => setV({ ...v, [c]: e.target.value })} />)}</div></fieldset></Can></ConfirmButton>;
}
function Plans() {
  const { can } = useStaff(), { act, busy } = useAct();
  const price = (c: 'NPR' | 'USD'): Column<Plan> => ({ key: c, header: `${c} price`, align: 'right', cell: (p) => { const x: Price | undefined = priceOf(p, c); return x ? <>{money(x.amountMinor, c)}{x.manualOverrideMinor !== null && <span className="block text-sm text-muted">Your price</span>}</> : 'None yet'; }, value: (p) => (priceOf(p, c)?.amountMinor ?? 0) / 100 });
  const cols: Column<Plan>[] = [
    { key: 'name', header: 'Plan', wide: true, cell: (p) => <span className="inline-flex items-center gap-3 font-semibold"><PlaceMark d={p.destination} />{p.title}</span>, value: (p) => p.title }, { key: 'days', header: 'Days', cell: (p) => p.validityDays, value: (p) => p.validityDays, align: 'right' },
    { key: 'net', header: 'Network', cell: (p) => p.network ?? 'Not given', value: (p) => p.network },
    ...(can('costs.view') ? [{ key: 'cost', header: 'Cost', cell: (p: Plan) => (p.cost ? `${p.cost.currency} ${Number(p.cost.net).toFixed(2)}` : '–'), value: (p: Plan) => p.cost?.net ?? '', align: 'right' as const }] : []), price('NPR'), price('USD'),
    ...(can('costs.view') ? [{ key: 'margin', header: 'Margin', cell: (p: Plan) => (priceOf(p, 'NPR')?.marginPercent !== undefined ? `${priceOf(p, 'NPR')!.marginPercent}%` : '–'), value: (p: Plan) => priceOf(p, 'NPR')?.marginPercent ?? '', align: 'right' as const }] : []),
    { key: 'on', header: 'In shop', value: (p) => (p.visible ? 'Yes' : 'No'), cell: (p) => <span className="flex flex-wrap items-center gap-2">{p.supplier && p.supplier.availability !== 'active' ? <Badge tone="warn">Gone at supplier</Badge> : p.supplier?.soldOutAt ? <Badge tone="warn">Sold out</Badge> : null}{can('catalogue.edit') ? <Button size="sm" variant={p.visible ? 'quiet' : 'secondary'} disabled={busy} aria-label={`${p.visible ? 'Hide' : 'Show'} ${p.title}, ${p.validityDays} days`} onClick={() => act(() => api(`/ops/packages/${p.id}`, { visible: !p.visible }, 'PATCH'), p.visible ? 'Hidden from the shop' : 'Now in the shop')}>{p.visible ? 'Hide' : 'Hidden. Show'}</Button> : p.visible ? 'Yes' : 'No'}{(can('catalogue.edit') || can('pricing.edit')) && <EditPlan key={JSON.stringify([p.title, p.fairUse, p.featured, p.prices.map((x) => x.manualOverrideMinor)])} p={p} />}</span> },
  ];
  return <ServerTable<Plan> path="/ops/packages" label="Plans" rowKey={(p) => p.id} pageSize={15} exportName="catalogue" searchLabel="Plan name" columns={cols} filters={[{ label: 'Place', param: 'place', options: [{ value: 'country', label: 'Country' }, { value: 'region', label: 'Region' }, { value: 'global', label: 'Global' }] }, { label: 'Type', param: 'kind', options: [{ value: 'sim', label: 'New eSIM' }, { value: 'topup', label: 'More data' }] }, { label: 'In shop', param: 'visible', options: [{ value: 'true', label: 'Yes' }, { value: 'false', label: 'Hidden' }] }]} />;
}
function EditPlace({ d }: { d: Destination }) {
  const toast = useToast(), [name, setName] = useState(d.name), [popular, setPopular] = useState(d.popular ? String(d.popular) : ''), ok = !popular.trim() || /^[1-9]\d{0,3}$/.test(popular.trim());
  return <ConfirmButton size="sm" variant="secondary" label="Edit" title={d.name} confirm="Save" ready={ok && !!name.trim()} onConfirm={async () => { await api(`/ops/destinations/${d.id}`, { name, popular: popular.trim() ? Number(popular) : null }, 'PATCH'); toast('Saved'); }}><p>The description and search text are edited in the CMS.</p><Input className="mt-5" label="Name" value={name} maxLength={100} onChange={(e) => setName(e.target.value)} /><Input className="mt-4" label="Place among popular destinations (optional)" hint="1 comes first. Leave empty if it isn’t a popular one." inputMode="numeric" value={popular} error={ok ? undefined : 'Enter a whole number'} onChange={(e) => setPopular(e.target.value)} /></ConfirmButton>;
}
function Places() {
  const { can } = useStaff(), { act, busy } = useAct();
  return <Load from={useApi<Destination[]>('/ops/destinations')}>{(rows) => <DataTable label="Destinations" rows={rows} rowKey={(d) => d.id} pageSize={15} searchLabel="Destination" search={(d) => d.name} filters={[{ label: 'In shop', options: [{ label: 'Yes', test: (d) => d.visible }, { label: 'Hidden', test: (d) => !d.visible }] }]} columns={[{ key: 'n', header: 'Destination', cell: (d) => <strong className="font-semibold">{d.name}</strong>, value: (d) => d.name }, { key: 'k', header: 'Type', cell: (d) => d.kind[0].toUpperCase() + d.kind.slice(1), value: (d) => d.kind }, { key: 'p', header: 'Plans', cell: (d) => d._count.packages, value: (d) => d._count.packages, align: 'right' }, { key: 'o', header: 'Popular', cell: (d) => d.popular ?? '–', value: (d) => d.popular ?? 9999, align: 'right' },
    { key: 'on', header: 'In shop', cell: (d) => can('catalogue.edit') ? <span className="flex flex-wrap gap-2"><Button size="sm" variant={d.visible ? 'quiet' : 'secondary'} disabled={busy} aria-label={`${d.visible ? 'Hide' : 'Show'} ${d.name}`} onClick={() => act(() => api(`/ops/destinations/${d.id}`, { visible: !d.visible }, 'PATCH'), d.visible ? 'Hidden from the shop' : 'Now in the shop')}>{d.visible ? 'Hide' : 'Hidden. Show'}</Button><EditPlace key={`${d.name}${d.popular}`} d={d} /></span> : d.visible ? 'Yes' : 'No' }]} />}</Load>;
}
export default function Catalogue() {
  const [tab, setTab] = useState<'plans' | 'places'>('plans');
  return <><PageHead title="Catalogue" actions={<Segmented label="Show" value={tab} onChange={setTab} options={[{ value: 'plans', label: 'Plans' }, { value: 'places', label: 'Destinations' }]} />}>Data, days and networks come from the supplier and can’t be edited. You control what the shop shows.</PageHead>{tab === 'plans' ? <Plans /> : <Places />}</>;
}
