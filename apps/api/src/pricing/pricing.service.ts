import { Inject, Injectable } from '@nestjs/common';
import { Decimal } from 'decimal.js';
import { log } from '../common/context.ts';
import { conflict, notFound } from '../common/errors.ts';
import { CONFIG, type Config } from '../config.ts';
import { Db, type Tx } from '../db/db.service.ts';
import type { ExchangeRate } from '../generated/prisma/client.ts';
import { Audit } from '../identity/audit.service.ts';
import type { StaffMember } from '../identity/auth.ts';
import { Jobs } from '../jobs/jobs.service.ts';
import { Settings } from '../platform-settings.ts';
import { lowestAllowed, marginPercent, pickRule, type PricingSettings, sellingPrices } from './engine.ts';
import { FixedRate, NepalRastraBank, type RateSource } from './fx-sources.ts';

const PAIR = 'USD/NPR';

@Injectable()
export class Pricing {
  source: RateSource;
  constructor(@Inject(Db) private readonly db: Db, @Inject(Jobs) private readonly jobs: Jobs, @Inject(Settings) private readonly settings: Settings, @Inject(Audit) private readonly audit: Audit, @Inject(CONFIG) config: Config) {
    this.source = config.fxSource === 'nrb' ? new NepalRastraBank() : new FixedRate();
    jobs.on('prices.recalculate', (p) => this.recalculate(p.reason));
    jobs.every('exchange-rate', 6 * 3_600_000, () => this.fetchRate());
    jobs.every('exchange-rate-age', 30 * 60_000, () => this.watchAge());
  }

  /** A manual rate wins until it expires. After that, the newest approved published rate. */
  async currentRate(tx: Tx = this.db): Promise<ExchangeRate> {
    const newest = { pair: PAIR, status: 'approved' };
    const rate = (await tx.exchangeRate.findFirst({ where: { ...newest, source: 'manual', expiresAt: { gt: new Date() } }, orderBy: { effectiveAt: 'desc' } }))
      ?? (await tx.exchangeRate.findFirst({ where: { ...newest, source: { not: 'manual' } }, orderBy: { effectiveAt: 'desc' } }));
    if (!rate) throw conflict('no_exchange_rate', 'No exchange rate has been approved yet');
    return rate;
  }

  async fetchRate() {
    const rate = await this.source.fetch();
    const { holdAbovePercent } = await this.settings.get('fx');
    await this.db.$transaction(async (tx) => {
      const last = await tx.exchangeRate.findFirst({ where: { pair: PAIR, status: 'approved', source: { not: 'manual' } }, orderBy: { effectiveAt: 'desc' } });
      const move = last ? new Decimal(rate).div(last.rate.toString()).minus(1).times(100).abs() : new Decimal(0);
      const held = move.gt(holdAbovePercent);
      await tx.exchangeRate.create({ data: { pair: PAIR, rate, source: this.source.name, status: held ? 'held' : 'approved', reason: held ? `Moved ${move.toFixed(1)}% from ${last!.rate}` : null } });
      if (held) await this.jobs.alert(tx, 'exchange_rate_held', 'urgent', `The new rate ${rate} moved ${move.toFixed(1)}% and needs approval`, `fx-held:${rate}`);
      else if (!last?.rate.equals(rate)) await this.jobs.add(tx, 'prices.recalculate', { reason: `Exchange rate ${rate}` });
    });
  }
  /** Checkout carries on with the last approved rate. Staff are told. */
  async watchAge() {
    const { staleAfterHours } = await this.settings.get('fx');
    const last = await this.db.exchangeRate.findFirst({ where: { pair: PAIR, status: 'approved', source: { not: 'manual' } }, orderBy: { effectiveAt: 'desc' } });
    if (!last || Date.now() - last.effectiveAt.getTime() > staleAfterHours * 3_600_000) await this.jobs.alert(this.db, 'exchange_rate_stale', 'urgent', `No new exchange rate for over ${staleAfterHours} hours`, `fx-stale:${last?.id ?? 'none'}`);
  }

  async setManualRate(by: StaffMember, rate: string, reason: string, expiresAt: Date) {
    return this.db.$transaction(async (tx) => {
      const row = await tx.exchangeRate.create({ data: { pair: PAIR, rate, source: 'manual', status: 'approved', reason, expiresAt } });
      await this.audit.write(tx, by, 'exchange_rate.manual', 'exchange_rate', row.id, null, { rate, reason, expiresAt });
      await this.jobs.add(tx, 'prices.recalculate', { reason: `Manual exchange rate ${rate}` });
      await this.jobs.add(tx, 'prices.recalculate', { reason: 'Manual exchange rate ended' }, { at: new Date(expiresAt.getTime() + 1000) });
      return row;
    });
  }
  /** Rates are never edited, so approving one adds a copy. */
  async approveHeldRate(by: StaffMember, id: string) {
    return this.db.$transaction(async (tx) => {
      const held = await tx.exchangeRate.findFirst({ where: { id, status: 'held' } });
      if (!held) throw notFound('Held rate');
      const newer = await tx.exchangeRate.findFirst({ where: { pair: PAIR, status: 'approved', source: held.source, effectiveAt: { gt: held.effectiveAt } } });
      if (newer) throw conflict('newer_rate', 'A newer rate has already been approved');
      const row = await tx.exchangeRate.create({ data: { pair: PAIR, rate: held.rate, source: held.source, status: 'approved', reason: `Approved by ${by.name}` } });
      await tx.alert.updateMany({ where: { dedupeKey: `fx-held:${held.rate}`, resolvedAt: null }, data: { resolvedAt: new Date(), resolvedBy: by.name } });
      await this.audit.write(tx, by, 'exchange_rate.approved', 'exchange_rate', row.id, null, { rate: held.rate });
      await this.jobs.add(tx, 'prices.recalculate', { reason: `Exchange rate ${held.rate}` });
      return row;
    });
  }

