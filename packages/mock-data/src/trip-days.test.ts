import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, coverTrip, destinations, isDate, monthWeeks, plansFor, tripDays } from './index.ts';
test('trip days count both ends, across months, leap years and clock changes', () => {
  assert.equal(tripDays('2027-01-10', '2027-01-10'), 1); assert.equal(tripDays('2027-01-10', '2027-01-20'), 11);
  assert.equal(tripDays('2028-02-28', '2028-03-01'), 3); assert.equal(tripDays('2027-03-27', '2027-03-29'), 3); assert.equal(addDays('2026-12-31', 1), '2027-01-01');
});
test('only real dates are accepted', () => { assert.ok(isDate('2028-02-29')); for (const x of ['2027-02-29', '2027-13-01', 'soon', '', null]) assert.equal(isDate(x), false); });
test('month grid starts on Sunday and holds every day once', () => {
  const w = monthWeeks(2027, 0); assert.equal(w[0].indexOf('2027-01-01'), 5); assert.ok(w.every((x) => x.length === 7)); assert.equal(w.flat().filter(Boolean).length, 31); assert.equal(monthWeeks(2028, 1).flat().filter(Boolean).length, 29);
});
test('the suggested plan is the cheapest that lasts the trip', () => {
  for (const d of destinations) for (const n of [1, 7, 8, 15, 16, 30]) { const c = coverTrip(d.slug, n); assert.equal(c.bare, 0); assert.ok(c.plan.days >= n); assert.ok(plansFor(d.slug).every((p) => p.days < n || p.price.USD >= c.plan.price.USD)); }
  const long = coverTrip('thailand', 45); assert.equal(long.plan.days, 30); assert.equal(long.bare, 15);
});
