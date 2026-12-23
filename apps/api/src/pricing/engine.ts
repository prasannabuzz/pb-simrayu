import { Decimal } from 'decimal.js';
import type { Currency, RuleScope } from '../generated/prisma/client.ts';

// The calculation in docs/07-pricing-and-currency.md. No database and no clock, so every step can be tested.
export interface PricingSettings { minMarginPercent: string; fxBufferPercent: string; includedTaxPercent: string }
export interface Rule { scope: RuleScope; targetId: string | null; markupPercent: Decimal.Value; markupFixed: Decimal.Value }
export interface Cost { net: Decimal.Value; minimum: Decimal.Value | null }
export type Prices = Record<Currency, number>;

/** The most specific rule wins. Rules never stack. */
export function pickRule(rules: Rule[], t: { packageId: string; destinationId: string; supplierId: string }): Rule | undefined {
  const order: [RuleScope, string | null][] = [['package', t.packageId], ['destination', t.destinationId], ['supplier', t.supplierId], ['global', null]];
  for (const [scope, id] of order) { const r = rules.find((x) => x.scope === scope && x.targetId === id); if (r) return r; }
  return undefined;
}

/** Up to the next price ending in .49 or .99. */
export function roundUsd(cents: number): number {
  const whole = Math.floor(cents / 100) * 100;
  return whole + (cents - whole <= 49 ? 49 : 99);
}
/** Up to the next 5 rupees. */
export const roundNpr = (paisa: number) => Math.ceil(paisa / 500) * 500;
const round: Record<Currency, (minor: number) => number> = { USD: roundUsd, NPR: roundNpr };
const minorUp = (d: Decimal) => d.times(100).toDecimalPlaces(0, Decimal.ROUND_CEIL).toNumber();

/** The least we may charge: the supplier's minimum price, or cost plus our minimum margin, whichever is higher. Uses the rate without its buffer. */
export function lowestAllowed(cost: Cost, currency: Currency, fxRate: Decimal.Value, s: PricingSettings): number {
  const unit = currency === 'USD' ? new Decimal(1) : new Decimal(fxRate);
  const withMargin = new Decimal(cost.net).div(new Decimal(1).minus(new Decimal(s.minMarginPercent).div(100)));
  return minorUp(Decimal.max(withMargin, cost.minimum ?? 0).times(unit));
}

export function sellingPrices(cost: Cost, rule: Rule | undefined, fxRate: Decimal.Value, s: PricingSettings, manual: Partial<Record<Currency, number | null>> = {}): Prices {
  const marked = new Decimal(cost.net).times(new Decimal(rule?.markupPercent ?? 0).div(100).plus(1)).plus(rule?.markupFixed ?? 0);
  const base = Decimal.max(marked, cost.minimum ?? 0);
  const buffered = new Decimal(fxRate).times(new Decimal(s.fxBufferPercent).div(100).plus(1));
  const price = (c: Currency) => {
    const lowest = lowestAllowed(cost, c, fxRate, s), own = manual[c];
    if (own) return own >= lowest ? own : round[c](lowest);
    return round[c](Math.max(minorUp(c === 'USD' ? base : base.times(buffered)), lowest));
  };
  return { USD: price('USD'), NPR: price('NPR') };
}

/** A percentage off, but never below the lowest allowed price. */
export function discount(unitMinor: number, percent: Decimal.Value, lowest: number): { unitMinor: number; limited: boolean } {
  const wanted = new Decimal(unitMinor).times(new Decimal(100).minus(percent)).div(100).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toNumber();
  const result = Math.min(unitMinor, Math.max(wanted, lowest));
  return { unitMinor: result, limited: result > wanted };
}

/** The tax already inside a price. */
export const includedTax = (totalMinor: number, percent: Decimal.Value) =>
  new Decimal(totalMinor).minus(new Decimal(totalMinor).div(new Decimal(percent).div(100).plus(1))).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toNumber();

/** Margin as a share of the price, before gateway fees and tax. */
export function marginPercent(net: Decimal.Value, priceMinor: number, currency: Currency, fxRate: Decimal.Value): number {
  const cost = new Decimal(net).times(100).times(currency === 'USD' ? 1 : fxRate);
  return new Decimal(priceMinor).minus(cost).div(priceMinor).times(100).toDecimalPlaces(1).toNumber();
}

export function money(minor: number, currency: Currency): string {
  const digits = currency === 'NPR' && minor % 100 === 0 ? 0 : 2;
  return `${currency} ${(minor / 100).toLocaleString(currency === 'NPR' ? 'en-IN' : 'en-US', { minimumFractionDigits: digits, maximumFractionDigits: 2 })}`;
}
