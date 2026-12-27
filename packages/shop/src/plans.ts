// Places, plans and the trip suggestion. The data comes from the API; nothing here is sample data.
import type { ApiPlace, ApiPlan, Currency, Price } from './api.ts';
export type { ApiCountry, ApiPlace, ApiPlacePage, ApiPlan, Currency, Device, Price } from './api.ts';
export interface Country { slug: string; name: string; code: string }
export interface Place { slug: string; name: string; kind: 'country' | 'region' | 'global'; code?: string; note: string; tags: string[]; popular: number | null; covers?: Country[]; from: Price | null }
export interface Plan {
  id: string; name: string; place: { slug: string; name: string; code?: string }; dataGb: number | null; days: number; voiceMin: number | null; sms: number | null;
  network: string; has5g: boolean | null; hotspot: boolean | null; topUp: boolean | null; activation: string | null; fairUse: string | null; price: Price;
}

// ── From the API's shapes to ours ──
/** The list of places and the page of one place send slightly different things. */
type SentPlace = Pick<ApiPlace, 'slug' | 'name' | 'kind' | 'iso2' | 'note' | 'tags' | 'covers'> & Partial<Pick<ApiPlace, 'popular' | 'fromPrice'>>;
export const toPlace = (d: SentPlace): Place => ({
  slug: d.slug, name: d.name, kind: d.kind, code: d.iso2 ?? undefined, note: d.note, tags: d.tags, popular: d.popular ?? null, from: d.fromPrice ?? null,
  covers: d.kind === 'country' ? undefined : d.covers.map((c) => ({ slug: c.slug, name: c.name, code: c.iso2! })),
});
export const gb = (mb: number) => Math.round((mb / 1024) * 10) / 10;
export const toPlan = (p: Omit<ApiPlan, 'id' | 'kind' | 'featured' | 'price'> & { price?: Price }): Plan => ({
  id: p.slug, name: p.title, place: { slug: p.destination.slug, name: p.destination.name, code: p.destination.iso2 ?? undefined }, dataGb: p.unlimited || p.dataMb === null ? null : gb(p.dataMb), days: p.days,
  voiceMin: p.voiceMinutes, sms: p.sms, network: p.network ?? 'Not confirmed', has5g: p.has5g, hotspot: p.hotspot, topUp: p.rechargeable, activation: p.activation, fairUse: p.fairUse, price: p.price ?? { NPR: 0, USD: 0 },
});

// ── Words and sums ──
export function formatMoney(minor: number, currency: Currency): string {
  const digits = currency === 'NPR' && minor % 100 === 0 ? 0 : 2;
  return `${currency} ${(minor / 100).toLocaleString(currency === 'NPR' ? 'en-IN' : 'en-US', { minimumFractionDigits: digits, maximumFractionDigits: 2 })}`;
}
export const planTitle = (p: Pick<Plan, 'dataGb'>) => (p.dataGb === null ? 'Unlimited' : `${p.dataGb} GB`);
export const longest = (plans: Plan[]) => Math.max(...plans.map((p) => p.days));

/** The place the planner opens on. */
export const firstStop = (places: Place[]) => (places.find((p) => p.slug === 'thailand') ?? places[0])?.slug ?? '';

/** Matches by name. A country also brings up the multi-country plans that include it. */
export function searchPlaces(places: Place[], q: string): Place[] {
  const t = q.trim().toLowerCase();
  if (!t) return [];
  const starts = (d: Place) => Number(d.name.toLowerCase().startsWith(t));
  const direct = places.filter((d) => d.name.toLowerCase().includes(t)).sort((a, b) => starts(b) - starts(a) || a.name.localeCompare(b.name));
  return [...direct, ...places.filter((d) => !direct.includes(d) && d.covers?.some((c) => c.name.toLowerCase().includes(t)))];
}

