import { sellingPrice, type Price } from './pricing.ts';

export type DestinationKind = 'country' | 'region' | 'global';
export interface Destination { slug: string; name: string; kind: DestinationKind; code?: string; popular?: number; note: string; covers?: string[]; tags?: string[]; base: number }
export interface Plan {
  id: string; destination: string; name: string; supplier: string; network: string; tech: '4G' | '4G/5G';
  dataGb: number | null; days: number; voiceMin: number | null; sms: number | null;
  hotspot: boolean | null; topUp: boolean; activation: 'first-use' | 'installation'; fairUse: string | null;
  costCents: number; floorCents: number; price: Price; featured?: boolean; sourceId: string;
}

// Destinations are real places. Every plan, network name and price below is invented sample data.
const c = (code: string, name: string, base: number, note: string, popular?: number, tags?: string[]): Destination =>
  ({ slug: name.toLowerCase().replace(/[^a-z]+/g, '-'), name, kind: 'country', code, base, note, popular, tags });

export const destinations: Destination[] = [
  c('in', 'India', 210, 'Pilgrimages, business and family visits across the border.', 1, ['Close to home']),
  c('th', 'Thailand', 190, 'Bangkok streets to island ferries.', 2, ['Holidays']),
  c('ae', 'United Arab Emirates', 230, 'Dubai, Abu Dhabi and everywhere between shifts and stopovers.', 3, ['Work abroad']),
  c('my', 'Malaysia', 200, 'Kuala Lumpur, Penang and Langkawi.', 4, ['Work abroad', 'Holidays']),
  c('jp', 'Japan', 205, 'Trains, translation and finding the right exit.', 5, ['Study', 'Holidays']),
  c('qa', 'Qatar', 240, 'Doha and beyond, from the moment you land.', 6, ['Work abroad']),
  c('sa', 'Saudi Arabia', 245, 'Hajj, Umrah and work trips.', 7, ['Work abroad', 'Pilgrimage']),
  c('sg', 'Singapore', 195, 'Stopovers, study and business.', 8, ['Holidays', 'Study']),
  c('kr', 'South Korea', 200, 'Seoul, Busan and the slow train between.', 9, ['Work abroad', 'Study']),
  c('au', 'Australia', 235, 'Term starts, family visits and long drives.', 10, ['Study']),
  c('gb', 'United Kingdom', 215, 'London to the Highlands.', 11, ['Study']),
  c('us', 'United States', 225, 'Coast to coast, campus to campus.', 12, ['Study']),
  c('cn', 'China', 230, 'Trade fairs, study and sightseeing.', undefined, ['Close to home']),
  c('hk', 'Hong Kong', 205, 'Island, Kowloon and the ferry in between.'),
  c('id', 'Indonesia', 200, 'Bali, Java and beyond.', undefined, ['Holidays']),
  c('vn', 'Vietnam', 185, 'Hanoi to Ho Chi Minh City.', undefined, ['Holidays']),
  c('lk', 'Sri Lanka', 205, 'Tea country and the southern coast.', undefined, ['Close to home', 'Holidays']),
  c('bd', 'Bangladesh', 215, 'Dhaka, Chittagong and business travel.', undefined, ['Close to home']),
  c('bt', 'Bhutan', 290, 'Paro, Thimphu and the high passes.', undefined, ['Close to home']),
  c('mv', 'Maldives', 310, 'Malé and the atolls.', undefined, ['Holidays']),
  c('tr', 'Turkey', 200, 'Istanbul, Cappadocia and the coast.', undefined, ['Holidays']),
  c('fr', 'France', 195, 'Paris and well past it.', undefined, ['Holidays']),
  c('de', 'Germany', 195, 'Study, trade fairs and Christmas markets.', undefined, ['Study']),
  c('ch', 'Switzerland', 210, 'Mountains, for a change.', undefined, ['Holidays']),
  c('ca', 'Canada', 240, 'Families, campuses and wide open roads.', undefined, ['Study']),
  c('kw', 'Kuwait', 245, 'Work trips and transit.', undefined, ['Work abroad']),
  { slug: 'asia', name: 'Asia', kind: 'region', base: 330, note: 'One eSIM for a trip with several stops.', popular: 1, covers: ['in', 'th', 'my', 'sg', 'jp', 'kr', 'hk', 'id', 'vn', 'lk'] },
  { slug: 'gulf', name: 'Gulf', kind: 'region', base: 370, note: 'The Emirates, Qatar, Saudi Arabia and Kuwait on one plan.', popular: 2, covers: ['ae', 'qa', 'sa', 'kw'] },
  { slug: 'europe', name: 'Europe', kind: 'region', base: 310, note: 'Cross borders without changing anything.', popular: 3, covers: ['gb', 'fr', 'de', 'ch', 'tr'] },
  { slug: 'north-america', name: 'North America', kind: 'region', base: 340, note: 'The United States and Canada together.', popular: 4, covers: ['us', 'ca'] },
  { slug: 'global', name: 'Global', kind: 'global', base: 560, note: 'For long trips, crews and people who don’t know where next.', covers: ['in', 'th', 'ae', 'my', 'jp', 'qa', 'sa', 'sg', 'kr', 'au', 'gb', 'us', 'cn', 'hk', 'id', 'vn', 'tr', 'fr', 'de', 'ch', 'ca'] },
];
export const destinationBySlug = (slug: string) => destinations.find((d) => d.slug === slug);
export const countryByCode = (code: string) => destinations.find((d) => d.code === code);

