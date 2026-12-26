'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useId, useMemo, useState } from 'react';
import { ArrowRight, Check as Tick, Globe2, Minus, Search } from 'lucide-react';
import { Button, ButtonLink, Card, Flag, Mark, cx, useToast } from '@simrayu/ui';
import { countryByCode, destinations, deviceBrands, devices, fromPrice, planTitle, type Destination, type Plan } from '@simrayu/mock-data';
import { useStore } from '@/lib/store';

export function DestinationIcon({ d, size = 36 }: { d: Destination; size?: number }) {
  if (d.code) return <Flag code={d.code} size={size} />;
  return <span aria-hidden className="grid shrink-0 place-items-center rounded-[6px] bg-pine text-lime" style={{ width: size, height: size * 0.75 }}><Globe2 size={size * 0.5} /></span>;
}
export const From = ({ slug, className }: { slug: string; className?: string }) => { const { money } = useStore(); return <span className={cx('tnum whitespace-nowrap', className)}>from {money(fromPrice(slug))}</span>; };

export function DestinationSearch({ big }: { big?: boolean }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const id = useId();
  const router = useRouter();
  const hits = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return destinations.filter((d) => d.kind === 'country' && d.popular).slice(0, 6);
    const direct = destinations.filter((d) => d.name.toLowerCase().includes(t) || d.code === t).sort((a, b) => Number(b.name.toLowerCase().startsWith(t)) - Number(a.name.toLowerCase().startsWith(t)));
    const codes = direct.map((d) => d.code).filter(Boolean);
    return [...direct, ...destinations.filter((d) => !direct.includes(d) && d.covers?.some((c) => codes.includes(c)))].slice(0, 7);
  }, [q]);
  const go = (d?: Destination) => { if (d) { setOpen(false); router.push(`/destinations/${d.slug}`); } };
  return (
    <form role="search" className="relative" onSubmit={(e) => { e.preventDefault(); go(hits[at]); }} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <div className={cx('flex items-center gap-2 rounded-full bg-white pl-5 text-ink', big ? 'p-2 shadow-lg' : 'border border-forest/35 p-1')}>
        <Search size={20} className="shrink-0 text-forest" aria-hidden />
        <input role="combobox" aria-label="Where are you going?" aria-expanded={open} aria-controls={id} aria-autocomplete="list" aria-activedescendant={open && hits[at] ? `${id}-${at}` : undefined} autoComplete="off" placeholder="Where are you going?" value={q}
          onChange={(e) => { setQ(e.target.value); setAt(0); setOpen(true); }} onFocus={() => setOpen(true)} onClick={() => setOpen(true)}
          onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setAt((at + 1) % Math.max(1, hits.length)); } else if (e.key === 'ArrowUp') { e.preventDefault(); setAt((at - 1 + hits.length) % Math.max(1, hits.length)); } else if (e.key === 'Escape') setOpen(false); }}
          className="min-w-0 flex-1 bg-transparent py-2 text-[17px] outline-none placeholder:text-muted" />
        <Button size={big ? 'lg' : 'md'} type="submit" className="max-sm:px-5">Search</Button>
      </div>
      {open && (
        <div className="absolute inset-x-0 top-full z-20 mt-2 overflow-hidden rounded-card border border-mint bg-white p-2 text-ink shadow-xl">
          {!q.trim() && <p className="px-3 pt-1.5 pb-1 text-sm text-muted">Popular from Nepal</p>}
          <ul id={id} role="listbox" aria-label="Destinations">{hits.map((d, i) => <li key={d.slug} id={`${id}-${i}`} role="option" aria-selected={i === at} onMouseEnter={() => setAt(i)} onMouseDown={(e) => { e.preventDefault(); go(d); }} className={cx('flex min-h-12 cursor-pointer items-center gap-3 rounded-[10px] px-3', i === at && 'bg-mist')}><DestinationIcon d={d} size={28} /><span className="flex-1 font-medium">{d.name}{d.covers && <span className="font-normal text-muted">, {d.covers.length} countries</span>}</span><From slug={d.slug} className="text-sm text-muted" /></li>)}</ul>
          {!hits.length && <p className="px-3 py-4 text-muted">No match for “{q}”. Check the spelling, or look at the global plans.</p>}
        </div>
      )}
    </form>
  );
}

