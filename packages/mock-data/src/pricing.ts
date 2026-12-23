// Prototype version of the rules in docs/07-pricing-and-currency.md.
// Money is an integer in minor units (paisa, cents).
export type Currency = 'NPR' | 'USD';

export interface PricingSettings { markupPercent: number; minMarginPercent: number; fxRate: number; fxBufferPercent: number }
export const defaultSettings: PricingSettings = { markupPercent: 40, minMarginPercent: 12, fxRate: 148.1, fxBufferPercent: 2 };

/** Rounds up to the next price ending in .49 or .99. */
export function roundUsd(cents: number): number {
  const whole = Math.floor(cents / 100) * 100;
  const rest = cents - whole;
  return whole + (rest <= 49 ? 49 : 99);
}
/** Rounds up to the next 5 rupees. */
export const roundNpr = (paisa: number): number => Math.ceil(paisa / 500) * 500;

export interface Price { USD: number; NPR: number }

export function sellingPrice(costCents: number, floorCents: number, s: PricingSettings = defaultSettings): Price {
  const base = Math.max(Math.round(costCents * (1 + s.markupPercent / 100)), floorCents);
  const rate = s.fxRate * (1 + s.fxBufferPercent / 100);
  // Rounding to whole paisa first stops floating-point dust from adding 5 rupees.
  return { USD: roundUsd(base), NPR: roundNpr(Math.round(base * rate)) };
}

/** Margin as a share of the NPR selling price, before gateway fees and tax. */
export function marginPercent(costCents: number, nprPaisa: number, s: PricingSettings = defaultSettings): number {
  return ((nprPaisa - costCents * s.fxRate) / nprPaisa) * 100;
}

/** Applies a percentage discount, but never below the supplier floor or minimum margin. */
export function discounted(price: Price, percent: number, costCents: number, floorCents: number, currency: Currency, s: PricingSettings = defaultSettings): { amount: number; limited: boolean } {
  const unit = currency === 'USD' ? 1 : s.fxRate;
  const lowest = Math.ceil(Math.max(floorCents * unit, (costCents * unit) / (1 - s.minMarginPercent / 100)));
  const wanted = Math.round(price[currency] * (1 - percent / 100));
  const amount = Math.min(price[currency], Math.max(wanted, lowest));
  return { amount, limited: amount > wanted };
}

export function formatMoney(minor: number, currency: Currency): string {
  const value = minor / 100;
  const digits = currency === 'NPR' && minor % 100 === 0 ? 0 : 2;
  return `${currency} ${value.toLocaleString(currency === 'NPR' ? 'en-IN' : 'en-US', { minimumFractionDigits: digits, maximumFractionDigits: 2 })}`;
}