const SHAPES: [gb: number | null, days: number, factor: number, extras?: Partial<Plan>][] = [
  [1, 7, 1], [3, 15, 2.1], [5, 30, 2.9, { featured: true }], [10, 30, 4.8], [20, 30, 7.6],
  [null, 7, 7.2, { topUp: false, fairUse: 'Speed may drop after 3 GB in a day. Resets at midnight.', hotspot: null }],
  [5, 30, 4.4, { voiceMin: 60, sms: 30 }],
];

export const planTitle = (p: Pick<Plan, 'dataGb'>) => (p.dataGb === null ? 'Unlimited' : `${p.dataGb} GB`);

export const plans: Plan[] = destinations.flatMap((d, di) =>
  SHAPES.filter(([, , , x]) => !x?.voiceMin || di % 3 === 0).map(([gb, days, factor, extras]) => {
    const costCents = Math.round(d.base * factor);
    const floorCents = Math.round(costCents * 1.3);
    const id = `${d.slug}-${gb ?? 'unlimited'}${gb ? 'gb' : ''}-${days}d${extras?.voiceMin ? '-calls' : ''}`;
    return {
      id, destination: d.slug, name: `${d.name} ${gb === null ? 'Unlimited' : `${gb} GB`}${extras?.voiceMin ? ' + calls' : ''}`,
      supplier: 'Airalo (mock)', network: d.kind === 'country' ? `Sample Mobile ${d.code!.toUpperCase()}` : `Sample networks in ${d.covers!.length} countries`,
      tech: di % 4 === 3 ? '4G' : '4G/5G', dataGb: gb, days, voiceMin: null, sms: null, hotspot: true, topUp: true,
      activation: di % 5 === 4 ? 'installation' : 'first-use', fairUse: null,
      costCents, floorCents, price: sellingPrice(costCents, floorCents), sourceId: `mock-${id}`, ...extras,
    } satisfies Plan;
  }),
);
export const planById = (id: string) => plans.find((p) => p.id === id);
export const plansFor = (slug: string) => plans.filter((p) => p.destination === slug);
export const fromPrice = (slug: string) => plansFor(slug).reduce((a, b) => (b.price.USD < a.price.USD ? b : a)).price;

export interface Filters { data: 'any' | 'small' | 'medium' | 'large' | 'unlimited'; days: 'any' | '7' | '15' | '30'; calls: boolean; topUp: boolean; fiveG: boolean; maxUsd: number | null; sort: 'recommended' | 'price' | 'data' | 'days' }
export const noFilters: Filters = { data: 'any', days: 'any', calls: false, topUp: false, fiveG: false, maxUsd: null, sort: 'recommended' };
export function filterPlans(list: Plan[], f: Filters): Plan[] {
  const out = list.filter((p) =>
    (f.data === 'any' || (f.data === 'unlimited' ? p.dataGb === null : p.dataGb !== null && (f.data === 'small' ? p.dataGb <= 3 : f.data === 'medium' ? p.dataGb > 3 && p.dataGb <= 10 : p.dataGb > 10))) &&
    (f.days === 'any' || p.days >= Number(f.days)) && (!f.calls || p.voiceMin !== null) && (!f.topUp || p.topUp) && (!f.fiveG || p.tech === '4G/5G') && (f.maxUsd === null || p.price.USD <= f.maxUsd * 100));
  const gb = (p: Plan) => p.dataGb ?? Infinity;
  const by = { recommended: (a: Plan, b: Plan) => Number(!!b.featured) - Number(!!a.featured) || a.price.USD - b.price.USD, price: (a: Plan, b: Plan) => a.price.USD - b.price.USD, data: (a: Plan, b: Plan) => (gb(a) === gb(b) ? 0 : gb(b) - gb(a)), days: (a: Plan, b: Plan) => b.days - a.days }[f.sort];
  return out.sort(by);
}
