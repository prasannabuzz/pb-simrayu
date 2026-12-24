// Places, plans and the trip suggestion. The data comes from the API; nothing here is sample data.
export type Currency = 'NPR' | 'USD';
/** Whole numbers of paisa and cents. */
export type Price = Record<Currency, number>;
export interface Country { slug: string; name: string; code: string }
export interface Place { slug: string; name: string; kind: 'country' | 'region' | 'global'; code?: string; note: string; tags: string[]; popular: number | null; covers?: Country[]; from: Price | null }
export interface Plan {
  id: string; name: string; place: { slug: string; name: string; code?: string }; dataGb: number | null; days: number; voiceMin: number | null; sms: number | null;
  network: string; has5g: boolean | null; hotspot: boolean | null; topUp: boolean | null; activation: string | null; fairUse: string | null; price: Price;
}
export interface Device { brand: string; model: string; support: 'yes' | 'no' | 'check'; note: string | null }

// ── What the API sends ──
export interface ApiCountry { slug: string; name: string; iso2: string | null }
export interface ApiPlace { slug: string; name: string; kind: Place['kind']; iso2: string | null; note: string; tags: string[]; popular?: number | null; covers: ApiCountry[]; fromPrice?: Price | null }
export interface ApiPlan {
  slug: string; title: string; destination: { slug: string; name: string; kind: string; iso2: string | null }; dataMb: number | null; unlimited: boolean; days: number; voiceMinutes: number | null; sms: number | null;
  network: string | null; has5g: boolean | null; hotspot: boolean | null; rechargeable: boolean | null; activation: string | null; fairUse: string | null; price?: Price;
}
export const toPlace = (d: ApiPlace): Place => ({
  slug: d.slug, name: d.name, kind: d.kind, code: d.iso2 ?? undefined, note: d.note, tags: d.tags, popular: d.popular ?? null, from: d.fromPrice ?? null,
  covers: d.kind === 'country' ? undefined : d.covers.map((c) => ({ slug: c.slug, name: c.name, code: c.iso2! })),
});
export const gb = (mb: number) => Math.round((mb / 1024) * 10) / 10;
export const toPlan = (p: ApiPlan): Plan => ({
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
  const plan = fits[0] ?? [...lasts].sort((a, b) => (b.dataGb ?? Infinity) - (a.dataGb ?? Infinity))[0]!;
  return { plan, needGb, short: days > max ? 'days' : fits.length ? null : 'data' };
}
