'use client';
import Link from 'next/link';
import { useId, useState } from 'react';
import { Globe2 } from 'lucide-react';
import { countryByCode, devices, fromPrice, type Destination, type Device, type Plan } from '@simrayu/mock-data';
import { Button, Flag, cx } from './kit';
import { useStore } from '@/lib/store';

export function DestinationIcon({ d, size = 36 }: { d: Destination; size?: number }) {
  if (d.code) return <Flag code={d.code} size={size} />;
  return <span aria-hidden className="grid shrink-0 place-items-center rounded-[4px] bg-pine text-lime" style={{ width: size, height: size * 0.75 }}><Globe2 size={size * 0.5} /></span>;
}
export const yesNo = (v: boolean | null) => (v === null ? 'Not confirmed' : v ? 'Yes' : 'No');
export const activation = (p: Plan) => (p.activation === 'first-use' ? 'When you first connect abroad' : 'When you install it');
export const CoverageFlags = ({ d }: { d: Destination }) => <ul className="flex flex-wrap gap-x-6 gap-y-3">{(d.covers ?? [d.code!]).map((c) => <li key={c} className="flex items-center gap-2.5 text-lg"><Flag code={c} size={26} />{countryByCode(c)?.name}</li>)}</ul>;
/** One place on one line: flag, name, lowest price. */
export function PlaceRow({ d }: { d: Destination }) {
  const { money } = useStore();
  return <Link href={`/destinations/${d.slug}`} className="flex min-h-13 items-center gap-3 border-b border-mint px-1 hover:bg-mint"><DestinationIcon d={d} size={28} /><span className="flex-1 font-display text-lg leading-tight font-semibold text-pine">{d.name}{d.covers && <span className="block font-sans text-sm font-normal text-muted">{d.covers.length} countries</span>}</span><span className="tnum text-[15px] whitespace-nowrap text-muted">from {money(fromPrice(d.slug))}</span></Link>;
}
/** Data left, as ten small bars. */
export function DataLeft({ left, total }: { left: number; total: number }) {
  const on = Math.ceil((left / total) * 10);
  return <div role="meter" aria-label="Data left" aria-valuemin={0} aria-valuemax={total} aria-valuenow={left} aria-valuetext={`${left} of ${total} GB`} className="flex h-16 items-end gap-1.5">{Array.from({ length: 10 }, (_, i) => <span key={i} className={cx('flex-1 rounded-[4px]', i < on ? 'bg-emerald' : 'bg-mint')} style={{ height: `${25 + i * 8.3}%` }} />)}</div>;
}

/** Type the phone, get the answer. One field instead of a form. */
export function DeviceCheck({ dark }: { dark?: boolean }) {
  const [q, setQ] = useState('');
  const [device, setDevice] = useState<Device | null>(null);
  const [china, setChina] = useState(false);
  const id = useId();
  const found = q.trim() && !device ? devices.filter((d) => `${d.brand} ${d.model}`.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 5) : [];
  const result = !device ? null : device.support === 'yes' && device.brand === 'Apple' && china ? 'check' : device.support;
  return (
    <div>
      <label htmlFor={id} className="mb-2 block font-semibold">Type your phone’s name</label>
      <input id={id} value={q} autoComplete="off" placeholder="For example, Galaxy S24" onChange={(e) => { setQ(e.target.value); setDevice(null); setChina(false); }} className="min-h-14 w-full rounded-card border-2 border-forest bg-white px-4 text-xl text-ink placeholder:text-muted" />
      {q.trim() && !device && <ul className="mt-2 overflow-hidden rounded-card border border-mint bg-white text-ink">{found.map((d) => <li key={d.model}><button type="button" className="min-h-12 w-full px-4 text-left hover:bg-mint" onClick={() => { setDevice(d); setQ(`${d.brand} ${d.model}`); }}>{d.brand} {d.model}</button></li>)}{!found.length && <li className="px-4 py-3">Not on our sample list. Dial *#06# to check: an EID number means your phone has eSIM.</li>}</ul>}
      <div aria-live="polite">{device && <div className={cx('mt-4 rounded-card p-5', result === 'yes' ? 'bg-mint text-pine' : result === 'no' ? 'bg-danger-soft text-ink' : 'bg-warning-soft text-ink')}>
        <p className="font-display text-2xl font-bold">{result === 'yes' ? `Yes, the ${device.model} supports eSIM` : result === 'no' ? `The ${device.model} has no eSIM` : `We can’t confirm the ${device.model}`}</p>
        <p className="mt-1.5">{result === 'yes' ? 'It must also be free of a carrier lock. On iPhone, open Settings, General, About and look for “No SIM restrictions”.' : result === 'no' ? 'A plan will not work on this phone. You can still buy one for a different phone.' : `${device.note ?? 'It depends on where it was sold.'} Dial *#06# on the phone. If you see an EID number, it has eSIM.`}</p>
        {device.brand === 'Apple' && device.support === 'yes' && <Button size="sm" className="mt-3" variant="lime" onClick={() => setChina(!china)}>{china ? 'It was bought somewhere else' : 'It was bought in China, Hong Kong or Macao'}</Button>}
      </div>}</div>
      {!device && !q.trim() && <p className={cx('mt-3', dark ? 'text-mint' : 'text-muted')}>We’ll tell you if it can use an eSIM.</p>}
    </div>
  );
}
