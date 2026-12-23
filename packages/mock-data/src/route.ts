import { countryByCode, destinationBySlug, destinations, planById, type Destination, type Plan } from './catalogue.ts';
import type { Price } from './pricing.ts';

/** Sizes sold for every place, so options can be compared like for like. */
export const routeSizes = [{ gb: 1, days: 7 }, { gb: 3, days: 15 }, { gb: 5, days: 30 }, { gb: 10, days: 30 }, { gb: 20, days: 30 }] as const;
export type RouteSize = (typeof routeSizes)[number]['gb'];
const planOfSize = (slug: string, gb: RouteSize): Plan => planById(`${slug}-${gb}gb-${routeSizes.find((s) => s.gb === gb)!.days}d`)!;

export interface RouteOptions {
  /** Plans that cover every stop with one eSIM, cheapest first. */
  one: { place: Destination; plan: Plan }[];
  /** One plan per stop. Each has the full data size, so together they hold more data than a shared plan. */
  each: { place: Destination; plan: Plan }[];
  eachTotal: Price;
  /** Stops that no multi-country plan includes. Empty when the stops are covered, just never together. */
  uncovered: Destination[];
}
/** Ways to cover a trip with several country stops. */
export function routeOptions(slugs: string[], gb: RouteSize): RouteOptions {
  const stops = slugs.map((s) => destinationBySlug(s)!);
  const wide = destinations.filter((d) => d.covers);
  const one = wide.filter((w) => stops.every((s) => w.covers!.includes(s.code!))).map((place) => ({ place, plan: planOfSize(place.slug, gb) })).sort((a, b) => a.plan.price.USD - b.plan.price.USD);
  const each = stops.map((place) => ({ place, plan: planOfSize(place.slug, gb) }));
  const eachTotal = each.reduce((t, { plan }) => ({ NPR: t.NPR + plan.price.NPR, USD: t.USD + plan.price.USD }), { NPR: 0, USD: 0 });
  return { one, each, eachTotal, uncovered: stops.filter((s) => !wide.some((w) => w.covers!.includes(s.code!))) };
}

/** Matches by name. A country also brings up the multi-country plans that include it. */
export function searchPlaces(q: string): Destination[] {
  const t = q.trim().toLowerCase();
  if (!t) return [];
  const starts = (d: Destination) => Number(d.name.toLowerCase().startsWith(t));
  const direct = destinations.filter((d) => d.name.toLowerCase().includes(t)).sort((a, b) => starts(b) - starts(a) || a.name.localeCompare(b.name));
  return [...direct, ...destinations.filter((d) => !direct.includes(d) && d.covers?.some((c) => direct.includes(countryByCode(c)!)))];
}
