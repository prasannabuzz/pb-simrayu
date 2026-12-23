'use client';
import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { addDays, dayMonth, isDate, monthWeeks, tripDays } from '@simrayu/mock-data';
import { cx } from './kit';
import { LONGEST, nDays, today, type Trip } from '@/lib/trip';

const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const Week = () => <thead><tr>{names.map((n) => <th key={n} scope="col" abbr={n} className="pb-1.5 text-sm font-semibold text-pine">{n.slice(0, 3)}</th>)}</tr></thead>;
const monthOf = (iso: string) => ({ y: +iso.slice(0, 4), m: +iso.slice(5, 7) - 1 });
const shift = ({ y, m }: { y: number; m: number }, n: number) => { const t = y * 12 + m + n; return { y: Math.floor(t / 12), m: t % 12 }; };
const title = ({ y, m }: { y: number; m: number }) => new Date(Date.UTC(y, m, 1)).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** Tap the first day, then the last. The two date boxes do the same job by typing. */
export function DayPicker({ trip, onDone, two }: { trip: Trip | null; onDone: (t: Trip) => void; two?: boolean }) {
  const [now, setNow] = useState(''), [view, setView] = useState({ y: 2026, m: 11 }), [from, setFrom] = useState<string | null>(null), [over, setOver] = useState(''), [at, setAt] = useState(''), [warn, setWarn] = useState('');
  const box = useRef<HTMLDivElement>(null), moved = useRef(false);
  useEffect(() => { const t = today(); setNow(t); setView(monthOf(trip && trip.from >= t ? trip.from : t)); setAt(trip && trip.from >= t ? trip.from : t); }, []);
  useEffect(() => { if (moved.current) { moved.current = false; box.current?.querySelector<HTMLElement>(`[data-day="${at}"]`)?.focus(); } }, [at, view]);
  const show = from ? { from, to: over > from ? over : from } : trip;
  const finish = (a: string, b: string) => { if (tripDays(a, b) > LONGEST) { setWarn(`Choose up to ${LONGEST} days. For longer trips, buy a second plan later.`); return; } setFrom(null); setOver(''); setWarn(''); onDone({ from: a, to: b }); };
  const tap = (d: string) => { setAt(d); setWarn(''); if (!from || d < from) { setFrom(d); setOver(''); } else finish(from, d); };
  const key = (e: React.KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]; if (!step) return;
    e.preventDefault(); const d = addDays(at, step); if (d < now) return;
    moved.current = true; setAt(d); if (from) setOver(d);
    const mo = monthOf(d), gap = mo.y * 12 + mo.m - view.y * 12 - view.m; if (gap < 0 || gap > (two && innerWidth >= 1024 ? 1 : 0)) setView(mo);
  };
  const typed = (k: 'from' | 'to', v: string) => { if (!isDate(v) || v < now) return; const a = k === 'from' ? v : from ?? trip?.from, b = k === 'to' ? v : from ? undefined : trip?.to; if (a && b && b >= a) finish(a, b); else { setFrom(k === 'from' ? v : null); setWarn(k === 'to' ? 'Choose the day you leave first.' : ''); } };
  const cur = now ? monthOf(now) : view, first = view.y * 12 + view.m <= cur.y * 12 + cur.m;
  const months = two ? [view, shift(view, 1)] : [view];
  const focusable = months.some((x) => { const a = monthOf(at || now || '2026-12-01'); return a.y === x.y && a.m === x.m; }) ? at : '';
  const nav = 'grid size-11 place-items-center rounded-card border-2 border-pine bg-white text-pine hover:bg-lime disabled:opacity-35 disabled:hover:bg-white';
  return (
    <div ref={box}>
      <div className="mb-4 flex items-end justify-between gap-3"><div className="grid max-w-sm flex-1 grid-cols-2 gap-2">{(['from', 'to'] as const).map((k) => <label key={k} className="block text-sm font-semibold text-pine"><span>{k === 'from' ? 'Leave' : 'Home'}</span><input type="date" min={now || undefined} value={from ? (k === 'from' ? from : '') : trip?.[k] ?? ''} onChange={(e) => typed(k, e.target.value)} className="mt-1 min-h-11 w-full min-w-0 rounded-card border-2 border-pine bg-white px-2 text-base font-medium text-ink" /></label>)}</div>
        <div className="flex gap-1.5"><button type="button" aria-label="Earlier" className={nav} disabled={first} onClick={() => setView(shift(view, -1))}><ChevronLeft /></button><button type="button" aria-label="Later" className={nav} onClick={() => setView(shift(view, 1))}><ChevronRight /></button></div></div>
      <div className={cx('grid gap-6', two && 'lg:grid-cols-2')} onKeyDown={key} onMouseLeave={() => setOver('')}>{months.map((x, i) => (
        <table key={i} className={cx('w-full table-fixed border-collapse', i === 1 && 'max-lg:hidden')}><caption className="pb-2 text-left font-display text-2xl font-extrabold text-pine">{title(x)}</caption><Week />
          <tbody>{monthWeeks(x.y, x.m).map((w, r) => <tr key={r}>{w.map((d, c) => { if (!d) return <td key={c} className="border border-pine/25 bg-white/50" />;
            const inTrip = !!show && d >= show.from && d <= show.to, end = !!show && (d === show.from || (d === show.to && !from)), firstOpen = !focusable && !months.slice(0, i).length && d.endsWith('-01');
            return <td key={c} className="border border-pine/25 bg-white p-0"><button type="button" data-day={d} disabled={!now || d < now} tabIndex={d === focusable || firstOpen ? 0 : -1} aria-pressed={inTrip} aria-current={d === now ? 'date' : undefined} aria-label={dayMonth(d, true)} onClick={() => tap(d)} onMouseEnter={() => from && setOver(d)} className={cx('relative flex h-12 w-full items-start justify-start p-1.5 font-display text-lg leading-none font-bold sm:h-16 sm:p-2 sm:text-2xl', end ? 'bg-pine text-white' : inTrip ? 'bg-lime text-pine' : 'text-pine enabled:hover:bg-mint disabled:font-medium disabled:text-muted', 'focus-visible:z-10')}>{+d.slice(8)}{d === now && <span className="absolute right-1.5 bottom-1.5 size-2 rounded-full bg-emerald" />}</button></td>; })}</tr>)}</tbody></table>
      ))}</div>
      <p role="status" className="mt-3 min-h-6 font-semibold text-pine">{warn || (from ? `Leaving ${dayMonth(from, true)}. Now choose the day you’re home.` : trip ? `${nDays(tripDays(trip.from, trip.to))}, ${dayMonth(trip.from)} to ${dayMonth(trip.to)}` : '')}</p>
    </div>
  );
}

