import { cx } from './kit';
/** Data left, as ten rising bars. */
export function DataLeft({ left, total }: { left: number; total: number }) {
  const on = Math.ceil((left / total) * 10);
  return <div role="meter" aria-label="Data left" aria-valuemin={0} aria-valuemax={total} aria-valuenow={left} aria-valuetext={`${left} of ${total} GB`} className="mt-3 flex h-14 items-end gap-1.5">{Array.from({ length: 10 }, (_, i) => <span key={i} className={cx('flex-1 rounded-[4px]', i < on ? 'bg-emerald' : 'bg-pebble')} style={{ height: `${25 + i * 8.3}%` }} />)}</div>;
}
