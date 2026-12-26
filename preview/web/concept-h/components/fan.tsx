'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import type { Destination } from '@simrayu/mock-data';
import { Photo } from './bits';
import { cx } from './kit';

export const round = 'grid size-11 place-items-center rounded-full bg-white text-pine shadow-soft hover:bg-lime';
/** Five photo cards held like a hand of cards. It turns by itself until paused, pointed at or focused, and never for people who ask for less motion. */
export function Fan({ list }: { list: Destination[] }) {
  const [at, setAt] = useState(0), [playing, setPlaying] = useState(false), [busy, setBusy] = useState(false), n = list.length;
  useEffect(() => { if (!matchMedia('(prefers-reduced-motion: reduce)').matches) setPlaying(true); }, []);
  useEffect(() => { if (!playing || busy) return; const t = setInterval(() => setAt((x) => (x + 1) % n), 4500); return () => clearInterval(t); }, [playing, busy, n]);
  const turn = (k: number) => { setPlaying(false); setAt((x) => (x + k + n) % n); };
  return (
    <section aria-label="Popular places" aria-roledescription="carousel" onMouseEnter={() => setBusy(true)} onMouseLeave={() => setBusy(false)} onFocus={() => setBusy(true)} onBlur={() => setBusy(false)}>
      <ul className="relative mx-auto h-[290px] w-full max-w-[1240px] sm:h-[370px]">{list.map((d, i) => { const k = ((i - at + n + Math.floor(n / 2)) % n) - Math.floor(n / 2), a = Math.abs(k); return (
        <li key={d.slug} inert={a > 2} aria-hidden={a > 2 || undefined} className="fan absolute top-3 left-1/2 w-[176px] sm:w-[232px]" style={{ transform: `translateX(calc(-50% + ${k} * clamp(124px, 17vw, 238px))) translateY(${a * a * 13}px) rotate(${k * 6}deg) scale(${1 - a * 0.09})`, zIndex: 10 - a, opacity: a > 2 ? 0 : 1 }}>
          <Link href={`/destinations/${d.slug}`} className="relative block overflow-hidden rounded-[24px] shadow-[0_0_0_4px_#fff,0_14px_34px_rgb(0_53_34/0.25)]"><Photo d={d} eager className="h-[250px] w-full sm:h-[322px]" /><span className="absolute inset-x-0 bottom-0 flex items-end gap-2 bg-gradient-to-t from-pine via-pine/75 to-transparent p-4 pt-16 text-left text-white"><span className="min-w-0 flex-1"><strong className="block font-display text-xl leading-tight sm:text-2xl">{d.name}</strong><span className={cx('mt-1 block text-sm leading-snug', a > 0 && 'max-sm:hidden')}>{d.note}</span></span><ArrowRight size={20} aria-hidden className="shrink-0" /></span></Link></li>); })}</ul>
      <div className="relative z-20 flex justify-center gap-2.5"><button type="button" aria-label="Previous place" className={round} onClick={() => turn(-1)}><ChevronLeft aria-hidden /></button><button type="button" aria-label={playing ? 'Pause the cards' : 'Play the cards'} className={round} onClick={() => setPlaying(!playing)}>{playing ? <Pause size={19} aria-hidden /> : <Play size={19} aria-hidden />}</button><button type="button" aria-label="Next place" className={round} onClick={() => turn(1)}><ChevronRight aria-hidden /></button></div>
    </section>
  );
}
