import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CatalogueSync } from '../catalogue/sync.service.ts';
import { Pricing } from '../pricing/pricing.service.ts';
import { testKit } from './kit.ts';

const kit = testKit(4);
const plan = (slug = 'japan-5gb-30d') => kit.db.package.findUniqueOrThrow({ where: { slug }, include: { prices: true, sources: { include: { supplierPackage: true } } } });
const npr = async (slug?: string) => (await plan(slug)).prices.find((p) => p.currency === 'NPR')!.amountMinor;
const change = (value: object) => kit.db.mockState.upsert({ where: { key: 'supplier:catalogue' }, create: { key: 'supplier:catalogue', value }, update: { value } });

async function transfer() {
  const o = await kit.order();
  const { action } = await o.b.ok(o.b.post(`/orders/${o.number}/payments`, { method: 'bank_transfer' }, { token: o.token }));
  assert.equal(action.reference, `${o.number}-1`);
  return { ...o, payment: await kit.db.payment.findFirstOrThrow({ where: { orderId: o.id } }) };
}

test('a bank transfer is delivered only after Finance checks the statement', async () => {
  const o = await transfer(), finance = await kit.staff('Finance Manager');
  await o.b.ok(o.b.post(`/orders/${o.number}/bank-transfer`, { transactionNumber: 'TX-1' }, { token: o.token }));
  await kit.later(3);
  assert.equal(await kit.state(o.id), 'processing/not_started/not_ready');
  assert.equal((await o.b.post(`/orders/${o.number}/payments`, { method: 'mock' }, { token: o.token })).body.error.code, 'being_checked');
  assert.ok((await finance.ok(finance.get('/ops/payments/waiting'))).some((p: any) => p.id === o.payment.id));
  await finance.ok(finance.post(`/ops/payments/${o.payment.id}/bank-transfer`, { approve: true, statementReference: 'STMT-1', amountMinor: o.payment.amountMinor }));
  await kit.drain();
  assert.equal(await kit.state(o.id), 'paid/fulfilled/sent');
  assert.ok(await kit.db.auditLog.count({ where: { entityId: o.payment.id, action: 'bank_transfer.approved' } }));
});
test('a transfer can be short, rejected, or entered by staff but not approved by the same person', async () => {
  const [short, rejected, entered] = [await transfer(), await transfer(), await transfer()], finance = await kit.staff('Finance Staff'), boss = await kit.staff('Super Administrator');
  for (const o of [short, rejected]) await o.b.ok(o.b.post(`/orders/${o.number}/bank-transfer`, { transactionNumber: 'TX' }, { token: o.token }));
  await boss.ok(boss.post(`/ops/payments/${short.payment.id}/bank-transfer`, { approve: true, statementReference: 'STMT-2', amountMinor: 100 }));
  assert.equal(await kit.state(short.id), 'review/not_started/not_ready');
  await boss.ok(boss.post(`/ops/payments/${rejected.payment.id}/bank-transfer`, { approve: false, reason: 'Not on the statement' }));
  assert.equal(await kit.state(rejected.id), 'failed/not_started/not_ready');
  await finance.ok(finance.post(`/ops/orders/${entered.id}/bank-transfer`, { transactionNumber: 'TX-3' }));
  const approve = { approve: true, statementReference: 'STMT-3', amountMinor: entered.payment.amountMinor };
  assert.equal((await finance.post(`/ops/payments/${entered.payment.id}/bank-transfer`, approve)).body.error.code, 'two_people');
  await boss.ok(boss.post(`/ops/payments/${entered.payment.id}/bank-transfer`, approve));
  assert.equal((await boss.post(`/ops/payments/${entered.payment.id}/bank-transfer`, approve)).body.error.code, 'not_waiting');

  // The short payment: refund it. The administrator asks, someone else approves.
  await boss.ok(boss.post(`/ops/payments/${short.payment.id}/review`, { decision: 'refund', note: 'Too little' }));
  const refund = await kit.db.refund.findFirstOrThrow({ where: { orderId: short.id } });
  assert.equal(refund.amountMinor, 100);
  assert.equal((await boss.post(`/ops/refunds/${refund.id}/decision`, { approve: true, note: 'ok' })).body.error.code, 'two_people');
  const ops = await kit.staff('Operations Manager');
  await ops.ok(ops.post(`/ops/refunds/${refund.id}/decision`, { approve: true, note: 'ok' })); await kit.drain();
  assert.equal(await kit.state(short.id), 'refund_pending/cancelled/not_ready');
  await finance.ok(finance.post(`/ops/refunds/${refund.id}/sent`, { reference: 'BANK-OUT-1' }));
  assert.equal(await kit.state(short.id), 'refunded/cancelled/not_ready');
});

