import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lengths, plansForTrip, suggest, uses, type Plan } from './plans.ts';

const p = (dataGb: number | null, days: number, usd: number, voiceMin: number | null = null) => ({ id: `${dataGb ?? 'unlimited'}-${days}${voiceMin ? '-calls' : ''}`, dataGb, days, voiceMin, price: { USD: usd, NPR: usd * 150 } }) as Plan;
const plans = [p(null, 7, 1900), p(1, 7, 300), p(5, 30, 800), p(5, 7, 700), p(5, 15, 750), p(3, 15, 600), p(50, 30, 3700), p(50, 15, 3500), p(5, 30, 1200, 60)];
const ids = (days: number, keep?: string) => plansForTrip(plans, days, keep).map((x) => x.id);

test('one plan for each size, least data first and unlimited last', () => assert.deepEqual(ids(7), ['1-7', '3-15', '5-7', '50-15', 'unlimited-7']));
test('plans that end before the trip are left out', () => { assert.deepEqual(ids(14), ['3-15', '5-15', '50-15']); assert.deepEqual(ids(30), ['5-30', '50-30']); });
test('a trip longer than any plan shows the longest ones', () => assert.deepEqual(ids(60), ids(30)));
test('the chosen plan takes the place of its size', () => { assert.deepEqual(ids(7, '5-30'), ['1-7', '3-15', '5-30', '50-15', 'unlimited-7']); assert.deepEqual(ids(30, 'unlimited-7'), ['5-30', '50-30', 'unlimited-7']); });
test('our pick always has a bar', () => { for (const l of lengths) for (const u of uses) assert.ok(ids(l.days).includes(suggest(plans, l.days, u.id).plan.id), `${l.days} ${u.id}`); });