export function DestinationCard({ d }: { d: Destination }) {
  return (
    <Link href={`/destinations/${d.slug}`} className="group flex items-center gap-4 rounded-card border border-mint bg-white p-4 transition-colors hover:border-forest">
      <DestinationIcon d={d} size={44} />
      <span className="min-w-0 flex-1"><span className="block font-display text-lg leading-tight font-semibold text-pine">{d.name}</span><From slug={d.slug} className="text-[15px] text-muted" /></span>
      <ArrowRight size={18} aria-hidden className="text-forest transition-transform group-hover:translate-x-1" />
    </Link>
  );
}
export function RegionCard({ d }: { d: Destination }) {
  return (
    <Link href={`/destinations/${d.slug}`} className="group flex flex-col justify-between gap-8 rounded-card border border-mint bg-white p-6 transition-colors hover:border-forest">
      <div><h3 className="text-2xl">{d.name}</h3><p className="mt-1 text-muted">{d.note}</p></div>
      <div className="flex items-end justify-between gap-3"><span className="flex flex-wrap gap-1.5">{d.covers!.slice(0, 5).map((c) => <Flag key={c} code={c} size={24} />)}{d.covers!.length > 5 && <span className="text-sm text-muted">+{d.covers!.length - 5}</span>}</span><From slug={d.slug} className="font-semibold text-forest" /></div>
    </Link>
  );
}

/** Data size shown with the brand's rising bars. */
export function DataBars({ gb }: { gb: number | null }) {
  const level = gb === null || gb >= 20 ? 4 : gb >= 10 ? 3 : gb >= 5 ? 2 : 1;
  return <span aria-hidden className="flex items-end gap-1">{[10, 16, 22, 28].map((h, i) => <span key={h} className={cx('w-2 rounded-[2px]', i < level ? 'bg-emerald' : 'bg-mint')} style={{ height: h }} />)}</span>;
}
export const yesNo = (v: boolean | null) => (v === null ? 'Not confirmed' : v ? 'Yes' : 'No');
export const activation = (p: Plan) => (p.activation === 'first-use' ? 'When you first connect abroad' : 'When you install it');

export function PlanCard({ plan, showPlace }: { plan: Plan; showPlace?: boolean }) {
  const { money, compare, toggleCompare } = useStore();
  const toast = useToast();
  const d = destinations.find((x) => x.slug === plan.destination)!;
  const on = compare.includes(plan.id);
  return (
    <Card as="article" className="flex flex-col p-5">
      {showPlace && <p className="mb-4 flex items-center gap-2 font-semibold text-pine"><DestinationIcon d={d} size={24} />{d.name}</p>}
      <div className="flex items-start justify-between gap-3">
        <div><h3 className="text-[28px] leading-none"><Link href={`/plans/${plan.id}`} className="hover:underline">{planTitle(plan)}{showPlace && <span className="sr-only"> for {d.name}</span>}</Link></h3><p className="mt-1.5 text-muted">for {plan.days} days</p></div>
        <DataBars gb={plan.dataGb} />
      </div>
      <ul className="mt-4 flex-1 space-y-1.5 text-[15px]">
        <li className="flex gap-2"><Tick size={18} className="mt-0.5 shrink-0 text-emerald" aria-hidden />{plan.network}, {plan.tech}</li>
        {plan.voiceMin !== null && <li className="flex gap-2"><Tick size={18} className="mt-0.5 shrink-0 text-emerald" aria-hidden />{plan.voiceMin} minutes and {plan.sms} texts</li>}
        <li className="flex gap-2">{plan.topUp ? <Tick size={18} className="mt-0.5 shrink-0 text-emerald" aria-hidden /> : <Minus size={18} className="mt-0.5 shrink-0 text-muted" aria-hidden />}{plan.topUp ? 'You can add more data' : 'No top-ups'}</li>
        {plan.fairUse && <li className="text-sm text-warning">{plan.fairUse}</li>}
      </ul>
      <p className="tnum mt-5 font-display text-2xl font-bold text-pine">{money(plan.price)}</p>
      <div className="mt-3 flex items-center justify-between gap-2">
        <ButtonLink href={`/plans/${plan.id}`} className="flex-1" aria-label={`Choose ${plan.name}, ${plan.days} days`}>Choose</ButtonLink>
        <label className="flex min-h-11 cursor-pointer items-center gap-2 px-2 text-sm font-semibold text-forest"><input type="checkbox" className="size-5 accent-forest" checked={on} aria-label={`Compare ${plan.name}, ${plan.days} days`} onChange={() => { if (!toggleCompare(plan.id)) toast('You can compare three plans at a time'); }} />Compare</label>
      </div>
    </Card>
  );
}
export function CompareBar() {
  const { compare, clearCompare } = useStore();
  if (!compare.length) return null;
  return <div className="on-dark sticky bottom-4 z-30 mx-auto mt-8 flex max-w-lg items-center justify-between gap-3 rounded-full bg-pine py-2 pr-2 pl-6 text-white shadow-xl"><span className="text-[15px] font-semibold">{compare.length} of 3 plans</span><span className="flex gap-1"><Button variant="quiet" className="text-mint! hover:bg-white/10!" onClick={clearCompare}>Clear</Button><ButtonLink href="/compare" variant="lime">Compare</ButtonLink></span></div>;
}