/** The weeks of one trip. `lasts` is how many days the plan covers; the rest are ruled out. */
export function TripSheet({ trip, lasts, install, held, small }: { trip: Trip; lasts?: number; install?: string; held?: boolean; small?: boolean }) {
  const [now, setNow] = useState(''); useEffect(() => setNow(today()), []);
  const begin = install && install < trip.from ? install : trip.from, start = addDays(begin, -new Date(`${begin}T00:00:00Z`).getUTCDay()), count = Math.ceil(tripDays(start, trip.to) / 7), n = tripDays(trip.from, trip.to), bare = lasts === undefined ? 0 : Math.max(0, n - lasts);
  return (
    <div>
      <div className={cx(count > 6 && 'max-h-[420px] overflow-y-auto')} {...(count > 6 && { tabIndex: 0, role: 'region', 'aria-label': 'Trip days' })}><table className="w-full table-fixed border-collapse"><caption className="sr-only">{`Trip from ${dayMonth(trip.from, true)} to ${dayMonth(trip.to, true)}${lasts === undefined ? '' : bare ? `. The last ${nDays(bare)} have no data` : '. Every day has data'}`}</caption><Week />
        <tbody>{Array.from({ length: count }, (_, w) => <tr key={w}>{names.map((x, i) => { const d = addDays(start, w * 7 + i), k = tripDays(trip.from, d), away = d >= trip.from && d <= trip.to, dry = away && lasts !== undefined && k > lasts;
          const tag = d === install ? 'Install' : d === trip.from ? 'Leave' : d === trip.to ? 'Home' : dry ? 'No data' : '';
          return <td key={x} aria-current={d === now ? 'date' : undefined} className={cx('relative border border-pine/25 align-top', small ? 'h-11 p-1' : 'h-14 p-1.5 sm:h-18 sm:p-2', dry ? 'bare text-danger' : away ? (held ? 'held text-pine' : 'bg-lime text-pine') : 'bg-white text-muted')}><span className={cx('block font-display leading-none font-bold', small ? 'text-base' : 'text-lg sm:text-2xl')}>{+d.slice(8)}{(d.endsWith('-01') || (w === 0 && i === 0)) && <span className="ml-1 text-xs font-semibold">{dayMonth(d).split(' ')[1]}</span>}</span>{!small && tag && <span className={cx(tag === 'No data' && 'max-sm:hidden', "absolute inset-x-1 bottom-1 truncate text-[11px] leading-tight font-semibold sm:inset-x-2 sm:text-[13px]")}>{tag}</span>}{d === now && <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-emerald ring-2 ring-white" />}</td>; })}</tr>)}</tbody></table></div>
    </div>
  );
}
