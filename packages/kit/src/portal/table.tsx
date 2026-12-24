'use client';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, Download, Search } from 'lucide-react';
import { downloadCsv, type Column } from '@simrayu/ui';
import { Button, Dropdown, Notice, cx, type Option } from '../index';
import { api, messageOf, query, useAct, useApi } from './client';

interface Props<T> { rows: T[]; columns: Column<T>[]; rowKey: (r: T) => string; label: string; search?: (r: T) => string; searchLabel?: string; filters?: { label: string; options: { label: string; test: (r: T) => boolean }[] }[]; exportName?: string; pageSize?: number }

/** A round button that opens the website's dropdown and shows the current choice. */
function Pick({ label, value, options, onChange, className }: { label: string; value: string; options: Option[]; onChange: (v: string) => void; className?: string }) {
  const set = value !== '';
  return <span className={className}><Dropdown label={label} value={value} options={options} onChange={onChange} className={cx('flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-[15px] font-semibold text-pine', set ? 'border-mint bg-mint hover:border-pine' : 'border-pine/40 bg-white hover:border-pine')}>{(open) => <><span>{set ? options.find((o) => o.value === value)!.label : label}</span><ChevronDown aria-hidden size={17} className={cx('transition-transform', open && 'rotate-180')} /></>}</Dropdown></span>;
}

