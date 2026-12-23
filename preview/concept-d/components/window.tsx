'use client';
import { useRef, useState, type CSSProperties } from 'react';
import { photoOf } from '@/lib/photos';
import { cx } from './kit';

const base = process.env.NEXT_PUBLIC_BASE ?? '';
/** A plane window with a view behind it. `open` runs from 0 (blind down) to 1 (whole view). Several codes share the view in strips.
 *  With `onOpen` the blind can be dragged: a shortcut for mouse and touch, always beside controls that do the same. */
export function PlaneWindow({ codes, open = 1, small, eager, lift, className, style, onOpen }: { codes: string[]; open?: number; small?: boolean; eager?: boolean; lift?: number; className?: string; style?: CSSProperties; onOpen?: (open: number) => void }) {
  const pane = useRef<HTMLDivElement>(null), [drag, setDrag] = useState<number | null>(null);
  const shown = drag ?? open, strips = codes.slice(0, 4);
  const at = (y: number) => { const r = pane.current!.getBoundingClientRect(); return Math.min(1, Math.max(0.05, 1 - (y - r.top) / r.height)); };
  return (
    <div className={cx('rounded-[38%/29%] bg-white shadow-[inset_0_0_0_1px_rgb(0_53_34/0.14),0_2px_10px_rgb(0_53_34/0.12)]', small ? 'p-[7%]' : 'p-[5%]', className)} style={{ aspectRatio: '0.72', ...style }}>
      <div ref={pane} className={cx('relative size-full touch-pan-x overflow-hidden rounded-[36%/27%] bg-mint shadow-[inset_0_0_0_2px_rgb(0_53_34/0.25)]', drag !== null && 'dragging')}>
        <div className="flex size-full gap-[3px] bg-white">{strips.map((c) => { const p = photoOf(c); return <img key={c} src={`${base}/photos/${c}-${small ? 's' : 'l'}.webp`} alt={strips.length > 1 ? '' : p.alt} width={small ? 400 : 1000} height={small ? 556 : 1389} loading={eager ? 'eager' : 'lazy'} fetchPriority={eager && !small ? 'high' : undefined} draggable={false} className="h-full min-w-0 flex-1 object-cover" style={{ objectPosition: p.focus }} />; })}</div>
        {/* The blind is taller than the pane, so its curved corners never show at the top. */}
        <div aria-hidden className="blind absolute inset-x-0 -top-px h-[calc(100%+2px)]" style={{ transform: `translateY(${-shown * 100}%)` }}>
          <div className={cx('relative size-full border-b-4 border-emerald bg-[repeating-linear-gradient(#eef8f2_0_18px,#dff2e8_18px_20px)]', lift !== undefined && 'lift')} style={lift !== undefined ? ({ animationDelay: `${lift}ms`, '--closed': `${open * 100}%` } as CSSProperties) : undefined}>
            {!onOpen && !small && <span className="absolute bottom-3 left-1/2 h-1.5 w-14 -translate-x-1/2 rounded-full bg-emerald/50" />}
          </div>
        </div>
        {onOpen && <div aria-hidden className="blind absolute inset-x-0 -top-7 h-14 cursor-ns-resize touch-none" style={{ transform: `translateY(${(pane.current?.clientHeight ?? 0) * (1 - shown)}px)` }}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setDrag(at(e.clientY)); }} onPointerMove={(e) => { if (drag !== null) { const o = at(e.clientY); setDrag(o); onOpen(o); } }} onPointerUp={() => setDrag(null)} onPointerCancel={() => setDrag(null)} />}
      </div>
    </div>
  );
}
