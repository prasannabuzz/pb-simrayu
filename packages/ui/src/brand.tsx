import { cx } from './basics';

/** Path prefix of the app, for plain <img> files. Next.js adds it to links by itself. */
const base = process.env.NEXT_PUBLIC_BASE ?? '';

/** Official files only. Guidelines: never below 120 px wide, icon never below 16 px. */
export function Logo({ reverse, width = 148, className }: { reverse?: boolean; width?: number; className?: string }) {
  const file = reverse ? 'simrayu-horizontal-reverse-transparent' : 'simrayu-horizontal-color';
  return <img src={`${base}/brand/${file}.svg`} alt="SIMrayu" width={Math.max(width, 120)} height={Math.round(Math.max(width, 120) * 0.2683)} className={className} />;
}
export const Mark = ({ reverse, size = 32 }: { reverse?: boolean; size?: number }) => <img src={`${base}/brand/simrayu-icon-${reverse ? 'reverse' : 'color'}.svg`} alt="" width={size} height={Math.round(size * 0.889)} />;

export const Flag = ({ code, size = 28, className }: { code: string; size?: number; className?: string }) => (
  <span aria-hidden className={cx(`fi fi-${code}`, 'shrink-0 rounded-[4px] shadow-[0_0_0_1px_rgb(15_42_30/0.12)]', className)} style={{ width: size, height: size * 0.75, lineHeight: `${size * 0.75}px`, backgroundSize: 'cover' }} />
);

/** "Soft waves" motif. Decorative, and never placed behind small text. */
export function Waves({ className, tone = 'light', seed = 0 }: { className?: string; tone?: 'light' | 'dark'; seed?: number }) {
  const s = (n: number) => Math.sin(seed * 1.7 + n) * 22;
  const wave = (y: number, k: number) => `M0 ${y + s(k)} C 220 ${y - 50 + s(k + 1)}, 420 ${y + 55 + s(k + 2)}, 700 ${y - 5 + s(k + 3)} S 1080 ${y - 80 + s(k + 4)}, 1200 ${y - 50 + s(k + 5)} V 260 H0Z`;
  const fills = tone === 'dark' ? ['#005f35', '#01924f', '#6dc863'] : ['#cbecdc', '#6dc863', '#01924f'];
  return <svg aria-hidden viewBox="0 0 1200 240" preserveAspectRatio="none" className={cx('block w-full', className)}>{fills.map((f, i) => <path key={f} d={wave(110 + i * 45, i * 2)} fill={f} opacity={tone === 'dark' && i === 0 ? 0.8 : 1} />)}</svg>;
}

/** "Rising bars" motif used as a progress cue. */
export function BarSteps({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="flex items-end gap-2 sm:gap-3" aria-label="Progress">
      {steps.map((s, i) => (
        <li key={s} aria-current={i === current ? 'step' : undefined} className="flex flex-col items-start gap-2">
          <span className={cx('w-12 rounded-[4px] sm:w-20', i < current ? 'bg-forest' : i === current ? 'bg-emerald' : 'bg-mint')} style={{ height: 10 + i * 8 }} />
          <span className={cx('text-[13px]', i === current ? 'font-semibold text-pine' : 'text-muted')}>{s}{i < current && <span className="sr-only"> (done)</span>}</span>
        </li>
      ))}
    </ol>
  );
}

export function PrototypeBar({ children = 'Prototype. Plans, prices and orders are samples. Nothing is sold or charged.' }: { children?: string }) {
  return <aside aria-label="Prototype notice" className="bg-lime px-4 py-2 text-center text-[13px] font-semibold text-pine">{children}</aside>;
}
