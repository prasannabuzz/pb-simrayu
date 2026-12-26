'use client';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { countryByCode, destinationBySlug, type Destination } from '@simrayu/mock-data';
import { LAND } from '@/lib/land';
import { HOME, areas, fit, leg, project, spot, type AreaId, type View, type XY } from '@/lib/map';
import { Flag, cx } from './kit';

const OLD_WORLD: XY[] = [project(-8, 58), project(152, -36)];
let last: View | null = null; // Lets the map glide on from where the previous page left it.

interface MapProps {
  /** Country slugs in travel order. Draws the trip from Kathmandu. */
  route?: string[];
  /** 0 to 1: how much of the trip line is filled in. */
  progress?: number;
  /** Country codes to label without a line, for multi-country plans. */
  places?: string[];
  area?: AreaId | null; onArea?: (a: AreaId | null) => void;
  /** Without it, labels are links to the place's page. */
  onPick?: (d: Destination) => void;
  hot?: string | null;
}
/** Decorative for screen readers and the keyboard: the panel beside it always offers the same choices as a list. */
export function WorldMap({ route = [], progress = 1, places, area, onArea, onPick, hot }: MapProps) {
  const box = useRef<HTMLDivElement>(null), start = useRef(last);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [view, setView] = useState<View | null>(null);
  useEffect(() => { const o = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height })); o.observe(box.current!); return () => o.disconnect(); }, []);

  const stops = route.map((s) => destinationBySlug(s)!).filter((d) => d.code), key = [route, places, area].join('/');
  const legs = useMemo(() => stops.map((d, i) => leg(i ? spot(stops[i - 1].code!).at : HOME, spot(d.code!).at)), [key]);
  const labels = area ? areas.find((a) => a.id === area)!.codes : places ?? [];
  const wide = (size?.w ?? 0) >= 900;
  // Too many names to fit: show just the flags. The sheet lists the names.
  const flagsOnly = !area && labels.length > (wide ? 12 : 5);
  const target = useMemo(() => {
    if (!size) return null;
    // On phones the sheet covers the last 20px of the map.
    const b = { ...size, h: size.h - (wide ? 0 : 20), left: wide ? 530 : 0, top: area ? 50 : 0, mx: wide ? 130 : flagsOnly ? 24 : labels.length ? 104 : 80, my: wide ? 90 : flagsOnly ? 30 : 50 };
    if (labels.length) return fit(labels.map((c) => spot(c).at), b, wide ? 3.2 : 1.6);
    if (stops.length) return fit([HOME, ...stops.map((d) => spot(d.code!).at), ...legs.map((l) => l.top)], b, wide ? 1.7 : 0.9);
    return fit(OLD_WORLD, { ...b, mx: wide ? 30 : 6, my: wide ? 20 : 4 }, 2);
  }, [size, key]);
  useEffect(() => {
    if (!target) return;
    const from = start.current; start.current = null; last = target;
    if (!from) { setView(target); return; }
    setView(from); const t = setTimeout(() => setView(target), 40); return () => clearTimeout(t);
  }, [target]);

  const pin = (p: XY) => ({ transform: `translate(${view!.x + p[0] * view!.k}px, ${view!.y + p[1] * view!.k}px)` });
  const label = 'absolute flex min-h-8 items-center gap-1.5 rounded-[8px] px-2 text-[13px] leading-tight font-semibold whitespace-nowrap shadow-[0_1px_4px_rgb(0_53_34/0.25)] sm:text-sm';
  const side = { l: 'right-2.5 -translate-y-1/2', r: 'left-2.5 -translate-y-1/2', t: 'bottom-2.5 -translate-x-1/2', b: 'top-2.5 -translate-x-1/2' };
  const Dot = ({ on }: { on?: boolean }) => <span className={cx('absolute -translate-1/2 rounded-full border-2 border-white', on ? 'size-4 bg-pine' : 'size-3 bg-emerald')} />;
  // Trips west or east leave upwards, so the name moves under the dot.
  const first = stops[0] && spot(stops[0].code!).at, homeBelow = !!first && Math.abs(first[0] - HOME[0]) > first[1] - HOME[1];
  // Slides a label back inside the frame when it would be cut off. Widths are estimated from the name.
  const nudge = (p: XY, s: string, name: string) => {
    if (!view || !size || wide) return undefined;
    const x = view.x + p[0] * view.k, w = name.length * 7.2 + 44, from = s === 'l' ? x - 10 - w : s === 'r' ? x + 10 : x - w / 2;
    return { marginLeft: Math.max(0, 4 - from) - Math.max(0, from + w + 4 - size.w), marginRight: -Math.max(0, 4 - from) };
  };
  const shown = labels.filter((c) => !stops.some((d) => d.code === c));
  return (
    <div ref={box} aria-hidden className="relative size-full overflow-hidden bg-mint select-none">
      {view && size && <>
        <svg className="absolute inset-0 size-full">
          <g className="glide" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})`, transformOrigin: '0 0' }}>
            <path id="land" d={LAND} fill="#fff" /><use href="#land" x={-3600} /><use href="#land" x={3600} />
            {legs.map((l, i) => { const done = Math.min(1, Math.max(0, progress * legs.length - i)); return <g key={l.d} fill="none" strokeLinecap="round" strokeWidth={4 / view.k} className="[&>path]:transition-[stroke-width,stroke-dashoffset] [&>path]:duration-800">
              {done < 1 && <path d={l.d} stroke="#005f35" strokeWidth={2.5 / view.k} strokeDasharray={`${1 / view.k} ${8 / view.k}`} />}
              {done > 0 && <path d={l.d} stroke="#01924f" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - done} className="starting:[stroke-dashoffset:1]" />}
            </g>; })}
          </g>
        </svg>
        {!area && !stops.length && !places && areas.map((a) => {
          const x = view.x + a.at[0] * view.k, min = (wide ? 520 : 0) + 8, away = a.id === 'north-america' && x < min + 60, y = view.y + a.at[1] * view.k;
          const half = a.name.length * (wide ? 5 : 3.8) + (wide ? 30 : 12), mid = Math.min(size.w - half - 6, Math.max(min + half, x));
          return <div key={a.id} className="glide absolute top-0 left-0" style={{ transform: `translate(${away ? min : mid}px, ${y}px)` }}><button type="button" tabIndex={-1} onClick={() => onArea?.(a.id)} className={cx(label, wide ? 'min-h-11 px-4 text-base!' : 'min-h-8', 'bg-pine text-white hover:bg-forest', away ? '-translate-y-1/2' : '-translate-1/2')}>{away && <ArrowLeft size={15} />}{a.name}{wide && <span className="text-lime">{a.codes.length}</span>}</button></div>;
        })}
        {shown.map((c) => { const d = countryByCode(c)!, s = spot(c), cls = flagsOnly ? 'absolute -translate-1/2 rounded-[6px] border-2 border-white bg-white shadow-[0_1px_4px_rgb(0_53_34/0.3)] hover:border-lime' : cx(label, side[s.side], hot === d.slug ? 'bg-lime text-pine' : 'bg-white text-pine hover:bg-lime'), inner = <><Flag code={c} size={20} className={flagsOnly ? 'block!' : undefined} />{!flagsOnly && d.name}</>;
          return <div key={c} className="glide absolute top-0 left-0 hover:z-10" style={pin(s.at)}>{!flagsOnly && <Dot />}{onPick ? <button type="button" tabIndex={-1} onClick={() => onPick(d)} className={cls} style={flagsOnly ? undefined : nudge(s.at, s.side, d.name)}>{inner}</button> : <Link href={`/destinations/${d.slug}`} tabIndex={-1} className={cls} style={flagsOnly ? undefined : nudge(s.at, s.side, d.name)}>{inner}</Link>}</div>; })}
        {stops.map((d, i) => { const s = spot(d.code!); return <div key={d.slug} className="glide absolute top-0 left-0 z-10" style={pin(s.at)}><Dot on /><span style={nudge(s.at, s.side === 't' ? 'b' : s.side, d.name + (stops.length > 1 ? '1. ' : ''))} className={cx(label, side[s.side === 't' ? 'b' : s.side], 'bg-pine text-white')}><Flag code={d.code!} size={20} />{stops.length > 1 && `${i + 1}. `}{d.name}</span></div>; })}
        {!flagsOnly && <div className="glide absolute top-0 left-0 z-10" style={pin(HOME)}><span className="absolute size-4 -translate-1/2 rounded-full border-[3px] border-pine bg-lime" /><span className={cx(homeBelow ? 'top-3' : 'bottom-3', 'absolute -translate-x-1/2 font-display text-[13px] font-bold whitespace-nowrap text-pine [text-shadow:0_0_4px_#fff,0_0_4px_#fff,0_0_4px_#fff] sm:text-base')}>Kathmandu</span></div>}
        {area && <button type="button" tabIndex={-1} onClick={() => onArea?.(null)} className={cx(label, 'top-3 right-3 z-20 min-h-11 bg-pine px-4 text-white hover:bg-forest')}><ArrowLeft size={16} />Whole map</button>}
      </>}
    </div>
  );
}

/** The one layout this concept is built on: a map that stays put, and a white sheet that scrolls over it. */
export function MapPage({ children, small, ...map }: MapProps & { children: ReactNode; small?: boolean }) {
  return (
    <section className="relative lg:min-h-[calc(100svh-4.5rem)] lg:py-6">
      <div className={cx('lg:absolute lg:inset-0 lg:h-auto', small ? 'h-52' : 'h-[42svh] min-h-72')}><div className="h-full lg:sticky lg:top-18 lg:h-[calc(100svh-4.5rem)]"><WorldMap {...map} /></div></div>
      <div className="relative z-20 -mt-5 rounded-t-[20px] border-pine bg-white px-4 pt-7 pb-12 max-lg:border-t-2 sm:px-8 lg:mt-0 lg:ml-6 lg:w-[480px] lg:rounded-[20px] lg:border-2 lg:p-8">{children}</div>
    </section>
  );
}
