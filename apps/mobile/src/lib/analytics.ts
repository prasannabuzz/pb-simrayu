/** What we would count. No provider is chosen, so nothing leaves the phone. Never add names, emails, order numbers or codes: the types below don't allow them. */
export type Event =
  | { name: 'search'; found: number } | { name: 'plan_viewed'; place: string; days: number } | { name: 'checkout_started'; place: string } | { name: 'payment_result'; result: 'paid' | 'failed' | 'cancelled' | 'checking'; method: string }
  | { name: 'esim_ready' } | { name: 'top_up' } | { name: 'sign_up' };
let send: ((e: Event) => void) | null = null;
export const setAnalytics = (to: typeof send) => { send = to; };
export const track = (e: Event) => { try { send?.(e); } catch { /* counting must never break a screen */ } };
