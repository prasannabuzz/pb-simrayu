'use client';
import { useState } from 'react';
import { Button, Card, Input, Notice, PageHead, Select, Stat, api, dayTime, isoDay, messageOf, money, useApi, words } from '@simrayu/kit/portal';
import { OrderLink } from '@/components/order-table';
import { guess, readCsv } from '@/lib/csv';
import { method, type Comparison } from '@/lib/types';

const NUMBER = [/transaction.*(id|code|no|number|ref)/i, /\bref.?id\b/i, /(txn|payment.?intent|pidx|uuid)/i, /reference/i, /\bid\b/i], AMOUNT = [/^(total )?amount/i, /gross/i, /amount|credit/i];
type Sheet = { name: string; head: string[]; rows: string[][] };

export default function Reconcile() {
  const ways = useApi<{ code: string }[]>('/ops/payment-methods'), [way, setWay] = useState(''), [from, setFrom] = useState(isoDay(-1)), [to, setTo] = useState(isoDay(-1));
  const [sheet, setSheet] = useState<Sheet | null>(null), [number, setNumber] = useState(''), [amount, setAmount] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [result, setResult] = useState<Comparison | null>(null);
  const code = way || ways.data?.find((m) => m.code !== 'mock')?.code || '';
  const open = async (file?: File) => {
    setResult(null); setErr(''); setSheet(null);
    if (!file) return;
    const [head, ...rows] = readCsv(await file.text());
    if (!head || head.length < 2 || !rows.length) { setErr('This file has no rows we can read. Save the statement as CSV, with headings in the first row.'); return; }
    const n = guess(head, NUMBER), a = guess(head, AMOUNT);
    setSheet({ name: file.name, head, rows }); setNumber(n < 0 ? '' : String(n)); setAmount(a < 0 ? '' : String(a));
  };
  const compare = async () => {
    setBusy(true); setErr(''); setResult(null);
    // Lines without a payment number are totals and notes.
    const rows = sheet!.rows.filter((r) => r[+number] && r[+amount]).map((r) => [r[+number], r[+amount]]);
    try { setResult(await api<Comparison>('/ops/reconciliation', { method: code, from, to, rows })); } catch (e) { setErr(messageOf(e)); } finally { setBusy(false); }
  };
  const columns = sheet?.head.map((label, i) => ({ value: String(i), label: label || `Column ${i + 1}` })) ?? [];
  const change = <T,>(set: (v: T) => void) => (v: T) => { set(v); setResult(null); };
  return <><PageHead title="Compare statements">Check a payment company’s statement against our payments. This only reports. It changes nothing.</PageHead>
    <Card className="p-5 sm:p-7"><div className="grid gap-4 sm:grid-cols-3"><Select label="Payment method" value={code} onChange={change(setWay)} options={(ways.data ?? []).map((m) => ({ value: m.code, label: method(m.code) }))} /><Input label="First day" type="date" max={to} value={from} onChange={(e) => change(setFrom)(e.target.value)} /><Input label="Last day" type="date" min={from} max={isoDay()} value={to} onChange={(e) => change(setTo)(e.target.value)} /></div>
      <div className="mt-4"><Input label="Statement (CSV file)" type="file" className="[&_input]:py-2" accept=".csv,text/csv" onChange={(e) => void open(e.target.files?.[0])} /></div>
      {sheet && <div className="mt-4 grid gap-4 sm:grid-cols-2"><Select label="Column with the payment number" value={number} onChange={change(setNumber)} options={columns} /><Select label="Column with the amount" value={amount} onChange={change(setAmount)} options={columns} /></div>}
      {sheet && number && amount && <p className="mt-3 text-[15px] text-muted">First row: number {sheet.rows[0][+number] || 'empty'}, amount {sheet.rows[0][+amount] || 'empty'}. Use the amount before fees.</p>}
      <Button className="mt-5" disabled={!sheet || !number || !amount || number === amount || !code || !from || !to || from > to || busy} onClick={compare}>{busy ? 'Comparing' : 'Compare'}</Button>
      {err && <Notice tone="bad" className="mt-4">{err}</Notice>}</Card>
    {result && <Result r={result} />}</>;
}

function Result({ r }: { r: Comparison }) {
  const lines: [string, string, React.ReactNode[]][] = [
    ['The amount is different', 'Look up the payment in the company’s portal. Tell an administrator if our amount is wrong.', r.amounts.map((x) => <><OrderLink order={x.order} /> {x.number}. Statement {money(x.theirsMinor, x.currency)}, ours {money(x.oursMinor ?? 0, x.currency)}</>)],
    ['On the statement, but we never recorded the money', 'The customer may be waiting. Open the order and check it.', r.unrecorded.map((x) => <><OrderLink order={x.order} /> {x.number}. Statement {money(x.theirsMinor, x.currency)}, ours: {words(x.status).toLowerCase()}</>)],
    ['On the statement, but not one of our payments', 'It may belong to another shop on the same account.', r.unknown.map((x) => <>{x.number}. {money(x.amountMinor)}</>)],
    ['Ours, but not on the statement', 'Payments near midnight can be on the next day’s statement. Try one more day first.', r.missing.map((x) => <><OrderLink order={x.order} /> {x.number}. {money(x.oursMinor ?? 0, x.currency)}, {dayTime(x.at)}</>)],
    ['Paid, but no eSIM yet', 'Open the order to see what it is waiting for.', r.paidNoEsim.map((o) => <><OrderLink order={o} /> {o.name}</>)],
    ['eSIM delivered, but no payment', 'This should never happen. Tell an administrator.', r.esimNoPayment.map((o) => <><OrderLink order={o} /> {o.name}</>)],
  ];
  return <div className="mt-8" role="status"><div className="grid gap-4 sm:grid-cols-3"><Stat label="Match exactly" value={String(r.matched)} note={money(r.matchedMinor)} /><Stat label="Need a look" value={String(r.problems)} /><Stat label="Lines left out" value={String(r.skipped)} note="Refunds and other money going out" /></div>
    {!r.problems && <Notice tone="good" className="mt-5" title="Everything matches">No differences for these days.</Notice>}
    {lines.filter(([, , list]) => list.length).map(([title, help, list]) => <Card key={title} className="mt-5 p-5 sm:p-7"><h2 className="text-2xl">{title} ({list.length})</h2><p className="mt-1 text-[15px] text-muted">{help}</p><ul className="mt-3">{list.map((x, i) => <li key={i} className="border-t border-mint py-3 [overflow-wrap:anywhere]">{x}</li>)}</ul></Card>)}</div>;
}
