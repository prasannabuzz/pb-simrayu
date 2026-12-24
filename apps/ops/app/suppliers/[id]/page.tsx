'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useParams } from 'next/navigation';
import { Button, Can, Check, ConfirmButton, DataTable, Load, PageHead, Select, ServerTable, api, useAct, useApi, useStaff, useToast, type Column } from '@simrayu/kit/portal';
import type { Destination, Location, Supplier, SupplierPackage } from '@/lib/types';

function MatchAll({ id }: { id: string }) {
  const [add, setAdd] = useState(false), toast = useToast();
  return <ConfirmButton label="Match all countries" title="Match every country by its code?" confirm="Match" onConfirm={async () => { const r = await api<{ matched: number; created: number; left: number }>(`/ops/suppliers/${id}/match-countries`, { createMissing: add }); toast(`${r.matched} matched, ${r.created} added, ${r.left} left for you`); }}><p>Regions, such as Europe, still need you to choose.</p><div className="mt-4 text-ink"><Check label="Also add countries we don’t have yet. They start hidden" checked={add} onChange={(e) => setAdd(e.target.checked)} /></div></ConfirmButton>;
}
function MatchOne({ l, places }: { l: Location; places: Destination[] }) {
  const { act, busy } = useAct();
  return <Select className="min-w-52" label={`Our destination for ${l.name}`} labelClass="sr-only" placeholder="Not matched" disabled={busy} value={l.destination?.id ?? ''} onChange={(destinationId) => act(() => api(`/ops/supplier-locations/${l.id}/destination`, { destinationId: destinationId || null }, 'PUT'), 'Saved')} options={[{ value: '', label: 'Not matched' }, ...places.map((d) => ({ value: d.id, label: d.name }))]} />;
}
function Places({ id }: { id: string }) {
  const { can } = useStaff(), edit = can('catalogue.edit') && can('pricing.view'), locations = useApi<Location[]>(`/ops/suppliers/${id}/locations`), places = useApi<Destination[]>(edit ? '/ops/destinations' : null);
  return <Load from={locations}>{(rows) => { const open = rows.filter((l) => !l.destination).length; return <><div className="mb-4 flex flex-wrap items-end justify-between gap-4"><div><h2 className="text-2xl">Countries and regions</h2><p className="mt-1 text-muted">{open ? `${open} of ${rows.length} aren’t matched to a destination in our shop. Their plans can’t be sold yet.` : `All ${rows.length} are matched to our destinations.`}</p></div>{open > 0 && <Can do="catalogue.edit"><MatchAll id={id} /></Can>}</div>
    <DataTable label="Countries and regions" rows={rows} rowKey={(l) => l.id} pageSize={10} searchLabel="Country or region" search={(l) => l.name} filters={[{ label: 'Matched', options: [{ label: 'Not yet', test: (l) => !l.destination }, { label: 'Yes', test: (l) => !!l.destination }] }]} columns={[{ key: 'n', header: 'Supplier’s name', cell: (l) => <strong className="font-semibold">{l.name}</strong>, value: (l) => l.name }, { key: 'k', header: 'Type', cell: (l) => l.kind[0].toUpperCase() + l.kind.slice(1), value: (l) => l.kind }, { key: 'd', header: 'Our destination', cell: (l) => (edit && places.data ? <MatchOne l={l} places={places.data} /> : l.destination?.name ?? 'Not matched'), value: (l) => l.destination?.name ?? '' }]} /></>; }}</Load>;
}
function NewPlans({ id }: { id: string }) {
  const { can } = useStaff(), { act, busy } = useAct(), [picked, setPicked] = useState<string[]>([]), edit = can('catalogue.edit');
  const cols: Column<SupplierPackage>[] = [
    { key: 'n', header: 'Plan', cell: (p) => (edit && p.location.destination ? <Check label={<strong className="font-semibold">{p.title}</strong>} checked={picked.includes(p.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, p.id] : picked.filter((x) => x !== p.id))} /> : <strong className="font-semibold">{p.title}</strong>) },
    { key: 'l', header: 'Place', cell: (p) => p.location.destination?.name ?? `${p.location.name} (match it first)` }, { key: 'k', header: 'Type', cell: (p) => (p.kind === 'topup' ? 'More data' : 'New eSIM') }, { key: 'o', header: 'Network', cell: (p) => p.operator || 'Not given' },
    ...(can('costs.view') ? [{ key: 'c', header: 'Cost', align: 'right' as const, cell: (p: SupplierPackage) => (p.costs?.[0] ? `${p.costs[0].currency} ${Number(p.costs[0].netCost).toFixed(2)}` : '–') }] : []),
  ];
  const add = () => act(async () => { for (let i = 0; i < picked.length; i += 500) await api('/ops/packages/import', { supplierPackageIds: picked.slice(i, i + 500) }); setPicked([]); }, 'Added. They stay hidden until you show them in the Catalogue');
  return <section className="mt-12"><h2 className="text-2xl">Plans not in our catalogue</h2><p className="mt-1 mb-4 text-muted">Choose the ones to add. They start hidden, so nothing appears in the shop yet.</p><ServerTable<SupplierPackage> path={`/ops/suppliers/${id}/packages`} fixed="notImported=true" label="Plans not in our catalogue" rowKey={(p) => p.id} columns={cols} searchLabel="Plan name" empty="Every plan this supplier offers is already in our catalogue.">{edit && <Button size="sm" className="min-h-11!" disabled={busy || !picked.length} onClick={add}>{picked.length ? `Add ${picked.length} to the catalogue` : 'Add to the catalogue'}</Button>}</ServerTable></section>;
}
export default function SupplierPage() {
  const { id } = useParams<{ id: string }>();
  return <Load from={useApi<Supplier[]>('/ops/suppliers')}>{(list) => { const s = list.find((x) => x.id === id); return <><nav aria-label="Breadcrumb" className="mb-2 text-[15px] text-pine"><Link href="/suppliers" className="underline-offset-4 hover:underline">Suppliers</Link> <span aria-hidden>›</span> <strong>{s?.name ?? 'Unknown'}</strong></nav><PageHead title={s?.name ?? 'No such supplier'}>Match its countries to ours, then add the plans you want to sell.</PageHead>{s && <><Places id={id} /><NewPlans id={id} /></>}</>; }}</Load>;
}
