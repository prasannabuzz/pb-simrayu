'use client';
import { useState, type ReactNode } from 'react';
import { cx } from '../index';
import { Card } from './blocks';

export interface Point { label: string; value: number; mark?: ReactNode }
type Fmt = (n: number) => string;

function niceMax(v: number) { if (v <= 0) return 1; const p = 10 ** Math.floor(Math.log10(v)); return [1, 2, 2.5, 5, 10].map((m) => m * p).find((m) => m >= v)!; }
function TableView({ data, head, format }: { data: Point[]; head: [string, string]; format: Fmt }) {
  return <div className="max-h-72 overflow-y-auto" tabIndex={0} role="region" aria-label={`${head[1]} table`}><table className="w-full text-[15px]"><thead><tr className="text-left text-muted"><th scope="col" className="py-2 font-semibold">{head[0]}</th><th scope="col" className="py-2 text-right font-semibold">{head[1]}</th></tr></thead><tbody>{data.map((d) => <tr key={d.label} className="border-t border-mint"><td className="py-2">{d.label}</td><td className="tnum py-2 text-right">{format(d.value)}</td></tr>)}</tbody></table></div>;
}
function Frame({ title, note, children, table }: { title: string; note?: string; children: ReactNode; table: ReactNode }) {
  const [t, set] = useState(false);
  return <Card as="section" className="p-5 sm:p-7"><div className="mb-5 flex items-start justify-between gap-3"><div><h2 className="text-2xl leading-tight">{title}</h2>{note && <p className="mt-1 text-[15px] text-muted">{note}</p>}</div><button type="button" onClick={() => set(!t)} aria-label={`${title}: show as ${t ? 'chart' : 'table'}`} className="min-h-10 rounded-full bg-mint px-4 text-sm font-semibold text-pine hover:bg-pine hover:text-white">{t ? 'Chart' : 'Table'}</button></div>{t ? table : children}</Card>;
}

/** One series over time, as the website's rising bars. Hover, tap or focus a day to read its value. */
export function DayBars({ title, note, data, format, short, head }: { title: string; note?: string; data: Point[]; format: Fmt; short: Fmt; head: [string, string] }) {
  const [on, set] = useState<number | null>(null);
  const max = niceMax(Math.max(0, ...data.map((d) => d.value))), every = Math.ceil(data.length / 5);
  return (
    <Frame title={title} note={note} table={<TableView {...{ data, head, format }} />}>
      <p className="mb-3 h-6 text-[15px] text-muted" aria-live="polite">{on === null ? 'Point at or tap a day to see its value' : <><strong className="tnum text-pine">{format(data[on].value)}</strong> on {data[on].label}</>}</p>
      <div className="flex gap-3">
        <div className="tnum flex h-56 flex-col justify-between text-right text-[13px] text-muted" aria-hidden>{[max, max / 2, 0].map((v) => <span key={v} className="-my-2.5">{short(v)}</span>)}</div>
        <div className="min-w-0 flex-1">
          <div className="relative h-56 border-b border-pine/40" onMouseLeave={() => set(null)}>
            <span aria-hidden className="absolute inset-x-0 top-0 border-t border-mint" /><span aria-hidden className="absolute inset-x-0 top-1/2 border-t border-mint" />
            <div className="absolute inset-0 flex items-end">{data.map((d, i) => <button key={d.label} type="button" aria-label={`${d.label}: ${format(d.value)}`} onMouseEnter={() => set(i)} onFocus={() => set(i)} onClick={() => set(i)} className="flex h-full min-w-0 flex-1 items-end justify-center px-px"><span className={cx('block w-full max-w-14', data.length > 10 ? 'rounded-t-[5px]' : 'rounded-t-[12px]', on === i ? 'bg-pine' : 'bg-emerald')} style={{ height: `${(d.value / max) * 100}%` }} /></button>)}</div>
          </div>
          <div className="mt-2 flex text-[13px] text-muted" aria-hidden>{data.map((d, i) => <span key={d.label} className={cx('min-w-0 flex-1 whitespace-nowrap', data.length <= 10 && 'text-center')}>{i % every === 0 ? d.label : ''}</span>)}</div>
        </div>
      </div>
    </Frame>
  );
}
/** Ranked values. Each bar is labelled directly. */
export function RankBars({ title, note, data, format, head }: { title: string; note?: string; data: Point[]; format: Fmt; head: [string, string] }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return <Frame title={title} note={note} table={<TableView {...{ data, head, format }} />}>{!data.length && <p className="text-muted">Nothing in this period.</p>}<ul className="space-y-4">{data.map((d) => <li key={d.label}><div className="mb-1.5 flex items-center gap-2.5 text-[15px]">{d.mark}<span className="flex-1 font-semibold">{d.label}</span><span className="tnum">{format(d.value)}</span></div><div className="h-2.5 rounded-r-full bg-emerald" style={{ width: `${Math.max(1, (d.value / max) * 100)}%` }} /></li>)}</ul></Frame>;
}
