'use client';
import { useId, useState } from 'react';
import { deviceBrands, devices, type Device } from '@simrayu/mock-data';
import { Button, Segmented, cx } from './kit';

/** Pick the maker, then tap the model. Nothing to type, and no spelling to get right. */
export function DeviceCheck() {
  const [brand, setBrand] = useState(deviceBrands[0]);
  const [device, setDevice] = useState<Device | null>(null);
  const [china, setChina] = useState(false);
  const id = useId();
  const result = !device ? null : device.support === 'yes' && device.brand === 'Apple' && china ? 'check' : device.support;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-semibold text-pine">Phone maker</label>
      <select id={id} value={brand} onChange={(e) => { setBrand(e.target.value); setDevice(null); setChina(false); }} className="min-h-12 w-full rounded-[14px] border border-pine/50 bg-white px-3 text-lg text-ink">{deviceBrands.map((b) => <option key={b}>{b}</option>)}</select>
      <div role="group" aria-label="Model" className="mt-4 flex flex-wrap gap-2">{devices.filter((d) => d.brand === brand).map((d) => <button key={d.model} type="button" aria-pressed={device === d} onClick={() => { setDevice(d); setChina(false); }} className={cx('min-h-11 rounded-full border border-pine/50 px-4 font-semibold', device === d ? 'bg-pine text-white' : 'bg-white text-pine hover:bg-mint')}>{d.model}</button>)}</div>
      <div aria-live="polite">{device && <div className={cx('mt-5 rounded-card p-5 text-ink', result === 'yes' ? 'bg-mint' : result === 'no' ? 'bg-danger-soft' : 'bg-warning-soft')}>
        <p className="font-display text-2xl font-bold">{result === 'yes' ? `Yes, the ${device.model} supports eSIM` : result === 'no' ? `The ${device.model} has no eSIM` : `We can’t confirm the ${device.model}`}</p>
        <p className="mt-1.5">{result === 'yes' ? 'It must also be free of a carrier lock. On iPhone, open Settings, General, About and look for “No SIM restrictions”.' : result === 'no' ? 'A plan will not work on this phone. You can still buy one for a different phone.' : `${device.note ?? 'It depends on where it was sold.'} Dial *#06# on the phone. If you see an EID number, it has eSIM.`}</p>
        {device.brand === 'Apple' && device.support === 'yes' && <Button size="sm" variant="secondary" className="mt-3 py-2 leading-tight" onClick={() => setChina(!china)}>{china ? 'It was bought somewhere else' : 'Bought in China, Hong Kong or Macao?'}</Button>}
      </div>}</div>
      <p className="mt-4 text-[15px] text-pine">Phone not here? Dial *#06#. An EID number means it has eSIM.</p>
    </div>
  );
}
