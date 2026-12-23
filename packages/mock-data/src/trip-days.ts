import { plansFor, type Plan } from './catalogue.ts';

// Dates are plain "2027-01-10" strings, counted in UTC so a time zone or clock change can never move a day.
const DAY = 86_400_000;
const at = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
export const addDays = (iso: string, n: number) => new Date(at(iso) + n * DAY).toISOString().slice(0, 10);
/** Days away, counting both the first and the last. */
export const tripDays = (from: string, to: string) => Math.round((at(to) - at(from)) / DAY) + 1;
export const isDate = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && !Number.isNaN(at(s)) && new Date(at(s)).toISOString().slice(0, 10) === s;
export const dayMonth = (iso: string, long = false) => new Date(at(iso)).toLocaleDateString('en-GB', { day: 'numeric', month: long ? 'long' : 'short', timeZone: 'UTC' });
/** Weeks of a month, Sunday first, as used on calendars in Nepal. Empty cells are null. */
export function monthWeeks(year: number, month: number): (string | null)[][] {
  const first = `${year}-${String(month + 1).padStart(2, '0')}-01`, lead = new Date(at(first)).getUTCDay(), count = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const cells = [...Array<null>(lead).fill(null), ...Array.from({ length: count }, (_, i) => addDays(first, i))];
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));
}
export interface Cover { plan: Plan; bare: number }
/** The cheapest plan that lasts the whole trip. If none does, the cheapest of the longest, with the number of days left bare. */
export function coverTrip(slug: string, days: number): Cover {
  const list = [...plansFor(slug)].sort((a, b) => a.price.USD - b.price.USD);
  const whole = list.find((p) => p.days >= days);
  if (whole) return { plan: whole, bare: 0 };
  const longest = Math.max(...list.map((p) => p.days));
  return { plan: list.find((p) => p.days === longest)!, bare: days - longest };
}
