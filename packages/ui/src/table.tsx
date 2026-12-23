'use client';
import { useMemo, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, Download, Search } from 'lucide-react';
import { Button, cx } from './basics';

export interface Column<T> { key: string; header: string; cell: (r: T) => ReactNode; value?: (r: T) => string | number | null; align?: 'right'; wide?: boolean }
interface Props<T> { rows: T[]; columns: Column<T>[]; rowKey: (r: T) => string; label: string; search?: (r: T) => string; searchLabel?: string; filters?: { label: string; options: { label: string; test: (r: T) => boolean }[] }[]; exportName?: string; pageSize?: number }

const csvCell = (v: unknown) => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s) && Number.isNaN(Number(s))) s = `'${s}`; // stops spreadsheet formula injection
  return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};
export function downloadCsv(name: string, lines: unknown[][]) {
  const url = URL.createObjectURL(new Blob(['\ufeff' + lines.map((l) => l.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: `${name}.csv` });
  a.click();
  URL.revokeObjectURL(url);
}

export function DataTable<T>({ rows, columns, rowKey, label, search, searchLabel = 'Search', filters = [], exportName, pageSize = 12 }: Props<T>) {
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<number[]>(filters.map(() => -1));
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);
  const [page, setPage] = useState(0);
  const shown = useMemo(() => {
    let out = rows.filter((r) => (!q || !search || search(r).toLowerCase().includes(q.trim().toLowerCase())) && filters.every((f, i) => picked[i] < 0 || f.options[picked[i]].test(r)));
    const col = sort && columns.find((c) => c.key === sort.key);
    if (col?.value) out = [...out].sort((a, b) => { const x = col.value!(a) ?? '', y = col.value!(b) ?? ''; return (x < y ? -1 : x > y ? 1 : 0) * sort!.dir; });
    return out;
  }, [rows, q, picked, sort, columns, filters, search]);
  const pages = Math.max(1, Math.ceil(shown.length / pageSize));
  const at = Math.min(page, pages - 1);
  const ctl = 'min-h-10 rounded-[10px] border border-forest/35 bg-white text-[15px]';
  return (
    <div>
      {(search || filters.length > 0 || exportName) && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {search && <div className="relative min-w-52 flex-1 sm:max-w-xs"><Search size={17} aria-hidden className="absolute top-1/2 left-3 -translate-y-1/2 text-muted" /><input type="search" aria-label={searchLabel} placeholder={searchLabel} value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} className={cx(ctl, 'w-full pr-3 pl-9 placeholder:text-muted')} /></div>}
          {filters.map((f, i) => <select key={f.label} aria-label={f.label} value={picked[i]} onChange={(e) => { setPicked(picked.map((p, j) => (j === i ? Number(e.target.value) : p))); setPage(0); }} className={cx(ctl, 'max-w-full px-3')}><option value={-1}>{f.label}: all</option>{f.options.map((o, j) => <option key={o.label} value={j}>{o.label}</option>)}</select>)}
          {exportName && <Button variant="secondary" size="sm" className="ml-auto" onClick={() => downloadCsv(exportName, [columns.filter((c) => c.value).map((c) => c.header), ...shown.map((r) => columns.filter((c) => c.value).map((c) => c.value!(r)))])}><Download size={16} aria-hidden />Export CSV</Button>}
        </div>
      )}
      <div className="overflow-x-auto rounded-card border border-mint bg-white" tabIndex={0} role="region" aria-label={label}>
        <table className="w-full text-left text-[15px]">
          <thead><tr className="border-b border-mint">{columns.map((c) => {
            const on = sort?.key === c.key;
            return <th key={c.key} scope="col" aria-sort={on ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined} className={cx('px-4 py-3 text-sm font-semibold whitespace-nowrap text-muted', c.align === 'right' && 'text-right')}>{c.value ? <button type="button" className="inline-flex items-center gap-1 hover:text-pine" onClick={() => setSort(on && sort.dir === -1 ? null : { key: c.key, dir: on ? -1 : 1 })}>{c.header}{on && (sort.dir === 1 ? <ArrowUp size={14} aria-hidden /> : <ArrowDown size={14} aria-hidden />)}</button> : c.header}</th>;
          })}</tr></thead>
          <tbody>{shown.slice(at * pageSize, (at + 1) * pageSize).map((r) => <tr key={rowKey(r)} className="border-b border-mint/60 last:border-0 hover:bg-mist/60">{columns.map((c) => <td key={c.key} className={cx('px-4 py-3 align-middle', c.wide ? 'min-w-56' : 'whitespace-nowrap', c.align === 'right' && 'tnum text-right')}>{c.cell(r)}</td>)}</tr>)}</tbody>
        </table>
        {!shown.length && <p className="px-4 py-12 text-center text-muted">Nothing matches. Try a different search or filter.</p>}
      </div>
      {pages > 1 && <div className="mt-3 flex items-center justify-between gap-3 text-sm text-muted"><span className="tnum">{at * pageSize + 1} to {Math.min(shown.length, (at + 1) * pageSize)} of {shown.length}</span><span className="flex gap-2"><Button size="sm" variant="secondary" disabled={at === 0} onClick={() => setPage(at - 1)}>Previous</Button><Button size="sm" variant="secondary" disabled={at >= pages - 1} onClick={() => setPage(at + 1)}>Next</Button></span></div>}
    </div>
  );
}
