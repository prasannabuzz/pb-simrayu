import { test } from 'node:test';
import assert from 'node:assert/strict';
import { destinations, lengths, suggest, uses } from './index.ts';

test('suggests the cheapest plan that covers the trip', () => {
  assert.equal(suggest('thailand', 3, 'light').plan.id, 'thailand-1gb-7d');
  assert.equal(suggest('thailand', 7, 'light').plan.id, 'thailand-3gb-15d');
  assert.equal(suggest('thailand', 7, 'video').plan.id, 'thailand-10gb-30d');
});
test('says when no plan is big or long enough', () => {
  assert.deepEqual([suggest('thailand', 30, 'video').plan.id, suggest('thailand', 30, 'video').short], ['thailand-20gb-30d', 'data']);
  assert.equal(suggest('thailand', 60, 'light').short, 'days');
});
test('always returns a plan, and never a short one without saying so', () => {
  for (const d of destinations) for (const l of lengths) for (const u of uses) {
    const s = suggest(d.slug, l.days, u.id);
    assert.ok(s.plan);
    if (!s.short) assert.ok(s.plan.days >= l.days && (s.plan.dataGb ?? Infinity) >= s.needGb);
  }
});
