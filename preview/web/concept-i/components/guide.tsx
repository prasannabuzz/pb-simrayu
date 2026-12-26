'use client';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { destinationBySlug, destinations, lengths, planTitle, plansFor, suggest, uses, type Plan, type UseId } from '@simrayu/mock-data';
import { ButtonLink, Leaf, cx } from './kit';
import { useStore } from '@/lib/store';

interface Trip { slug: string; days: number; use: UseId }
const Ctx = createContext<{ trip: Trip; setTrip: (t: Partial<Trip>) => void } | null>(null);
/** Remembers the trip while the customer moves between pages. */
export function TripProvider({ children }: { children: ReactNode }) {
  const [trip, set] = useState<Trip>({ slug: 'thailand', days: 7, use: 'light' });
  return <Ctx.Provider value={{ trip, setTrip: (t) => set((x) => ({ ...x, ...t })) }}>{children}</Ctx.Provider>;
}
export const useTrip = () => { const v = useContext(Ctx); if (!v) throw new Error('TripProvider is missing'); return v; };

/** A native select dressed as an underlined word, so it works with any keyboard, phone or screen reader. */
function Word({ label, value, text, end, onChange, children }: { label: string; end?: string; value: string | number; text: string; onChange: (v: string) => void; children: ReactNode }) {
  return (
    <span className="relative inline-block max-w-full rounded-[6px] text-forest decoration-lime hover:bg-mint has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-emerald">
      <span aria-hidden><span className="underline decoration-lime decoration-[0.09em] underline-offset-[0.14em]">{text.split(' ').slice(0, -1).map((w) => w + ' ').join('')}</span><span className="whitespace-nowrap"><span className="underline decoration-lime decoration-[0.09em] underline-offset-[0.14em]">{text.split(' ').at(-1)}</span><ChevronDown className="inline size-[0.55em]" strokeWidth={3} />{end && <span className="text-pine">{end}</span>}</span></span>
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 size-full cursor-pointer text-base opacity-0">{children}</select>
    </span>
  );
}
const lengthText = (days: number) => (days > 30 ? 'more than a month' : lengths.find((l) => l.days === days)!.label);
export const LengthWord = ({ end }: { end?: string }) => { const { trip, setTrip } = useTrip(); return <Word end={end} label="How long" value={trip.days} text={lengthText(trip.days)} onChange={(v) => setTrip({ days: Number(v) })}>{lengths.map((l) => <option key={l.days} value={l.days}>{lengthText(l.days)}</option>)}</Word>; };
export const UseWord = ({ end }: { end?: string }) => { const { trip, setTrip } = useTrip(); return <Word end={end} label="What for" value={trip.use} text={uses.find((u) => u.id === trip.use)!.label} onChange={(v) => setTrip({ use: v as UseId })}>{uses.map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}</Word>; };
export function PlaceWord() {
  const { trip, setTrip } = useTrip();
  const group = (kind: string) => destinations.filter((d) => (kind === 'country' ? d.kind === 'country' : d.kind !== 'country')).sort((a, b) => a.name.localeCompare(b.name)).map((d) => <option key={d.slug} value={d.slug}>{d.name}</option>);
  return <Word label="Where to" value={trip.slug} text={destinationBySlug(trip.slug)!.name} onChange={(slug) => setTrip({ slug })}><optgroup label="Countries">{group('country')}</optgroup><optgroup label="More than one country">{group('wide')}</optgroup></Word>;
}

/** The logo's rising bars as the size picker: taller means more data. */
export function SizeBars({ slug, value, onPick, suggested }: { slug: string; value: string; onPick: (id: string) => void; suggested: string }) {
  const { money, currency } = useStore();
  const all = plansFor(slug), bars = all.filter((p) => p.voiceMin === null), calls = all.find((p) => p.voiceMin !== null);
  const say = (p: Plan) => `${planTitle(p)} for ${p.days} days${p.voiceMin ? ' with calls' : ''}, ${money(p.price)}${p.id === suggested ? ', our pick' : ''}`;
  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">Choose a size</legend>
      <div className="flex items-end gap-1 sm:gap-3">
        {bars.map((p, i) => {
          const on = p.id === value;
          return (
            <label key={p.id} className="group flex min-w-0 flex-1 cursor-pointer flex-col items-center text-center">
              <input type="radio" name={`size-${slug}`} className="peer sr-only" checked={on} onChange={() => onPick(p.id)} aria-label={say(p)} />
              {p.id === suggested && <span aria-hidden className="mb-1.5 flex flex-col items-center gap-1 text-xs font-semibold whitespace-nowrap text-forest sm:text-sm"><Leaf className="h-8 sm:h-11" />Our pick</span>}
              <span aria-hidden className="tnum mb-1.5 text-[13px] font-semibold whitespace-nowrap text-pine sm:text-[15px]"><span className="max-lg:hidden">{currency} </span>{money(p.price).replace(/^\D+/, '')}</span>
              <span aria-hidden style={{ '--n': i } as React.CSSProperties} className={cx('flex h-[calc(var(--n)*30px+70px)] w-full flex-col items-center justify-end rounded-[8px] pb-3 leading-none transition-colors peer-focus-visible:outline-3 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-emerald sm:h-[calc(var(--n)*42px+92px)] sm:rounded-[14px]', on ? 'bg-forest text-white' : 'bg-mint text-pine group-hover:bg-lime')}>
                <span className={cx('font-display font-extrabold', p.dataGb === null ? 'text-2xl sm:text-sm lg:text-base' : 'text-2xl sm:text-4xl')}>{p.dataGb ?? <><span className="sm:hidden">∞</span><span className="max-sm:hidden">Unlimited</span></>}</span>
                {p.dataGb !== null && <span className="mt-1 text-xs font-semibold sm:text-sm">GB</span>}
              </span>
              <span aria-hidden className="mt-2 text-xs text-muted sm:text-sm">{p.days} days</span>
            </label>
          );
        })}
      </div>
      <p className="mt-3 text-sm text-muted lg:hidden">Prices in {currency}. <span className="sm:hidden">∞ means unlimited.</span></p>
      {calls && <label className={cx('mt-5 flex cursor-pointer items-center gap-3 rounded-card p-3.5 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-emerald', calls.id === value ? 'bg-mint' : 'bg-mist hover:bg-mint')}><input type="radio" name={`size-${slug}`} className="size-5 shrink-0 accent-forest" checked={calls.id === value} onChange={() => onPick(calls.id)} aria-label={say(calls)} /><span aria-hidden className="flex flex-1 flex-wrap justify-between gap-x-4"><span>Need calls too? {planTitle(calls)}, {calls.days} days, {calls.voiceMin} minutes and {calls.sms} texts</span><strong className="tnum text-pine">{money(calls.price)}</strong></span></label>}
    </fieldset>
  );
}

