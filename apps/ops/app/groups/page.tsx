'use client';
import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { ApiError, Button, Can, Card, ConfirmButton, Empty, Input, Load, Notice, PageHead, Select, api, ask, downloadCsv, messageOf, useAct, useApi, useToast } from '@simrayu/kit/portal';
import type { Group, GroupRules, GroupSize } from '@/lib/types';

interface Place { slug: string; name: string }
type Choice = [value: string, label: string, rules: GroupRules];
const ORDERS: Choice[] = [['', 'Any number', {}], ['0', 'None yet', { maxOrders: 0 }], ['1+', 'One or more', { minOrders: 1 }], ['1', 'Exactly one', { minOrders: 1, maxOrders: 1 }], ['2+', 'Two or more', { minOrders: 2 }], ['5+', 'Five or more', { minOrders: 5 }]];
const LAST: Choice[] = [['', 'Any time', {}], ...[30, 90, 180, 365].map((d): Choice => [`${d}`, `In the last ${d} days`, { boughtWithinDays: d }]), ...[90, 180, 365].map((d): Choice => [`-${d}`, `Not for ${d} days`, { quietForDays: d }])];
const JOINED: Choice[] = [['', 'Any time', {}], ...[7, 30, 90, 365].map((d): Choice => [`${d}`, `In the last ${d} days`, { joinedWithinDays: d }])];
const options = (l: Choice[]) => l.map(([value, label]) => ({ value, label })), rulesOf = (l: Choice[], v: string) => l.find((c) => c[0] === v)?.[2] ?? {};
const same = (a: GroupRules, b: GroupRules, keys: (keyof GroupRules)[]) => keys.every((k) => a[k] === b[k]);
const find = (l: Choice[], r: GroupRules, keys: (keyof GroupRules)[]) => l.find((c) => same(c[2], r, keys));
const people = (n: number) => (n === 1 ? '1 person' : `${n.toLocaleString()} people`);
/** The rules as a sentence, so nobody has to open a group to know what it is. */
function say(r: GroupRules, name: (slug: string) => string) {
  const orders = find(ORDERS, r, ['minOrders', 'maxOrders']), last = find(LAST, r, ['boughtWithinDays', 'quietForDays']);
  const list = [orders?.[0] && `${orders[1]} ${orders[0] === '1' ? 'order' : 'orders'}`.replace('None yet orders', 'No orders yet'), r.places?.length && `Bought for ${r.places.map(name).join(' or ')}`, last?.[0] && `Last order: ${last[1].toLowerCase()}`, r.joinedWithinDays && `Joined in the last ${r.joinedWithinDays} days`].filter(Boolean);
  return list.length ? list.join('. ') : 'Everyone with an account';
}
function Size({ rules }: { rules: GroupRules }) {
  const [n, setN] = useState<GroupSize | null>(null), [err, setErr] = useState(''), key = JSON.stringify(rules);
  useEffect(() => { let on = true; const t = setTimeout(() => ask<GroupSize>('/ops/segments/count', JSON.parse(key)).then((x) => { if (on) { setN(x); setErr(''); } }, (e) => { if (on) setErr(messageOf(e)); }), 300); return () => { on = false; clearTimeout(t); }; }, [key]);
  return <p role="status" className="mt-5 min-h-6">{err ? <span className="font-semibold text-danger">{err}</span> : n ? <><strong className="font-semibold text-pine">{people(n.people)}</strong> now. {n.reachable === n.people && n.people ? 'All of them' : n.reachable} agreed to offers by email.</> : 'Counting'}</p>;
}
function Editor({ group, places, onDone }: { group?: Group; places: Place[]; onDone: () => void }) {
  const r = group?.rules ?? {}, toast = useToast(), [name, setName] = useState(group?.name ?? ''), [picked, setPicked] = useState(r.places ?? []), [err, setErr] = useState<Record<string, string>>({}), [busy, setBusy] = useState(false);
  const [orders, setOrders] = useState(find(ORDERS, r, ['minOrders', 'maxOrders'])?.[0] ?? ''), [last, setLast] = useState(find(LAST, r, ['boughtWithinDays', 'quietForDays'])?.[0] ?? ''), [joined, setJoined] = useState(find(JOINED, r, ['joinedWithinDays'])?.[0] ?? '');
  const rules: GroupRules = { ...rulesOf(ORDERS, orders), ...rulesOf(LAST, last), ...rulesOf(JOINED, joined), ...(picked.length && { places: picked }) }, nobody = orders === '0' && (picked.length > 0 || !!last);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) { setErr({ name: 'Give the group a name' }); return; }
    setBusy(true); setErr({});
    try { await api(group ? `/ops/segments/${group.id}` : '/ops/segments', { name, rules }, group ? 'PUT' : 'POST'); toast('Saved'); onDone(); }
    catch (x) { setErr(x instanceof ApiError && x.code === 'name_taken' ? { name: x.message } : { form: messageOf(x) }); setBusy(false); }
  };
  return <Card className="mb-6 p-5 sm:p-7"><h2 className="text-2xl">{group ? `Change ${group.name}` : 'New group'}</h2><p className="mt-1 text-[15px] text-muted">People are in the group when everything you choose fits. It updates by itself.</p>
    <form noValidate className="mt-4" onSubmit={submit}><div className="grid gap-4 sm:grid-cols-2"><Input label="Name" value={name} error={err.name} onChange={(e) => setName(e.target.value)} /><Select label="Orders" value={orders} options={options(ORDERS)} onChange={setOrders} /><Select label="Last order" value={last} options={options(LAST)} onChange={setLast} /><Select label="Joined" value={joined} options={options(JOINED)} onChange={setJoined} />
      <div><Select label="Bought for" value="" placeholder={picked.length ? 'Add another place' : 'Anywhere'} options={places.filter((p) => !picked.includes(p.slug)).map((p) => ({ value: p.slug, label: p.name }))} onChange={(v) => setPicked([...picked, v])} />{picked.length > 0 && <ul aria-label="Chosen places" className="mt-2.5 flex flex-wrap gap-2">{picked.map((s) => { const n = places.find((p) => p.slug === s)?.name ?? s; return <li key={s}><button type="button" aria-label={`Remove ${n}`} onClick={() => setPicked(picked.filter((x) => x !== s))} className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-mint px-4 font-semibold text-pine hover:bg-lime">{n}<X aria-hidden size={16} /></button></li>; })}</ul>}</div></div>
      {nobody && <Notice tone="warn" className="mt-4">Someone with no orders can’t have bought a plan, so this group stays empty.</Notice>}<Size rules={rules} />{err.form && <p role="alert" className="mt-3 font-semibold text-danger">{err.form}</p>}<div className="mt-5 flex flex-wrap gap-2.5"><Button type="submit" disabled={busy}>Save group</Button><Button type="button" variant="secondary" onClick={onDone}>Cancel</Button></div></form></Card>;
}
function Download({ g }: { g: Group }) {
  const { act, busy } = useAct();
  const save = () => act(async () => { const r = await api<{ people: { name: string; email: string; stop: string }[] }>(`/ops/segments/${g.id}/export`, {}); downloadCsv(g.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), [['Name', 'Email', 'Link to stop offers'], ...r.people.map((p) => [p.name, p.email, p.stop])]); }, 'Downloaded');
  return <ConfirmButton size="sm" label="Download addresses" disabled={busy || !g.reachable} title={`Download ${people(g.reachable)}?`} confirm="Download" onConfirm={save}><p>Only people who agreed to offers are in the file. The download is saved in the audit log.</p><ul className="mt-3 list-disc space-y-1 pl-5"><li>Put each person’s own “stop” link in every offer you send.</li><li>Download again before each mailing. Someone may have stopped since.</li><li>Delete the file afterwards.</li></ul></ConfirmButton>;
}
export default function Groups() {
  const [edit, setEdit] = useState<string | null>(null), toast = useToast(), places = useApi<Place[]>('/destinations'), name = (s: string) => places.data?.find((p) => p.slug === s)?.name ?? s.replaceAll('-', ' ');
  return <><PageHead title="Customer groups" actions={<Button onClick={() => setEdit('new')} disabled={edit === 'new'}>New group</Button>}>Find customers by what they bought. Only people with an account are counted, not guests.</PageHead>
    {edit === 'new' && <Load from={places}>{(p) => <Editor places={p} onDone={() => setEdit(null)} />}</Load>}
    <Load from={useApi<Group[]>('/ops/segments')}>{(list) => list.length ? <ul className="grid gap-4">{list.map((g) => <li key={g.id}>{edit === g.id ? <Load from={places}>{(p) => <Editor group={g} places={p} onDone={() => setEdit(null)} />}</Load> : <Card className="flex flex-wrap items-center gap-x-8 gap-y-4 p-5 sm:p-6"><div className="min-w-0 flex-1 basis-72"><h2 className="text-xl [overflow-wrap:anywhere]">{g.name}</h2><p className="mt-1 text-[15px] text-muted">{say(g.rules, name)}</p><p className="mt-2"><strong className="font-semibold text-pine">{people(g.people)}</strong>, {g.reachable} agreed to offers</p></div>
      <div className="flex flex-wrap gap-2"><Can do="segments.export"><Download g={g} /></Can><Button size="sm" variant="secondary" aria-label={`Edit ${g.name}`} onClick={() => setEdit(g.id)}>Edit</Button><ConfirmButton size="sm" variant="danger" label="Delete" title={`Delete ${g.name}?`} confirm="Delete" onConfirm={async () => { await api(`/ops/segments/${g.id}`, undefined, 'DELETE'); toast('Deleted'); }}>Only the saved rules go. Nothing happens to the customers.</ConfirmButton></div></Card>}</li>)}</ul> : edit !== 'new' && <Empty title="No groups yet" action={<Button onClick={() => setEdit('new')}>New group</Button>}>For example: people who bought for Japan, or who haven’t ordered for 180 days.</Empty>}</Load></>;
}