// Rough daily use in GB. Our own estimates, to be checked against real usage before launch.
export const uses = [
  { id: 'light', label: 'maps and messages', perDay: 0.3 },
  { id: 'social', label: 'social and browsing', perDay: 0.6 },
  { id: 'video', label: 'video and video calls', perDay: 1.2 },
] as const;
export const lengths = [{ days: 3, label: 'a weekend' }, { days: 7, label: 'a week' }, { days: 14, label: 'two weeks' }, { days: 30, label: 'a month' }, { days: 60, label: 'longer' }] as const;
export type UseId = (typeof uses)[number]['id'];
export interface Suggestion { plan: Plan; needGb: number; short: 'data' | 'days' | null }
/** Cheapest plan that covers the whole trip. If none does, the largest that lasts longest, with the reason it falls short. Needs at least one plan. */
export function suggest(plans: Plan[], days: number, use: UseId): Suggestion {
  const data = plans.filter((p) => p.voiceMin === null), list = data.length ? data : plans, max = longest(list), covered = Math.min(days, max);
  const needGb = Math.round(uses.find((u) => u.id === use)!.perDay * covered * 10) / 10;
  const lasts = list.filter((p) => p.days >= covered), fits = lasts.filter((p) => (p.dataGb ?? Infinity) >= needGb).sort((a, b) => a.price.USD - b.price.USD);
  const plan = fits[0] ?? [...lasts].sort((a, b) => size(b) - size(a) || a.price.USD - b.price.USD)[0]!;
  return { plan, needGb, short: days > max ? 'days' : fits.length ? null : 'data' };
}
const size = (p: Plan) => p.dataGb ?? Number.MAX_VALUE;
/** Least data first and unlimited last, then the shortest first. */
export const bySize = (a: Plan, b: Plan) => size(a) - size(b) || a.days - b.days;
/** One plan for each amount of data: the cheapest that lasts the trip, or that lasts as long as we sell. `keep` is always in the list, in place of the one we would show for its size. */
export function plansForTrip(plans: Plan[], days: number, keep?: string): Plan[] {
  const data = plans.filter((p) => p.voiceMin === null), covered = Math.min(days, longest(data)), out = new Map<number | null, Plan>();
  for (const p of data.filter((x) => x.days >= covered).sort((a, b) => a.price.USD - b.price.USD)) if (!out.has(p.dataGb)) out.set(p.dataGb, p);
  const kept = data.find((p) => p.id === keep);
  if (kept) out.set(kept.dataGb, kept);
  return [...out.values()].sort(bySize);
}

// ── The trip ──
export interface Trip { slug: string; days: number; use: UseId }
export const lengthText = (days: number) => (days > 30 ? 'more than a month' : lengths.find((l) => l.days === days)!.label);
/** Says plainly how the chosen plan compares with the trip. */
export function verdict(p: Plan, plans: Plan[], trip: Trip, needGb: number, short: 'data' | 'days' | null) {
  const what = uses.find((u) => u.id === trip.use)!.label, span = trip.days > 30 ? 'A month' : lengthText(trip.days).replace(/^./, (c) => c.toUpperCase());
  const est = `${span} of ${what} takes about ${needGb} GB, by our estimate.`;
  const max = longest(plans);
  if (p.days < Math.min(trip.days, max)) return `This plan ends after ${p.days} days, before your trip does.`;
  if (trip.days > max) return `${est} Plans last up to ${max} days, so you’d need another one after that.`;
  if (p.dataGb !== null && p.dataGb < needGb) return short === 'data' ? `${est} No plan this long is that big, so save video for Wi-Fi.` : `${est} This plan is smaller than that.`;
  return p.dataGb === null ? `${est} This plan has no data limit, but speed can drop after heavy use.` : `${est} This plan covers it.`;
}

// ── Words about a plan ──
export const activation = (p: Pick<Plan, 'activation'>) => (p.activation === 'first-use' ? 'When you first connect abroad' : p.activation === 'installation' ? 'When you install it' : 'Not confirmed');
export const yesNo = (v: boolean | null) => (v === null ? 'Not confirmed' : v ? 'Yes' : 'No');
export const planFacts = (p: Plan): [string, string][] => [['Network', `${p.network}, ${p.has5g ? '4G, and 5G where available' : '4G'}`], ['Days start', activation(p)], ['Calls and texts', p.voiceMin === null ? 'Data only' : `${p.voiceMin} minutes, ${p.sms ?? 0} texts`], ['Hotspot', yesNo(p.hotspot)], ['Add data later', yesNo(p.topUp)], ...(p.fairUse ? [['Fair use', p.fairUse] as [string, string]] : [])];
export const perGb = (p: Pick<Plan, 'dataGb' | 'price'>): Price | null => (p.dataGb ? { NPR: Math.round(p.price.NPR / p.dataGb / 100) * 100, USD: Math.round(p.price.USD / p.dataGb) } : null);

// ── Lists of places ──
export const popularOf = (places: Place[]) => places.filter((d) => d.kind === 'country' && d.popular).sort((a, b) => a.popular! - b.popular!);
export const wideOf = (places: Place[]) => places.filter((d) => d.kind !== 'country');