export function DeviceCheck({ heading = true }: { heading?: boolean }) {
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [bought, setBought] = useState('');
  const [q, setQ] = useState('');
  const device = devices.find((d) => d.model === model);
  const found = q.trim() ? devices.filter((d) => `${d.brand} ${d.model}`.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 5) : [];
  const chinaPhone = device?.support === 'yes' && device.brand === 'Apple' && bought === 'cn';
  const result = !device ? null : chinaPhone || device.support === 'check' ? 'check' : device.support;
  const sel = 'min-h-12 w-full rounded-[10px] border border-forest/35 bg-white px-3 text-base';
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="space-y-4">
        {heading && <div><h2 className="text-3xl">Will it work on your phone?</h2><p className="mt-2 text-muted">Check before you pay. It takes a few seconds.</p></div>}
        <div className="relative"><label className="mb-1.5 block text-sm font-semibold text-pine" htmlFor="dev-q">Search your phone</label><input id="dev-q" className={sel} placeholder="For example, Galaxy S24" value={q} onChange={(e) => setQ(e.target.value)} />
          {q.trim() && <ul className="mt-2 overflow-hidden rounded-[10px] border border-mint bg-white">{found.map((d) => <li key={d.model}><button type="button" className="min-h-11 w-full px-3 text-left hover:bg-mist" onClick={() => { setBrand(d.brand); setModel(d.model); setQ(''); }}>{d.brand} {d.model}</button></li>)}{!found.length && <li className="px-3 py-3 text-muted">Not on our sample list. Dial *#06# to check: an EID number means your phone has eSIM.</li>}</ul>}</div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label><span className="mb-1.5 block text-sm font-semibold text-pine">Maker</span><select className={sel} value={brand} onChange={(e) => { setBrand(e.target.value); setModel(''); }}><option value="">Choose</option>{deviceBrands.map((b) => <option key={b}>{b}</option>)}</select></label>
          <label><span className="mb-1.5 block text-sm font-semibold text-pine">Model</span><select className={sel} value={model} disabled={!brand} onChange={(e) => setModel(e.target.value)}><option value="">Choose</option>{devices.filter((d) => d.brand === brand).map((d) => <option key={d.model}>{d.model}</option>)}</select></label>
        </div>
        <label className="block"><span className="mb-1.5 block text-sm font-semibold text-pine">Where was it bought?</span><select className={sel} value={bought} onChange={(e) => setBought(e.target.value)}><option value="">Not sure</option><option value="np">Nepal</option><option value="cn">China, Hong Kong or Macao</option><option value="other">Somewhere else</option></select></label>
      </div>
      <div aria-live="polite" className={cx('flex min-h-64 flex-col justify-center rounded-card p-7', result === 'yes' ? 'on-dark bg-forest text-white' : result === 'no' ? 'bg-danger-soft' : result === 'check' ? 'bg-warning-soft' : 'bg-mint/60')}>
        {!result && <><Mark size={52} /><p className="mt-4 max-w-xs text-lg text-pine">Pick your phone and the answer appears here.</p></>}
        {result === 'yes' && <><h3 className="text-2xl">Yes, the {model} supports eSIM</h3><p className="mt-2">One more thing: it must not be locked to a carrier. On iPhone, open Settings, General, About. “No SIM restrictions” means you are ready.</p></>}
        {result === 'no' && <><h3 className="text-2xl">The {model} has no eSIM</h3><p className="mt-2">A plan will not work on this phone. You can still buy one for a different phone.</p></>}
        {result === 'check' && <><h3 className="text-2xl">We can’t confirm the {model}</h3><p className="mt-2">{device?.note} Dial *#06# on the phone. If you see an EID number, it has eSIM.</p></>}
      </div>
    </div>
  );
}
export const CoverageFlags = ({ d }: { d: Destination }) => <ul className="flex flex-wrap gap-x-5 gap-y-2.5">{(d.covers ?? [d.code!]).map((c) => <li key={c} className="flex items-center gap-2 text-[15px]"><Flag code={c} size={24} />{countryByCode(c)?.name}</li>)}</ul>;
