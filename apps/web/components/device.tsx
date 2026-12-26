'use client';
import { useState } from 'react';
import type { Device } from '@/lib/plans';
import { Select } from './dropdown';
import { Mark, cx } from './kit';

const plain = (x: string) => ({ value: x, label: x });
const places = [{ value: '', label: 'Not sure' }, { value: 'np', label: 'Nepal' }, { value: 'cn', label: 'China, Hong Kong or Macao' }, { value: 'other', label: 'Somewhere else' }];
const field = { control: 'min-h-12 rounded-[14px] border-pine/50 px-3.5 text-base', labelClass: '' };

/** Phone check: search for the phone or pick it from lists, and the answer appears beside the form. */
export function DeviceCheck({ devices, heading = false }: { devices: Device[]; heading?: boolean }) {
  const brands = [...new Set(devices.map((d) => d.brand))];
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [bought, setBought] = useState('');
  const [q, setQ] = useState('');
  const device = devices.find((d) => d.model === model);
  const found = q.trim() ? devices.filter((d) => `${d.brand} ${d.model}`.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 5) : [];
  const chinaPhone = device?.support === 'yes' && device.brand === 'Apple' && bought === 'cn';
  const result = !device ? null : chinaPhone || device.support === 'check' ? 'check' : device.support;
  const sel = 'min-h-12 w-full rounded-[14px] border border-pine/50 bg-white px-3 text-base text-ink';
  return (
    <div className="grid gap-6 lg:grid-cols-2 lg:gap-10">
      <div className="space-y-4">
        {heading && <div><h2 className="text-3xl leading-tight sm:text-5xl">Will it work on your phone?</h2><p className="mt-2 text-lg text-muted">Check before you pay. It takes a few seconds.</p></div>}
        <div className="relative"><label className="mb-1.5 block font-semibold text-pine" htmlFor="dev-q">Search your phone</label><input id="dev-q" className={sel} placeholder="For example, Galaxy S24" value={q} onChange={(e) => setQ(e.target.value)} />
          {q.trim() && <ul className="mt-2 rounded-[16px] bg-white p-1.5 shadow-[0_10px_34px_--alpha(var(--color-pine)/22%)]">{found.map((d) => <li key={d.model}><button type="button" className="min-h-11 w-full rounded-[10px] px-3 text-left hover:bg-mint" onClick={() => { setBrand(d.brand); setModel(d.model); setQ(''); }}>{d.brand} {d.model}</button></li>)}{!found.length && <li className="px-3 py-3 text-muted">Not on our list yet. Dial *#06# to check: an EID number means your phone has eSIM.</li>}</ul>}</div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Maker" {...field} value={brand} options={brands.map(plain)} onChange={(b) => { setBrand(b); setModel(''); }} />
          <Select label="Model" {...field} value={model} disabled={!brand} placeholder={brand ? 'Choose' : 'Choose a maker first'} options={devices.filter((d) => d.brand === brand).map((d) => plain(d.model))} onChange={setModel} />
        </div>
        <Select label="Where was it bought?" {...field} value={bought} options={places} onChange={setBought} />
      </div>
      <div aria-live="polite" className={cx('flex min-h-64 flex-col justify-center rounded-card p-6 sm:p-9', result === 'yes' ? 'on-dark bg-good text-white' : result === 'no' ? 'bg-danger-soft' : result === 'check' ? 'bg-warning-soft' : 'bg-panel/60')}>
        {!result && <><Mark size={52} /><p className="mt-4 max-w-xs text-lg text-pine">Pick your phone and the answer appears here.</p></>}
        {result === 'yes' && <><h3 className="text-2xl">Yes, the {model} supports eSIM</h3><p className="mt-2">One more thing: it must not be locked to a carrier. On iPhone, open Settings, General, About. “No SIM restrictions” means you are ready.</p></>}
        {result === 'no' && <><h3 className="text-2xl">The {model} has no eSIM</h3><p className="mt-2">A plan will not work on this phone. You can still buy one for a different phone.</p></>}
        {result === 'check' && <><h3 className="text-2xl">We can’t confirm the {model}</h3><p className="mt-2">{device?.note ?? 'It depends on where it was sold.'} Dial *#06# on the phone. If you see an EID number, it has eSIM.</p></>}
      </div>
    </div>
  );
}
