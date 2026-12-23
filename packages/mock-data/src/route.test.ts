import { test } from 'node:test';
import assert from 'node:assert/strict';
import { destinations, routeOptions, routeSizes, searchPlaces } from './index.ts';

test('one eSIM must cover every stop, cheapest first', () => {
  assert.deepEqual(routeOptions(['qatar', 'united-arab-emirates'], 5).one.map((o) => o.place.slug), ['gulf', 'global']);
  assert.deepEqual(routeOptions(['qatar', 'united-kingdom'], 5).one.map((o) => o.place.slug), ['global']);
});
test('says which stop no multi-country plan includes', () => {
  const r = routeOptions(['bhutan', 'thailand'], 5);
  assert.equal(r.one.length, 0);
  assert.deepEqual(r.uncovered.map((d) => d.slug), ['bhutan']);
});
test('stops can each be covered but never together', () => {
  const r = routeOptions(['kuwait', 'thailand'], 5);
  assert.equal(r.one.length, 0);
  assert.equal(r.uncovered.length, 0);
});
test('separate plans add up in both currencies, at every size', () => {
  const all = destinations.filter((d) => d.kind === 'country').map((d) => d.slug);
  for (const { gb, days } of routeSizes) {
    const r = routeOptions(all, gb);
    assert.ok(r.each.every((e) => e.plan.dataGb === gb && e.plan.days === days));
    assert.equal(r.eachTotal.NPR, r.each.reduce((t, e) => t + e.plan.price.NPR, 0));
    assert.equal(r.eachTotal.USD, r.each.reduce((t, e) => t + e.plan.price.USD, 0));
  }
});
test('search puts the closest name first and adds plans that include it', () => {
  const r = searchPlaces('jap').map((d) => d.slug);
  assert.equal(r[0], 'japan');
  assert.ok(r.includes('asia'));
  assert.deepEqual(searchPlaces('zzz'), []);
});
