import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { decrypt, encrypt } from '../common/crypto.ts';
import { environmentAllowed, loadConfig } from '../config.ts';
import { DELIVERY, FULFILMENT, orderLabel, PAYMENT } from '../orders/states.ts';
import { discount, includedTax, lowestAllowed, marginPercent, money, pickRule, roundNpr, roundUsd, sellingPrices } from '../pricing/engine.ts';
import { readNrb } from '../pricing/fx-sources.ts';

const settings = { minMarginPercent: '12', fxBufferPercent: '2', includedTaxPercent: '0' }, rate = '148.10';
const rule = (scope: 'global' | 'supplier' | 'destination' | 'package', targetId: string | null, markupPercent: string, markupFixed = '0') => ({ scope, targetId, markupPercent, markupFixed });
const forty = rule('global', null, '40');

test('matches the worked example in docs/07', () => {
  assert.deepEqual(sellingPrices({ net: '3.20', minimum: null }, forty, rate, settings), { USD: 449, NPR: 68000 });
  assert.equal(marginPercent('3.20', 68000, 'NPR', rate), 30.3);
});
test('gives the same prices as the prototype, or one rounding step away, because the prototype rounded to whole cents first', () => {
  const fixture = (n: string) => JSON.parse(readFileSync(new URL(`../../fixtures/${n}.json`, import.meta.url), 'utf8'));
  const old = fixture('prototype-prices') as Record<string, { USD: number; NPR: number }>;
  let same = 0, all = 0;
  for (const p of fixture('mock-supplier').packages) {
    const was = old[p.slug];
    if (!was) continue;
    const now = sellingPrices({ net: p.netCost, minimum: p.minimum }, forty, rate, settings);
    assert.ok(Math.abs(now.USD - was.USD) <= 50 && Math.abs(now.NPR - was.NPR) <= 500, `${p.slug}: ${JSON.stringify({ was, now })}`);
    all++; if (now.USD === was.USD && now.NPR === was.NPR) same++;
  }
  assert.ok(all > 150 && same / all > 0.9, `${same} of ${all} are identical`);
});
test('the most specific rule wins and rules do not stack', () => {
  const rules = [forty, rule('supplier', 's', '30'), rule('destination', 'd', '20'), rule('package', 'p', '10')], t = { packageId: 'p', destinationId: 'd', supplierId: 's' };
  assert.equal(pickRule(rules, t)!.markupPercent, '10');
  assert.equal(pickRule(rules, { ...t, packageId: 'x' })!.markupPercent, '20');
  assert.equal(pickRule(rules, { ...t, packageId: 'x', destinationId: 'x' })!.markupPercent, '30');
  assert.equal(pickRule(rules, { packageId: 'x', destinationId: 'x', supplierId: 'x' })!.markupPercent, '40');
});
test('the supplier minimum wins over a low markup', () => assert.equal(sellingPrices({ net: '3.20', minimum: '6.00' }, forty, rate, settings).USD, 649));
test('a manual price is used, but cannot go below the lowest allowed', () => {
  const cost = { net: '3.20', minimum: '4.00' };
  assert.deepEqual(sellingPrices(cost, forty, rate, settings, { NPR: 70000 }), { USD: 449, NPR: 70000 });
  assert.ok(sellingPrices(cost, forty, rate, settings, { NPR: 100 }).NPR >= lowestAllowed(cost, 'NPR', rate, settings));
});
test('rounding never goes down', () => { for (let i = 1; i < 3000; i++) { assert.ok(roundUsd(i) >= i && roundUsd(i) - i < 51); assert.ok(roundNpr(i) >= i && roundNpr(i) - i < 500); } });
test('no cost, markup or discount can break the minimum margin or the supplier minimum', () => {
  for (let c = 50; c < 6000; c += 37) for (const markup of ['0', '5', '40']) for (const cur of ['NPR', 'USD'] as const) {
    const net = (c / 100).toFixed(2), minimum = ((c * 1.1) / 100).toFixed(2), cost = { net, minimum }, unit = cur === 'USD' ? 1 : Number(rate);
    const price = sellingPrices(cost, rule('global', null, markup), rate, settings)[cur];
    for (const amount of [price, discount(price, 90, lowestAllowed(cost, cur, rate, settings)).unitMinor]) {
      assert.ok(amount >= Number(minimum) * 100 * unit - 1e-6, `${net} ${markup} ${cur}`);
      assert.ok(((amount - c * unit) / amount) * 100 >= 12 - 1e-6, `${net} ${markup} ${cur}`);
    }
  }
});
test('tax already inside a price', () => { assert.equal(includedTax(11300, '13'), 1300); assert.equal(includedTax(11300, '0'), 0); });
test('money', () => { assert.equal(money(68000, 'NPR'), 'NPR 680'); assert.equal(money(12345600, 'NPR'), 'NPR 1,23,456'); assert.equal(money(449, 'USD'), 'USD 4.49'); });