  /** What prices would become with another default markup or other limits. Nothing is saved. Plans with their own rule or a price set by hand keep theirs. */
  async preview(next: { markupPercent: string; settings: PricingSettings }) {
    const [rate, rules, packages] = await Promise.all([
      this.currentRate(), this.db.pricingRule.findMany({ where: { active: true } }),
      this.db.package.findMany({ include: { prices: true, sources: { orderBy: { priority: 'asc' }, take: 1, include: { supplierPackage: { include: { costs: { orderBy: { validFrom: 'desc' }, take: 1 } } } } } }, orderBy: { title: 'asc' } }),
    ]);
    const all = rules.map((r) => ({ ...r, markupPercent: r.scope === 'global' ? next.markupPercent : r.markupPercent.toString(), markupFixed: r.markupFixed.toString() })), fx = rate.rate.toString();
    const items = packages.flatMap((p) => {
      const sp = p.sources[0]?.supplierPackage, c = sp?.costs[0], now = p.prices.find((x) => x.currency === 'NPR')?.amountMinor;
      if (!sp || !c || !now) return [];
      const cost = { net: c.netCost.toString(), minimum: c.minimumPrice?.toString() ?? null }, rule = pickRule(all, { packageId: p.id, destinationId: p.destinationId, supplierId: sp.supplierId });
      const prices = sellingPrices(cost, rule, fx, next.settings, Object.fromEntries(p.prices.map((x) => [x.currency, x.manualOverrideMinor])));
      const marked = new Decimal(cost.net).times(new Decimal(rule?.markupPercent ?? 0).div(100).plus(1)).plus(rule?.markupFixed ?? 0);
      return [{ id: p.id, title: p.title, days: p.validityDays, nowMinor: now, nprMinor: prices.NPR, usdMinor: prices.USD, marginPercent: marginPercent(cost.net, prices.NPR, 'NPR', fx), lifted: marked.times(fx).times(100).lt(lowestAllowed(cost, 'NPR', fx, next.settings)) }];
    });
    return { checked: items.length, changed: items.filter((i) => i.nowMinor !== i.nprMinor).length, lifted: items.filter((i) => i.lifted).length, items };
  }

  /** Works out every price again and stores the ones that changed, so pages only ever read stored prices. */
  async recalculate(reason: string, packageIds?: string[]) {
    const [s, rate, rules, packages] = await Promise.all([
      this.settings.get('pricing'), this.currentRate(), this.db.pricingRule.findMany({ where: { active: true } }),
      this.db.package.findMany({ where: { id: packageIds && { in: packageIds } }, include: { prices: true, sources: { orderBy: { priority: 'asc' }, take: 1, include: { supplierPackage: { include: { costs: { orderBy: { validFrom: 'desc' }, take: 1 } } } } } } }),
    ]);
    const changes: { packageId: string; currency: 'NPR' | 'USD'; amountMinor: number }[] = [];
    for (const p of packages) {
      const sp = p.sources[0]?.supplierPackage, c = sp?.costs[0];
      if (!sp || !c) continue;
      const rule = pickRule(rules.map((r) => ({ ...r, markupPercent: r.markupPercent.toString(), markupFixed: r.markupFixed.toString() })), { packageId: p.id, destinationId: p.destinationId, supplierId: sp.supplierId });
      const own = Object.fromEntries(p.prices.map((x) => [x.currency, x.manualOverrideMinor]));
      const next = sellingPrices({ net: c.netCost.toString(), minimum: c.minimumPrice?.toString() ?? null }, rule, rate.rate.toString(), s, own);
      for (const currency of ['NPR', 'USD'] as const) if (p.prices.find((x) => x.currency === currency)?.amountMinor !== next[currency]) changes.push({ packageId: p.id, currency, amountMinor: next[currency] });
    }
    for (let i = 0; i < changes.length; i += 200) {
      const part = changes.slice(i, i + 200);
      await this.db.$transaction([
        ...part.map((c) => this.db.packagePrice.upsert({ where: { packageId_currency: { packageId: c.packageId, currency: c.currency } }, create: c, update: { amountMinor: c.amountMinor } })),
        this.db.priceHistory.createMany({ data: part.map((c) => ({ ...c, reason })) }),
      ]);
    }
    log.info({ reason, checked: packages.length, changed: changes.length }, 'prices recalculated');
  }
}
