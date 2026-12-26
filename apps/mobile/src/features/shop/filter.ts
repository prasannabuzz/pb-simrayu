import type { Plan } from '@simrayu/shop';

export interface Filters { data: 'any' | 'small' | 'medium' | 'large' | 'unlimited'; days: 'any' | '7' | '15' | '30'; calls: boolean; topUp: boolean; fiveG: boolean; hotspot: boolean; sort: 'price' | 'data' | 'days' }
export const noFilters: Filters = { data: 'any', days: 'any', calls: false, topUp: false, fiveG: false, hotspot: false, sort: 'price' };
const size = (p: Plan) => p.dataGb ?? Infinity;
const inSize = (p: Plan, d: Filters['data']) => d === 'any' || (d === 'unlimited' ? p.dataGb === null : p.dataGb !== null && (d === 'small' ? p.dataGb <= 3 : d === 'medium' ? p.dataGb > 3 && p.dataGb <= 10 : p.dataGb > 10));
const by: Record<Filters['sort'], (a: Plan, b: Plan) => number> = { price: (a, b) => a.price.USD - b.price.USD, data: (a, b) => (size(a) === size(b) ? 0 : size(b) - size(a)), days: (a, b) => b.days - a.days };
/** A filter keeps only plans where the supplier confirmed it, so "not confirmed" never counts as yes. */
export const filterPlans = (list: Plan[], f: Filters) => list.filter((p) => inSize(p, f.data) && (f.days === 'any' || p.days >= Number(f.days)) && (!f.calls || p.voiceMin !== null) && (!f.topUp || p.topUp === true) && (!f.fiveG || p.has5g === true) && (!f.hotspot || p.hotspot === true)).sort(by[f.sort]);
export const activeFilters = (f: Filters) => Number(f.data !== 'any') + Number(f.days !== 'any') + [f.calls, f.topUp, f.fiveG, f.hotspot].filter(Boolean).length;
