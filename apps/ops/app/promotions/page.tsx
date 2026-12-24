'use client';
import { useState } from 'react';
import { ApiError, Badge, Button, Card, ConfirmButton, DataTable, Input, Load, PageHead, api, day, isoDay, messageOf, useApi, useToast } from '@simrayu/kit/portal';
import type { Coupon } from '@/lib/types';

// The last day counts in full, in Nepal time.
const start = (d: string) => `${d}T00:00:00+05:45`, end = (d: string) => `${d}T23:59:59+05:45`;
const inNepal = (d: string) => new Date(Date.parse(d) + 345 * 60_000).toISOString().slice(0, 10);
const state = (c: Coupon) => { const now = Date.now(); return !c.active ? 'Off' : Date.parse(c.endsAt) < now ? 'Ended' : Date.parse(c.startsAt) > now ? 'Starts later' : c.maxUses !== null && c._count.redemptions >= c.maxUses ? 'Used up' : 'On'; };
const blank = { code: '', percent: '10', maxUses: '100', perEmail: '1', from: '', to: '', places: '' };
function NewCode({ onDone }: { onDone: () => void }) {
  const [f, setF] = useState({ ...blank, from: isoDay(), to: isoDay(30) }), [err, setErr] = useState<Record<string, string>>({}), [busy, setBusy] = useState(false), toast = useToast();
  const field = (k: keyof typeof f, label: string, more: object = {}) => <Input label={label} value={f[k]} error={err[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} {...more} />;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Record<string, string> = {}, whole = (s: string) => /^[1-9]\d{0,6}$/.test(s.trim());
    if (!/^[A-Za-z0-9]{3,20}$/.test(f.code.trim())) bad.code = 'Use 3 to 20 letters and numbers';
    if (!(Number(f.percent) >= 1 && Number(f.percent) <= 90)) bad.percent = 'Enter 1 to 90';
    if (f.maxUses.trim() && !whole(f.maxUses)) bad.maxUses = 'Enter a whole number';
    if (!whole(f.perEmail) || Number(f.perEmail) > 100) bad.perEmail = 'Enter 1 to 100';
    if (!f.from) bad.from = 'Choose a day'; if (!f.to || f.to < f.from) bad.to = 'Choose a day after the start';
    setErr(bad); if (Object.keys(bad).length) return;
    setBusy(true);
    try {
      await api('/ops/coupons', { code: f.code, percent: Number(f.percent), startsAt: start(f.from), endsAt: end(f.to), maxUses: f.maxUses.trim() ? Number(f.maxUses) : null, perEmail: Number(f.perEmail), destinations: f.places.split(',').map((s) => s.trim().toLowerCase().replaceAll(' ', '-')).filter(Boolean) });
      toast(`${f.code.trim().toUpperCase()} is ready`); onDone();
    } catch (x) { setErr(x instanceof ApiError && x.code === 'code_taken' ? { code: x.message } : { form: messageOf(x) }); setBusy(false); }
  };
  return <Card className="mb-6 p-5 sm:p-7"><h2 className="text-2xl">New discount code</h2><form noValidate className="mt-4" onSubmit={submit}><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{field('code', 'Code', { autoCapitalize: 'characters' })}{field('percent', 'Discount (%)', { inputMode: 'decimal' })}{field('perEmail', 'Uses for each customer', { inputMode: 'numeric' })}{field('maxUses', 'Uses in total', { inputMode: 'numeric', hint: 'Leave empty for no limit.' })}{field('from', 'First day', { type: 'date' })}{field('to', 'Last day', { type: 'date', min: f.from })}</div><div className="mt-4">{field('places', 'Only for these destinations (optional)', { hint: 'Names with commas between them, such as Japan, Qatar. Leave empty for all.' })}</div>{err.form && <p role="alert" className="mt-4 font-semibold text-danger">{err.form}</p>}<Button type="submit" className="mt-5" disabled={busy}>Create code</Button></form></Card>;
}
function Change({ c }: { c: Coupon }) {
  const toast = useToast(), [to, setTo] = useState(inNepal(c.endsAt)), [max, setMax] = useState(c.maxUses === null ? '' : String(c.maxUses)), ok = !!to && (!max.trim() || /^[1-9]\d{0,6}$/.test(max.trim()));
  return <span className="flex flex-wrap gap-2"><ConfirmButton size="sm" variant="secondary" label="Edit" title={`Change ${c.code}`} confirm="Save" ready={ok} onConfirm={async () => { await api(`/ops/coupons/${c.id}`, { endsAt: end(to), maxUses: max.trim() ? Number(max) : null }, 'PATCH'); toast('Saved'); }}><div className="mt-3 grid grid-cols-2 gap-4"><Input label="Last day" type="date" value={to} onChange={(e) => setTo(e.target.value)} /><Input label="Uses in total" inputMode="numeric" hint="Empty means no limit." value={max} onChange={(e) => setMax(e.target.value)} /></div></ConfirmButton>
    <ConfirmButton size="sm" variant={c.active ? 'danger' : 'secondary'} label={c.active ? 'Switch off' : 'Switch on'} title={`${c.active ? 'Switch off' : 'Switch on'} ${c.code}?`} confirm={c.active ? 'Switch off' : 'Switch on'} onConfirm={async () => { await api(`/ops/coupons/${c.id}`, { active: !c.active }, 'PATCH'); toast(c.active ? 'Switched off' : 'Switched on'); }}>{c.active ? 'Nobody can use it from now on. Orders already placed keep their discount.' : 'Customers can use it again until its last day.'}</ConfirmButton></span>;
}
export default function Promotions() {
  const [open, setOpen] = useState(false);
  return <><PageHead title="Promotions" actions={<Button onClick={() => setOpen(!open)} aria-expanded={open}>{open ? 'Close' : 'New discount code'}</Button>}>One code per order. A discount can never push a price below the supplier’s limit or our lowest margin, so some plans may get less off.</PageHead>
    {open && <NewCode onDone={() => setOpen(false)} />}
    <Load from={useApi<Coupon[]>('/ops/coupons')}>{(rows) => <DataTable label="Discount codes" rows={rows} rowKey={(c) => c.id} columns={[{ key: 'c', header: 'Code', cell: (c) => <strong>{c.code}</strong>, value: (c) => c.code }, { key: 'p', header: 'Discount', cell: (c) => `${Number(c.percent)}%`, value: (c) => Number(c.percent), align: 'right' }, { key: 'a', header: 'For', cell: (c) => (c.destinations.length > 3 ? `${c.destinations.length} destinations` : c.destinations.join(', ').replaceAll('-', ' ') || 'Everywhere') }, { key: 'u', header: 'Used', cell: (c) => (c.maxUses === null ? c._count.redemptions : `${c._count.redemptions} of ${c.maxUses}`), value: (c) => c._count.redemptions, align: 'right' }, { key: 'e', header: 'Last day', cell: (c) => day(c.endsAt), value: (c) => c.endsAt }, { key: 's', header: 'Status', cell: (c) => <Badge tone={state(c) === 'On' ? 'good' : state(c) === 'Starts later' ? 'info' : 'neutral'}>{state(c)}</Badge>, value: state }, { key: 'x', header: 'Change', cell: (c) => <Change key={`${c.endsAt}${c.maxUses}`} c={c} /> }]} />}</Load></>;
}
