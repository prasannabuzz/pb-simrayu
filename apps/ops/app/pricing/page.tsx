'use client';
import { useState } from 'react';
import { Card, ConfirmButton, Input, Notice, PageHead, Panel, Rows, Select, useToast } from '@simrayu/kit/portal';
import { defaultSettings, formatMoney, marginPercent, planById, plans, sellingPrice } from '@simrayu/mock-data';
import { useOps } from '@/lib/store';
const fields = [['markupPercent', 'Markup (%)', 0, 300], ['minMarginPercent', 'Lowest margin allowed (%)', 0, 90], ['fxRate', 'NPR for 1 USD', 50, 400], ['fxBufferPercent', 'Rate safety buffer (%)', 0, 20]] as const;
export default function Pricing() {
  const { log } = useOps(); const toast = useToast();
  const [raw, setRaw] = useState<Record<string, string>>(Object.fromEntries(fields.map(([k]) => [k, String(defaultSettings[k])])));
  const [id, setId] = useState('thailand-5gb-30d');
  const errors = Object.fromEntries(fields.map(([k, , lo, hi]) => { const n = Number(raw[k]); return [k, raw[k].trim() === '' || Number.isNaN(n) || n < lo || n > hi ? `Enter a number from ${lo} to ${hi}` : '']; }));
  const ok = Object.values(errors).every((e) => !e);
  const s = ok ? { markupPercent: +raw.markupPercent, minMarginPercent: +raw.minMarginPercent, fxRate: +raw.fxRate, fxBufferPercent: +raw.fxBufferPercent } : defaultSettings;
  const p = planById(id)!; const price = sellingPrice(p.costCents, p.floorCents, s); const m = marginPercent(p.costCents, price.NPR, s);
  const low = plans.filter((x) => marginPercent(x.costCents, sellingPrice(x.costCents, x.floorCents, s).NPR, s) < s.minMarginPercent).length;
  const floorWins = p.costCents * (1 + s.markupPercent / 100) < p.floorCents;
  return <><PageHead title="Pricing and rates">Try a change here and see its effect before saving. A more specific rule always wins: plan, then destination, then supplier, then this one.</PageHead>
    <div className="grid gap-5 lg:grid-cols-2"><Card className="p-5 sm:p-7"><h2 className="text-2xl">Default rule</h2><div className="mt-4 grid gap-4 sm:grid-cols-2">{fields.map(([k, l]) => <Input key={k} label={l} inputMode="decimal" value={raw[k]} error={errors[k]} onChange={(e) => setRaw({ ...raw, [k]: e.target.value })} />)}</div><p className="mt-4 text-sm text-muted">Sample rate source: Nepal Rastra Bank, selling rate, 22 Dec 2026.</p><div className="mt-5"><ConfirmButton label="Save changes" disabled={!ok || low > 0} title="Save this pricing rule?" confirm="Save" reason onConfirm={(r) => { log('Changed pricing rule', 'Default', r); toast('Saved for this demo. Catalogue prices are unchanged'); }}>New prices apply to new orders only. Orders already placed keep theirs.</ConfirmButton></div></Card>
      <Card className="p-5 sm:p-7"><h2 className="text-2xl">Try it on a plan</h2><Select className="mt-4" label="Plan" value={id} onChange={setId} options={plans.map((x) => ({ value: x.id, label: `${x.name}, ${x.days} days` }))} /><Panel className="mt-5 sm:p-6!"><p className="font-semibold text-lime">Customers would pay</p><p className="mt-1 font-display text-4xl font-extrabold tracking-tight">{formatMoney(price.NPR, 'NPR')}</p><p className="mt-1 text-mint">or {formatMoney(price.USD, 'USD')}</p></Panel><Rows className="mt-4" items={[['Supplier cost', formatMoney(p.costCents, 'USD')], ['Supplier’s lowest selling price', formatMoney(p.floorCents, 'USD')], ['Margin before fees and tax', `${m.toFixed(1)}%`]]} />{floorWins && <Notice tone="warn" className="mt-3">The supplier’s lowest price is higher than your markup, so it is used instead.</Notice>}</Card></div>
    <Notice tone={low ? 'bad' : 'good'} className="mt-5" title={low ? `${low} plans would fall below the lowest margin` : 'Every plan stays above the lowest margin'}>{low ? 'Raise the markup or lower the limit before saving.' : `Checked across ${plans.length} plans.`}</Notice></>;
}