type Sort = { key: string; dir: 1 | -1 } | null;
/** A table where there is room for one. Below 768px of its own width, each row becomes a card with labels, so nothing scrolls sideways. */
function Grid<T>({ rows, columns, rowKey, label, sort, onSort, empty = 'Nothing matches. Try a different search or filter.' }: { rows: T[]; columns: Column<T>[]; rowKey: (r: T) => string; label: string; sort?: Sort; onSort?: (s: Sort) => void; empty?: string }) {
  return (
    <div className="rounded-card @3xl:overflow-x-auto @3xl:bg-white @3xl:shadow-soft" tabIndex={0} role="region" aria-label={label}>
      {/* The roles are written out because browsers drop them when a table is laid out as blocks. */}
      <table role="table" className="w-full text-left text-[15px] @max-3xl:block">
        <thead role="rowgroup" className="@max-3xl:hidden"><tr role="row" className="border-b border-mint">{columns.map((c, i) => {
          const on = sort?.key === c.key;
          return <th key={c.key} role="columnheader" scope="col" aria-sort={on ? (sort!.dir === 1 ? 'ascending' : 'descending') : undefined} className={cx('px-2 py-4 font-semibold text-pine 2xl:whitespace-nowrap last:pr-5 2xl:px-4', i === 0 && 'pl-5 2xl:pl-6', c.align === 'right' && 'text-right')}>{c.value && onSort ? <button type="button" className="inline-flex items-center gap-1 underline-offset-4 hover:underline" onClick={() => onSort(on && sort!.dir === -1 ? null : { key: c.key, dir: on ? -1 : 1 })}>{c.header}{on && (sort!.dir === 1 ? <ArrowUp size={15} aria-hidden /> : <ArrowDown size={15} aria-hidden />)}</button> : c.header}</th>;
        })}</tr></thead>
        <tbody role="rowgroup" className="@max-3xl:grid @max-3xl:gap-3">{rows.map((r) => (
          <tr key={rowKey(r)} role="row" className="@max-3xl:block @max-3xl:rounded-card @max-3xl:bg-white @max-3xl:p-5 @max-3xl:shadow-soft @3xl:border-b @3xl:border-mint/70 @3xl:last:border-0 @3xl:hover:bg-mist">{columns.map((c, i) => (
            <td key={c.key} role="cell" className={cx('align-middle @max-3xl:min-w-0 @3xl:px-2 @3xl:py-3.5 @3xl:last:pr-5 2xl:px-4', i === 0 ? '@max-3xl:mb-2 @max-3xl:block @max-3xl:text-[17px] @max-3xl:font-semibold @3xl:pl-5 2xl:pl-6' : '@max-3xl:flex @max-3xl:items-start @max-3xl:justify-between @max-3xl:gap-5 @max-3xl:py-1.5', c.wide ? '@3xl:min-w-40 2xl:min-w-56' : i === 0 || c.align === 'right' ? '@3xl:whitespace-nowrap' : '2xl:whitespace-nowrap', c.align === 'right' && 'tnum @3xl:text-right')}>
              {i > 0 && <span className="shrink-0 text-muted @3xl:hidden">{c.header}</span>}<span className="min-w-0 @max-3xl:[overflow-wrap:anywhere] @max-3xl:data-[v]:text-right" data-v={i > 0 ? '' : undefined}>{c.cell(r)}</span>
            </td>
          ))}</tr>
        ))}</tbody>
      </table>
      {!rows.length && <p className="rounded-card px-5 py-12 text-center text-muted @max-3xl:bg-white @max-3xl:shadow-soft">{empty}</p>}
    </div>
  );
}
const Pager = ({ at, pages, size, total, onPage }: { at: number; pages: number; size: number; total: number; onPage: (n: number) => void }) => (pages > 1 ? <div className="mt-4 flex items-center justify-between gap-3 text-[15px] text-muted"><span className="tnum">{at * size + 1} to {Math.min(total, (at + 1) * size)} of {total}</span><span className="flex gap-2"><Button size="sm" variant="secondary" disabled={at === 0} onClick={() => onPage(at - 1)}>Previous</Button><Button size="sm" variant="secondary" disabled={at >= pages - 1} onClick={() => onPage(at + 1)}>Next</Button></span></div> : null);
function SearchBox({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return <label className="flex min-h-11 min-w-56 flex-1 max-sm:basis-full items-center gap-2.5 rounded-full border border-pine/40 bg-white pr-4 pl-4 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-emerald sm:max-w-sm"><Search size={19} aria-hidden className="shrink-0 text-pine" /><input type="search" aria-label={label} placeholder={label} value={value} onChange={(e) => onChange(e.target.value)} className="min-w-0 flex-1 bg-transparent text-[15px] font-semibold outline-none placeholder:text-pine" /></label>;
}

/** For a list that is already here in full. */
export function DataTable<T>({ rows, columns, rowKey, label, search, searchLabel = 'Search', filters = [], exportName, pageSize = 12 }: Props<T>) {
  const [q, setQ] = useState(''), [picked, setPicked] = useState<number[]>(filters.map(() => -1));
  const [sort, setSort] = useState<Sort>(null), [page, setPage] = useState(0);
  const shown = useMemo(() => {
    let out = rows.filter((r) => (!q || !search || search(r).toLowerCase().includes(q.trim().toLowerCase())) && filters.every((f, i) => picked[i] < 0 || !f.options[picked[i]] || f.options[picked[i]].test(r)));
    const col = sort && columns.find((c) => c.key === sort.key);
    if (col?.value) out = [...out].sort((a, b) => { const x = col.value!(a) ?? '', y = col.value!(b) ?? ''; return (x < y ? -1 : x > y ? 1 : 0) * sort!.dir; });
    return out;
  }, [rows, q, picked, sort, columns, filters, search]);
  const pages = Math.max(1, Math.ceil(shown.length / pageSize)), at = Math.min(page, pages - 1);
  const sortable = columns.filter((c) => c.value), sorts: Option[] = [{ value: '', label: 'Usual order' }, ...sortable.flatMap((c) => [{ value: `${c.key}:1`, label: `${c.header}, lowest or A first` }, { value: `${c.key}:-1`, label: `${c.header}, highest or Z first` }])];
  return (
    <div className="@container">
      {(search || filters.length > 0 || exportName || sortable.length > 1) && (
        <div className={cx('mb-4 flex flex-wrap items-center gap-2.5', !search && !filters.length && !exportName && '@3xl:hidden')}>
          {search && <SearchBox label={searchLabel} value={q} onChange={(v) => { setQ(v); setPage(0); }} />}
          {filters.map((f, i) => <Pick key={f.label} label={f.label} value={picked[i] < 0 ? '' : String(picked[i])} options={[{ value: '', label: 'All' }, ...f.options.map((o, j) => ({ value: String(j), label: o.label }))]} onChange={(v) => { setPicked(picked.map((p, j) => (j === i ? (v === '' ? -1 : Number(v)) : p))); setPage(0); }} />)}
          {sortable.length > 1 && <Pick className="@3xl:hidden" label="Sort" value={sort ? `${sort.key}:${sort.dir}` : ''} options={sorts} onChange={(v) => { const [key, dir] = v.split(':'); setSort(v ? { key, dir: Number(dir) as 1 | -1 } : null); }} />}
          {exportName && <Button variant="secondary" size="sm" className="ml-auto min-h-11!" onClick={() => downloadCsv(exportName, [sortable.map((c) => c.header), ...shown.map((r) => sortable.map((c) => c.value!(r)))])}><Download size={17} aria-hidden />Export CSV</Button>}
        </div>
      )}
      <Grid {...{ label, columns, rowKey, sort }} rows={shown.slice(at * pageSize, (at + 1) * pageSize)} onSort={setSort} />
      <Pager at={at} pages={pages} size={pageSize} total={shown.length} onPage={setPage} />
    </div>
  );
}

interface Page<T> { items: T[]; total: number }
interface ServerProps<T> { path: string; /** Part of every request, such as `status=open`. */ fixed?: string; columns: Column<T>[]; /** When the file needs other columns than the screen. */ exportColumns?: Column<T>[]; rowKey: (r: T) => string; label: string; searchLabel?: string; filters?: { label: string; param: string; options: Option[]; start?: string }[]; sorts?: Option[]; exportName?: string; pageSize?: number; empty?: string; children?: ReactNode }
const EXPORT_LIMIT = 5000;
/** For lists that can grow without end: the server searches, filters, sorts and sends one page at a time. */
export function ServerTable<T>({ path, fixed, columns, exportColumns = columns, rowKey, label, searchLabel, filters = [], sorts, exportName, pageSize = 25, empty, children }: ServerProps<T>) {
  const [q, setQ] = useState(''), [search, setSearch] = useState(''), [picked, setPicked] = useState<Record<string, string>>(() => Object.fromEntries(filters.map((f) => [f.param, f.start ?? '']))), [sort, setSort] = useState(''), [at, setAt] = useState(0);
  useEffect(() => { const t = setTimeout(() => { setSearch((old) => { if (old !== q.trim()) setAt(0); return q.trim(); }); }, 300); return () => clearTimeout(t); }, [q]);
  const { act, busy } = useAct(), ask = (page: number, size: number) => `${path}${query({ search, ...picked, sort, page, size })}${fixed ? `&${fixed}` : ''}`;
  const { data, error, loading, reload } = useApi<Page<T>>(ask(at + 1, pageSize)), out = exportColumns.filter((c) => c.value);
  // Someone finished the last item on the last page.
  useEffect(() => { if (data && !loading && at > 0 && !data.items.length) setAt(Math.max(0, Math.ceil(data.total / pageSize) - 1)); }, [data, loading, at, pageSize]);
  const save = () => act(async () => {
    const all: T[] = [];
    for (let p = 1; all.length < EXPORT_LIMIT; p++) { const r = await api<Page<T>>(ask(p, 100)); all.push(...r.items); if (!r.items.length || all.length >= r.total) break; }
    downloadCsv(exportName!, [out.map((c) => c.header), ...all.map((r) => out.map((c) => c.value!(r)))]);
  });
  return (
    <div className="@container">
      <div className="mb-4 flex flex-wrap items-center gap-2.5 empty:hidden">
        {searchLabel && <SearchBox label={searchLabel} value={q} onChange={setQ} />}
        {filters.map((f) => <Pick key={f.param} label={f.label} value={picked[f.param]} options={[{ value: '', label: 'All' }, ...f.options]} onChange={(v) => { setPicked({ ...picked, [f.param]: v }); setAt(0); }} />)}
        {sorts && <Pick label="Sort" value={sort} options={[{ value: '', label: 'Newest first' }, ...sorts]} onChange={(v) => { setSort(v); setAt(0); }} />}{children}
        {exportName && <Button variant="secondary" size="sm" className="ml-auto min-h-11!" disabled={busy || !data?.total} title={`Up to ${EXPORT_LIMIT.toLocaleString()} rows`} onClick={save}><Download size={17} aria-hidden />{busy ? 'Collecting' : 'Export CSV'}</Button>}
      </div>
      {error ? <Notice tone="bad" title="This list could not be loaded"><p>{messageOf(error)}</p><Button size="sm" variant="secondary" className="mt-3" onClick={reload}>Try again</Button></Notice>
        : data ? <div aria-busy={loading} className={cx('transition-opacity', loading && 'opacity-60')}><Grid {...{ columns, rowKey, label }} rows={data.items} empty={empty} /><Pager at={at} pages={Math.ceil(data.total / pageSize)} size={pageSize} total={data.total} onPage={setAt} /></div>
          : <p role="status" className="rounded-card bg-white px-5 py-12 text-center text-muted shadow-soft">Loading</p>}
    </div>
  );
}
