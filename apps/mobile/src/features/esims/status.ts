import type { EsimLine } from '@simrayu/shop';
import type { Tone } from '@/components/bits';
import { gb } from '@simrayu/shop';
import { daysLeft } from '@/lib/dates';

/** `checking`: the supplier has not answered yet. `locked`: a guest’s order that needs an emailed code before it shows more. */
export type State = 'checking' | 'locked' | 'preparing' | 'ready' | 'said' | 'active' | 'used_up' | 'expired' | 'refunded' | 'unknown';
export const states: Record<State, { label: string; tone: Tone }> = {
  preparing: { label: 'Getting ready', tone: 'info' }, ready: { label: 'Ready to install', tone: 'info' }, said: { label: 'You installed it', tone: 'info' }, active: { label: 'Active', tone: 'good' },
  used_up: { label: 'Data used up', tone: 'warn' }, expired: { label: 'Expired', tone: 'neutral' }, refunded: { label: 'Refunded', tone: 'neutral' }, unknown: { label: 'Status not available', tone: 'neutral' },
  checking: { label: 'Checking its status', tone: 'neutral' }, locked: { label: 'Ready', tone: 'info' },
};
/** Only the supplier can say Active. `said` is the customer's own answer to "Did it install?", so it is shown as theirs. */
export function stateOf(e: Pick<EsimLine, 'stage' | 'usage'>, said: boolean, now = Date.now()): State {
  if (e.stage === 'refunded' || e.stage === 'refund_in_progress') return 'refunded';
  if (e.stage !== 'ready') return 'preparing';
  const u = e.usage;
  if (!u) return said ? 'said' : 'unknown';
  if (u.status === 'expired' || (u.expiresAt && Date.parse(u.expiresAt) <= now)) return 'expired';
  if (u.status === 'finished') return 'used_up';
  if (u.status === 'active') return 'active';
  if (u.status === 'not_active') return said ? 'said' : 'ready';
  return 'unknown';
}
export const ended = (s: State) => s === 'expired' || s === 'used_up' || s === 'refunded';
export const canInstall = (s: State) => s === 'ready' || s === 'said' || s === 'unknown' || s === 'locked';
/** Not every plan can be topped up. A plan whose supplier has not confirmed it gets no button. */
export const canTopUp = (e: Pick<EsimLine, 'package'>, s: State) => e.package.rechargeable === true && (s === 'active' || s === 'used_up' || s === 'said' || s === 'ready');

export function dataText(e: Pick<EsimLine, 'package' | 'usage'>) {
  const u = e.usage;
  if (u?.unlimited || e.package.unlimited) return { title: 'Unlimited data', left: null, total: null };
  const total = u?.totalMb != null ? gb(u.totalMb) : e.package.dataMb !== null ? gb(e.package.dataMb) : null, left = u?.remainingMb != null ? gb(u.remainingMb) : null;
  return { title: left !== null ? `${left} GB left` : total !== null ? `${total} GB plan` : 'Data plan', left, total };
}
export const timeText = (e: Pick<EsimLine, 'package' | 'usage'>, now = Date.now()) => { const n = e.usage?.expiresAt ? daysLeft(e.usage.expiresAt, now) : null; return n === null ? `${e.package.days} days` : n === 1 ? 'Last day' : `${n} days left`; };

const order: State[] = ['active', 'said', 'ready', 'preparing', 'checking', 'locked', 'used_up', 'unknown'];
/** The eSIM that Home opens with: the one in use, then the next to install. */
export function current<E extends { state: State }>(list: E[]): E | undefined {
  return list.filter((e) => order.includes(e.state)).sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state))[0];
}