test('refunds: partial, then the rest, and never more than was paid', async () => {
  const o = await kit.delivered(), support = await kit.staff('Customer Support'), total = o.quote.totalMinor, ask = (amountMinor?: number) => support.post(`/ops/orders/${o.id}/refunds`, { amountMinor, reason: 'Test' });
  const admin = kit.db.staffUser.findFirstOrThrow({ where: { email: 'finance@example.com' } });
  const { Refunds } = await import('../payments/refunds.service.ts'), decide = async (id: string) => { const a = await admin; await kit.app.get(Refunds).decide({ id: a.id, name: a.name } as never, id, { approve: true, note: 'ok' }); await kit.drain(); };
  assert.equal((await ask(total + 1)).body.error.code, 'too_much');
  const first = await support.ok(ask(1000));
  assert.equal((await ask()).body.error.code, 'already_requested');
  await decide(first.id);
  assert.equal(await kit.state(o.id), 'partially_refunded/fulfilled/sent');
  assert.equal((await ask(total)).body.error.code, 'too_much');
  const rest = await support.ok(ask());
  assert.equal(rest.amountMinor, total - 1000);
  await decide(rest.id);
  assert.equal(await kit.state(o.id), 'refunded/fulfilled/sent');
  assert.equal((await ask()).body.error.code, 'not_refundable');

  // The gateway does not answer: a person checks, and nothing is sent again.
  const p = await kit.delivered();
  await kit.db.mockState.create({ data: { key: `refund:MOCKTX-${p.reference}`, value: { state: 'unknown' } } });
  const r = await support.ok(support.post(`/ops/orders/${p.id}/refunds`, { reason: 'Test' }));
  await decide(r.id); await kit.later(3);
  assert.equal((await kit.db.refund.findUniqueOrThrow({ where: { id: r.id } })).status, 'manual');
});
test('a customer can ask for a refund, and cannot ask twice', async () => {
  const o = await kit.delivered(), ask = () => o.b.post(`/orders/${o.number}/refund-request`, { reason: 'My phone is not supported' }, { token: o.token });
  await o.b.ok(ask());
  assert.equal((await ask()).body.error.code, 'already_requested');
});

test('prices follow costs, rules, rates and manual prices, and every change is recorded', async () => {
  const pricing = kit.app.get(Pricing), who = await kit.db.staffUser.findFirstOrThrow(), by = { id: who.id, name: who.name } as never;
  const start = await npr(), p = await plan();
  const { OpsCatalogueController } = await import('../ops/catalogue.controller.ts'), ops = kit.app.get(OpsCatalogueController);
  const staff = { id: who.id, name: who.name, permissions: new Set(['pricing.edit']) } as never;

  const { amountMinor: higher } = { amountMinor: start + 10_000 };
  await ops.manualPrice(p.id, staff, { currency: 'NPR', amountMinor: higher });
  assert.equal(await npr(), higher);
  await assert.rejects(ops.manualPrice(p.id, staff, { currency: 'NPR', amountMinor: 100 }), { code: 'too_low' });
  await ops.manualPrice(p.id, staff, { currency: 'NPR', amountMinor: null });
  assert.equal(await npr(), start);

  await ops.setRule(staff, { scope: 'package', targetId: p.id, markupPercent: '80', markupFixed: '0' }); await kit.drain();
  assert.ok((await npr()) > start);
  await ops.removeRule((await kit.db.pricingRule.findFirstOrThrow({ where: { scope: 'package', active: true } })).id, staff); await kit.drain();
  assert.equal(await npr(), start);

  pricing.source = { name: 'fixed', fetch: async () => '160.00' };
  await pricing.fetchRate(); await kit.drain();
  assert.equal(await npr(), start, 'a rate that moved 8% waits for approval');
  await pricing.approveHeldRate(by, (await kit.db.exchangeRate.findFirstOrThrow({ where: { status: 'held' } })).id); await kit.drain();
  assert.ok((await npr()) > start);
  await pricing.setManualRate(by, '148.10', 'Test', new Date(Date.now() + 3_600_000)); await kit.drain();
  assert.equal(await npr(), start);
  assert.ok((await kit.db.priceHistory.count({ where: { packageId: p.id } })) >= 8);
});

