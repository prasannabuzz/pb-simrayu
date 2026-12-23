'use client';
import { useState } from 'react';
import { cx } from './basics';

export interface Point { label: string; value: number }
type Fmt = (n: number) => string;

function niceMax(v: number) { if (v <= 0) return 1; const p = 10 ** Math.floor(Math.log10(v)); return [1, 2, 2.5, 5, 10].map((m) => m * p).find((m) => m >= v)!; }
function TableView({ data, head, format }: { data: Point[]; head: [string, string]; format: Fmt }) {
  return <div className="max-h-64 overflow-y-auto" tabIndex={0} role="region" aria-label={`${head[1]} table`}><table className="w-full text-sm"><thead><tr className="text-left text-muted"><th scope="col" className="py-1.5 font-semibold">{head[0]}</th><th scope="col" className="py-1.5 text-right font-semibold">{head[1]}</th></tr></thead><tbody>{data.map((d) => <tr key={d.label} className="border-t border-mint"><td className="py-1.5">{d.label}</td><td className="tnum py-1.5 text-right">{format(d.value)}</td></tr>)}</tbody></table></div>;
}
function Frame({ title, note, children, table }: { title: string; note?: string; children: React.ReactNode; table: React.ReactNode }) {
  const [t, set] = useState(false);
  return <section className="rounded-card border border-mint bg-white p-5"><div className="mb-4 flex items-start justify-between gap-3"><div><h2 className="text-lg">{title}</h2>{note && <p className="text-sm text-muted">{note}</p>}</div><button type="button" aria-pressed={t} onClick={() => set(!t)} className="min-h-8 rounded-full px-3 text-sm font-semibold text-forest hover:bg-mist">{t ? 'Chart' : 'Table'}</button></div>{t ? table : children}</section>;
}

/** One series over time. Hover, tap or focus a day to read its value. */
export function DayBars({ title, note, data, format, short, head }: { title: string; note?: string; data: Point[]; format: Fmt; short: Fmt; head: [string, string] }) {
  const [on, set] = useState<number | null>(null);
  const max = niceMax(Math.max(...data.map((d) => d.value)));
  const every = Math.ceil(data.length / 5);
  return (
    <Frame title={title} note={note} table={<TableView {...{ data, head, format }} />}>
      <p className="mb-2 h-6 text-sm text-muted" aria-live="polite">{on === null ? 'Point at or tap a day to see its value' : <><strong className="tnum text-ink">{format(data[on].value)}</strong> on {data[on].label}</>}</p>
      <div className="flex gap-3">
        <div className="tnum flex h-48 flex-col justify-between text-right text-xs text-muted" aria-hidden>{[max, max / 2, 0].map((v) => <span key={v} className="-my-2">{short(v)}</span>)}</div>
        <div className="min-w-0 flex-1">
          <div className="relative h-48 border-b border-forest/40" onMouseLeave={() => set(null)}>
            <span aria-hidden className="absolute inset-x-0 top-0 border-t border-mint" /><span aria-hidden className="absolute inset-x-0 top-1/2 border-t border-mint" />
            <div className="absolute inset-0 flex items-end">{data.map((d, i) => <button key={d.label} type="button" aria-label={`${d.label}: ${format(d.value)}`} onMouseEnter={() => set(i)} onFocus={() => set(i)} onClick={() => set(i)} className="flex h-full min-w-0 flex-1 items-end justify-center px-px"><span className={cx('block w-full max-w-6 rounded-t-[4px]', on === i ? 'bg-pine' : 'bg-emerald')} style={{ height: `${(d.value / max) * 100}%` }} /></button>)}</div>
          </div>
          <div className="mt-2 flex text-xs text-muted" aria-hidden>{data.map((d, i) => <span key={d.label} className="min-w-0 flex-1 whitespace-nowrap">{i % every === 0 ? d.label : ''}</span>)}</div>
        </div>
      </div>
    </Frame>
  );
}
/** Ranked values. Each bar is labelled directly. */
export function RankBars({ title, note, data, format, head }: { title: string; note?: string; data: Point[]; format: Fmt; head: [string, string] }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return <Frame title={title} note={note} table={<TableView {...{ data, head, format }} />}><ul className="space-y-3">{data.map((d) => <li key={d.label} title={`${d.label}: ${format(d.value)}`}><div className="mb-1 flex justify-between gap-3 text-sm"><span>{d.label}</span><span className="tnum font-semibold">{format(d.value)}</span></div><div className="h-3 rounded-r-[4px] bg-emerald" style={{ width: `${Math.max(1, (d.value / max) * 100)}%` }} /></li>)}</ul></Frame>;
}
export function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return <div className="rounded-card border border-mint bg-white p-5"><p className="text-sm text-muted">{label}</p><p className="mt-1 font-display text-[26px] leading-tight font-bold text-pine">{value}</p>{note && <p className="mt-1 text-sm text-muted">{note}</p>}</div>;
}
