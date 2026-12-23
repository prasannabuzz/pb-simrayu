import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultSettings, destinations, devices, discounted, filterPlans, formatMoney, marginPercent, noFilters, orderLabel, orders, plans, roundNpr, roundUsd, sellingPrice, totals } from './index.ts';

test('matches the worked example in docs/07', () => {
  assert.deepEqual(sellingPrice(320, 0), { USD: 449, NPR: 68000 });
  assert.equal(marginPercent(320, 68000).toFixed(1), '30.3');
});
test('the supplier floor wins over a low markup', () => assert.equal(sellingPrice(320, 600).USD, 649));
test('rounding never goes down', () => {
  for (let i = 1; i < 3000; i++) { assert.ok(roundUsd(i) >= i); assert.ok(roundNpr(i) >= i && roundNpr(i) - i < 500); }
});
test('a coupon cannot break the floor or the minimum margin', () => {
  for (const p of plans) for (const cur of ['NPR', 'USD'] as const) {
    const unit = cur === 'USD' ? 1 : defaultSettings.fxRate;
    const { amount } = discounted(p.price, 80, p.costCents, p.floorCents, cur);
    assert.ok(amount >= p.floorCents * unit - 1 && amount <= p.price[cur], p.id);
    assert.ok(((amount - p.costCents * unit) / amount) * 100 >= defaultSettings.minMarginPercent - 0.01, p.id);
  }
});
test('every plan sells above cost and has a unique id', () => {
  assert.equal(new Set(plans.map((p) => p.id)).size, plans.length);
  for (const p of plans) assert.ok(marginPercent(p.costCents, p.price.NPR) >= defaultSettings.minMarginPercent, p.id);
});
test('region coverage only lists known countries', () => {
  const codes = new Set(destinations.map((d) => d.code));
  for (const d of destinations) for (const code of d.covers ?? []) assert.ok(codes.has(code), `${d.slug}: ${code}`);
});
test('no plan is sold for use inside Nepal until the regulator answers', () => assert.ok(!destinations.some((d) => d.code === 'np' || d.covers?.includes('np'))));
test('filters', () => {
  assert.ok(filterPlans(plans, { ...noFilters, data: 'unlimited' }).every((p) => p.dataGb === null));
  assert.ok(filterPlans(plans, { ...noFilters, calls: true }).every((p) => p.voiceMin));
  assert.ok(filterPlans(plans, { ...noFilters, days: '15' }).every((p) => p.days >= 15));
  const byData = filterPlans(plans, { ...noFilters, sort: 'data' });
  assert.equal(byData[0].dataGb, null);
});
test('order labels follow the documented priority', () => {
  assert.equal(orderLabel({ payment: 'paid', fulfilment: 'unknown', delivery: 'not_ready' }).label, 'Supplier processing');
  assert.equal(orderLabel({ payment: 'refunded', fulfilment: 'fulfilled', delivery: 'delivered' }).label, 'Refunded');
  assert.equal(orderLabel({ payment: 'paid', fulfilment: 'fulfilled', delivery: 'delivered', refundRequested: true }).label, 'Refund requested');
  assert.equal(orderLabel({ payment: 'failed', fulfilment: 'not_started', delivery: 'not_ready' }).label, 'Pending payment');
});
test('nothing is fulfilled without payment', () => { for (const o of orders) if (o.fulfilment === 'fulfilled') assert.ok(!['pending', 'processing', 'failed', 'cancelled', 'expired', 'review'].includes(o.payment), o.id); });
test('totals add up', () => { const t = totals(orders); assert.equal(t.profit, t.revenue - t.cost - t.fees); });
test('money formatting', () => { assert.equal(formatMoney(68000, 'NPR'), 'NPR 680'); assert.equal(formatMoney(12345600, 'NPR'), 'NPR 1,23,456'); assert.equal(formatMoney(449, 'USD'), 'USD 4.49'); });
test('device names are unique', () => assert.equal(new Set(devices.map((d) => d.model)).size, devices.length));