test('reads the newest Nepal Rastra Bank selling rate', () => {
  const day = (date: string, sell: string, unit = 1) => ({ date, rates: [{ currency: { iso3: 'INR', unit: 100 }, buy: '160', sell: '160.15' }, { currency: { iso3: 'USD', unit }, buy: '147.50', sell }] });
  const body = (...payload: object[]) => ({ status: {}, data: { payload } });
  assert.equal(readNrb(body(day('2026-12-21', '148.00'), day('2026-12-22', '148.10'))), '148.10');
  assert.throws(() => readNrb(body(day('2026-12-22', '148.10', 10))));
  assert.throws(() => readNrb(body()));
});

test('final states are final, and an eSIM can never follow a cancelled order', () => {
  assert.deepEqual([PAYMENT.refunded, FULFILMENT.fulfilled, FULFILMENT.cancelled, DELIVERY.delivered], [[], [], [], []]);
  assert.ok(!FULFILMENT.unknown.includes('queued'), 'an unknown order must never go straight back to the queue');
  assert.ok(!PAYMENT.pending.includes('paid') && !PAYMENT.expired.includes('paid') && !PAYMENT.cancelled.includes('paid'));
});
test('staff labels follow the documented priority', () => {
  const label = (p: string, f: string, d: string, r = false) => orderLabel({ paymentStatus: p, fulfilmentStatus: f, deliveryStatus: d } as never, r);
  assert.equal(label('paid', 'unknown', 'not_ready'), 'Supplier processing');
  assert.equal(label('refunded', 'fulfilled', 'delivered', true), 'Refunded');
  assert.equal(label('paid', 'fulfilled', 'delivered', true), 'Refund requested');
  assert.equal(label('failed', 'not_started', 'not_ready'), 'Pending payment');
  assert.equal(label('paid', 'failed', 'not_ready'), 'Fulfilment failed');
});

test('encrypted text cannot be changed or moved to another row', () => {
  const key = Buffer.alloc(32, 7), data = encrypt(key, 'LPA:1$x$y', 'row-1');
  assert.equal(decrypt(key, data, 'row-1'), 'LPA:1$x$y');
  assert.throws(() => decrypt(key, data, 'row-2'));
  data[data.length - 1]! ^= 1;
  assert.throws(() => decrypt(key, data, 'row-1'));
});
test('a real deployment refuses to start without its own secrets', () => {
  assert.throws(() => loadConfig({ APP_ENV: 'production' }), /required/);
  assert.throws(() => loadConfig({ APP_ENV: 'staging', SESSION_SECRET: 'x', ENCRYPTION_KEY: Buffer.from('simrayu-local-development-only!!').toString('base64') }), /local/);
  assert.throws(() => loadConfig({ APP_ENV: 'staging', SESSION_SECRET: 'x', ENCRYPTION_KEY: 'c2hvcnQ=' }), /32 bytes/);
});
test('connections must match the deployment', () => {
  assert.ok(!environmentAllowed('local', 'production') && !environmentAllowed('staging', 'production') && !environmentAllowed('staging', 'mock'));
  assert.ok(!environmentAllowed('production', 'mock') && !environmentAllowed('production', 'sandbox') && environmentAllowed('production', 'production') && environmentAllowed('local', 'sandbox'));
});

test('Airalo and email settings must be complete and safe', () => {
  const airalo = { AIRALO_CLIENT_ID: 'id', AIRALO_CLIENT_SECRET: 'secret', AIRALO_ENVIRONMENT: 'sandbox' }, real = { APP_ENV: 'staging', ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64'), SESSION_SECRET: 's' };
  assert.equal(loadConfig({ AIRALO_CLIENT_ID: '' }).airalo, null);
  assert.equal(loadConfig(airalo).airalo!.environment, 'sandbox');
  assert.throws(() => loadConfig({ AIRALO_CLIENT_ID: 'id' }), /together/);
  assert.throws(() => loadConfig({ ...real, ...airalo, AIRALO_BASE_URL: 'https://elsewhere.example.com' }), /only be changed in local/);
  assert.equal(loadConfig({}).email, null);
  assert.throws(() => loadConfig({ SMTP_URL: 'smtps://u:p@mail.example.com:465', EMAIL_FROM: 'a@example.com' }), /EMAIL_ONLY_TO/);
  assert.deepEqual(loadConfig({ SMTP_URL: 'smtps://u:p@mail.example.com:465', EMAIL_FROM: 'a@example.com', EMAIL_ONLY_TO: 'Me@Example.com, @team.example.com' }).email!.onlyTo, ['me@example.com', '@team.example.com']);
  assert.throws(() => loadConfig({ SMTP_URL: 'https://mail.example.com', EMAIL_FROM: 'a@example.com', EMAIL_ONLY_TO: 'a@example.com' }));
});
