import { plansFor, type Plan } from './catalogue.ts';

// Rough daily use in GB. Our own estimates, to be checked against real usage before launch.
export const uses = [
  { id: 'light', label: 'maps and messages', perDay: 0.3 },
  { id: 'social', label: 'social and browsing', perDay: 0.6 },
  { id: 'video', label: 'video and video calls', perDay: 1.2 },
] as const;
export const lengths = [{ days: 3, label: 'a weekend' }, { days: 7, label: 'a week' }, { days: 14, label: 'two weeks' }, { days: 30, label: 'a month' }, { days: 60, label: 'longer' }] as const;
export type UseId = (typeof uses)[number]['id'];

export interface Suggestion { plan: Plan; needGb: number; short: 'data' | 'days' | null }
/** Cheapest plan that covers the whole trip. If none does, the largest that lasts longest, with the reason it falls short. */
export function suggest(slug: string, days: number, use: UseId): Suggestion {
  const perDay = uses.find((u) => u.id === use)!.perDay;
  const longest = Math.max(...plansFor(slug).map((p) => p.days));
  const covered = Math.min(days, longest);
  const needGb = Math.round(perDay * covered * 10) / 10;
  const lasts = plansFor(slug).filter((p) => p.days >= covered && p.voiceMin === null);
  const fits = lasts.filter((p) => (p.dataGb ?? Infinity) >= needGb).sort((a, b) => a.price.USD - b.price.USD);
  const plan = fits[0] ?? [...lasts].sort((a, b) => (b.dataGb ?? Infinity) - (a.dataGb ?? Infinity))[0];
  return { plan, needGb, short: days > longest ? 'days' : fits.length ? null : 'data' };
}