/** Says plainly how the chosen plan compares with the trip. */
export function verdict(p: Plan, trip: Trip, needGb: number, short: 'data' | 'days' | null) {
  const what = uses.find((u) => u.id === trip.use)!.label, span = trip.days > 30 ? 'A month' : lengthText(trip.days).replace(/^./, (c) => c.toUpperCase());
  const est = `${span} of ${what} takes about ${needGb} GB, by our estimate.`;
  const longest = Math.max(...plansFor(p.destination).map((x) => x.days));
  if (p.days < Math.min(trip.days, longest)) return `This plan ends after ${p.days} days, before your trip does.`;
  if (trip.days > longest) return `${est} Plans last up to ${longest} days, so you’d need another one after that.`;
  if (p.dataGb !== null && p.dataGb < needGb) return short === 'data' ? `${est} No plan this long is that big, so save video for Wi-Fi.` : `${est} This plan is smaller than that.`;
  return p.dataGb === null ? `${est} This plan has no data limit, but speed can drop after heavy use.` : `${est} This plan covers it.`;
}
export function useSuggestion(slug: string) {
  const { trip } = useTrip();
  const s = suggest(slug, trip.days, trip.use);
  const key = `${slug}/${trip.days}/${trip.use}`;
  const [picked, setPicked] = useState<{ key: string; id: string } | null>(null);
  // A change to the trip brings back our suggestion.
  const id = picked?.key === key ? picked.id : s.plan.id;
  const plan = plansFor(slug).find((p) => p.id === id)!;
  return { plan, suggested: s.plan.id, pick: (x: string) => setPicked({ key, id: x }), why: verdict(plan, { ...trip, slug }, s.needGb, s.short), isPick: id === s.plan.id };
}
/** The trip planner: bars on one side, the chosen plan on the other. On a phone the price and Buy button stay in view while you compare sizes. */
export function Planner({ slug, plan, why, suggested, onPick }: { slug: string; plan: Plan; why: string; suggested: string; onPick: (id: string) => void }) {
  const { money, currency } = useStore();
  return (
    <div className="grid grid-cols-1 xl:grid-cols-[1.35fr_1fr] xl:gap-10">
      <SizeBars slug={slug} value={plan.id} suggested={suggested} onPick={onPick} />
      <div className="contents xl:flex xl:flex-col">
        <div aria-live="polite" className="on-dark mt-8 flex-1 rounded-t-card bg-pine p-4 pt-5 text-white sm:p-8 sm:pb-5 xl:mt-0">
          <p className="font-semibold text-lime">{plan.id === suggested ? 'Our pick for this trip' : 'Your choice'}</p>
          <h2 className="mt-2 text-4xl leading-none sm:text-5xl">{planTitle(plan)}{plan.voiceMin && ' + calls'}</h2>
          <p className="mt-2 text-xl text-mint">for {plan.days} days in {destinationBySlug(slug)!.name}</p>
          <p className="mt-5 max-w-md">{why}</p>
          <p className="mt-4 text-sm text-mint">Tax and fees included.{currency === 'USD' && ' Khalti, eSewa and bank transfer charge in NPR.'}</p>
        </div>
        <div className="on-dark sticky bottom-[calc(60px+env(safe-area-inset-bottom))] z-20 flex items-center justify-between gap-3 rounded-b-card bg-pine px-4 pt-3 pb-4 text-white sm:px-8 md:bottom-0 xl:static xl:pb-8">
          <p className="min-w-0 leading-tight"><span className="block truncate text-[13px] text-mint max-sm:tracking-tight sm:text-sm xl:hidden">{planTitle(plan)}, {plan.days} days</span><strong className="tnum font-display text-xl font-extrabold whitespace-nowrap sm:text-4xl">{money(plan.price)}</strong></p>
          <ButtonLink href={`/checkout/${plan.id}`} variant="lime" size="lg" className="shrink-0 whitespace-nowrap max-sm:px-4! max-sm:text-base!">Buy this eSIM</ButtonLink>
        </div>
      </div>
    </div>
  );
}