test('the sync changes supplier data only, and survives a bad answer', async () => {
  const sync = kit.app.get(CatalogueSync), id = 'mock-japan-5gb-30d', before = await plan();
  await kit.db.package.update({ where: { id: before.id }, data: { title: 'Our own title', visible: false } });
  await change({ cost: { [id]: '30.00' } });
  await sync.run('mock'); await kit.drain();
  const after = await plan();
  assert.deepEqual([after.title, after.visible], ['Our own title', false]);
  assert.ok(after.prices[0]!.amountMinor > before.prices[0]!.amountMinor, 'a higher cost raises the price');

  await change({ remove: [id] });
  const state = async () => (await plan()).sources[0]!.supplierPackage.availability;
  await sync.run('mock'); assert.equal(await state(), 'missing');
  await sync.run('mock'); assert.equal(await state(), 'missing');
  await sync.run('mock'); assert.equal(await state(), 'discontinued');
  await change({}); await sync.run('mock'); assert.equal(await state(), 'active', 'it can come back');

  const all = (await kit.db.supplierPackage.findMany()).map((x) => x.externalId);
  await change({ remove: all.slice(0, Math.ceil(all.length / 2)) });
  assert.equal((await sync.run('mock')).status, 'held');
  assert.equal(await kit.db.supplierPackage.count({ where: { availability: { not: 'active' } } }), 0, 'losing half the catalogue changes nothing');
  await change({});
});

test('content: drafts stay private, edits leave the live page alone, and schedules can be cancelled', async () => {
  const cms = await kit.staff('Content Manager'), b = kit.browser(), page = () => b.get('/content/blog/first-trip'), text = { title: 'First trip', body: 'One' };
  const e = await cms.ok(cms.post('/cms/entries', { type: 'blog', slug: 'first-trip', ...text })), rev = e.revisions[0].id;
  assert.equal((await page()).status, 404);
  assert.equal((await cms.post('/cms/entries', { type: 'blog', slug: 'first-trip', ...text })).body.error.code, 'slug_taken');
  await cms.ok(cms.post(`/cms/revisions/${rev}/submit`)); await cms.ok(cms.post(`/cms/revisions/${rev}/publish`));
  assert.equal((await page()).body.body, 'One');
  const second = await cms.ok(cms.post(`/cms/entries/${e.id}/revisions`, { title: 'First trip', body: 'Two' }));
  assert.equal((await page()).body.body, 'One');

  const soon = () => new Date(Date.now() + 3_600_000).toISOString(), due = async () => { await kit.db.contentRevision.updateMany({ where: { status: 'scheduled' }, data: { publishAt: new Date(Date.now() - 1000) } }); await kit.later(2); };
  await cms.ok(cms.post(`/cms/revisions/${second.id}/schedule`, { publishAt: soon() }));
  await kit.later(); assert.equal((await page()).body.body, 'One', 'not before its time');
  await cms.ok(cms.post(`/cms/revisions/${second.id}/return`)); await due();
  assert.equal((await page()).body.body, 'One', 'a cancelled schedule does nothing');
  await cms.ok(cms.post(`/cms/revisions/${second.id}/schedule`, { publishAt: soon() })); await due();
  assert.equal((await page()).body.body, 'Two');

  const old = await cms.ok(cms.post(`/cms/revisions/${rev}/restore`));
  assert.deepEqual([old.number, old.status, old.body], [3, 'draft', 'One']);
  await cms.ok(cms.post(`/cms/entries/${e.id}/unpublish`));
  assert.equal((await page()).status, 404);
});

test('the catalogue is complete, searchable and never sold inside Nepal', async () => {
  const b = kit.browser(), all = await b.ok(b.get('/destinations'));
  assert.equal(all.length, 31);
  assert.ok(all.every((d: any) => d.fromPrice.NPR > 0 && d.iso2 !== 'np' && !d.covers.some((c: any) => c.iso2 === 'np')));
  assert.deepEqual((await b.ok(b.get('/destinations?search=thai'))).map((d: any) => d.slug).sort(), ['asia', 'global', 'thailand']);
  const india = await b.ok(b.get('/destinations/india'));
  assert.ok(india.packages.length >= 6 && !/supplier|cost|floor|airalo/i.test(JSON.stringify(india)), 'no supplier details in public');
  assert.equal((await b.ok(b.get('/devices?search=iphone 15')))[0].support, 'yes');
});
test('before a refund, staff see how old the eSIM is and how much was used', async () => {
  const o = await kit.delivered(), support = await kit.staff('Customer Support'), facts = () => support.ok(support.get(`/ops/orders/${o.id}/refund-facts`));
  const [esim] = await o.b.ok(o.b.get(`/orders/${o.number}/esims`, { token: o.token }));
  await kit.db.mockState.create({ data: { key: `supplier:used:${esim.iccid}`, value: { mb: 1024 } } });
  const f = await facts();
  assert.equal(f.daysSinceReady, 0); assert.ok(f.openedAt);
  assert.deepEqual([f.esims[0].usage.status, f.esims[0].usage.totalMb - f.esims[0].usage.remainingMb], ['active', 1024]);
});
