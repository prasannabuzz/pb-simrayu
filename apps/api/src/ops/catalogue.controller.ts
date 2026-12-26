import { Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post, Put } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { Catalogue } from '../catalogue/catalogue.service.ts';
import { CatalogueSync } from '../catalogue/sync.service.ts';
import { AppError, badRequest, conflict, isUniqueViolation, notFound } from '../common/errors.ts';
import { Id, page, paged, text, ZBody, ZQuery } from '../common/zod.ts';
import { Db, type Tx } from '../db/db.service.ts';
import type { Prisma } from '../generated/prisma/client.ts';
import { DestinationKind } from '../generated/prisma/enums.ts';
import { Audit } from '../identity/audit.service.ts';
import { CurrentStaff, Staff, type StaffMember } from '../identity/auth.ts';
import type { Permission } from '../identity/permissions.ts';
import { Jobs } from '../jobs/jobs.service.ts';
import { Settings, SETTINGS, type SettingKey } from '../platform-settings.ts';
import { Suppliers } from '../suppliers/registry.ts';
import { lowestAllowed, marginPercent, money } from '../pricing/engine.ts';
import { Pricing } from '../pricing/pricing.service.ts';

const decimal = (max: number) => z.string().regex(/^\d{1,8}(\.\d{1,4})?$/, 'Enter a number such as 40 or 0.50').refine((v) => Number(v) <= max, `Use ${max} or less`);
const packages = page.extend({ search: z.string().trim().max(100).optional(), destination: z.string().max(100).optional(), visible: z.stringbool().optional(), kind: z.enum(['sim', 'topup']).optional(), place: z.enum(DestinationKind).optional() });
const supplierPackages = page.extend({ search: z.string().trim().max(100).optional(), notImported: z.stringbool().optional() });
const editPackage = z.object({ title: text(150).optional(), visible: z.boolean().optional(), featured: z.boolean().optional(), fairUse: z.string().max(500).nullable().optional() });
const importBody = z.object({ supplierPackageIds: z.array(z.uuid()).min(1).max(500) });
const manualPrice = z.object({ currency: z.enum(['NPR', 'USD']), amountMinor: z.number().int().positive().max(100_000_000).nullable().describe('Null goes back to the calculated price') });
const destination = z.object({ name: text(100).optional(), note: z.string().max(500).optional(), popular: z.number().int().min(1).nullable().optional(), visible: z.boolean().optional(), tags: z.array(text(40)).max(10).optional() });
const mapLocation = z.object({ destinationId: z.uuid().nullable() });
const supplierBody = z.object({ enabled: z.boolean().optional(), orderingPaused: z.boolean().optional(), reason: text(300, 'Give a reason') });
const matchBody = z.object({ createMissing: z.boolean().default(false).describe('Also add countries we do not have yet. They start hidden') });
const syncBody = z.object({ acceptLargeLoss: z.boolean().default(false).describe('Only after checking why a sync was held') });
const rule = z.object({ scope: z.enum(['global', 'supplier', 'destination', 'package']), targetId: z.uuid().nullable(), markupPercent: decimal(500), markupFixed: decimal(1000).default('0').describe('US dollars') });
const tryPricing = z.object({ markupPercent: decimal(500), minMarginPercent: SETTINGS.pricing.shape.minMarginPercent.unwrap().optional(), fxBufferPercent: SETTINGS.pricing.shape.fxBufferPercent.unwrap().optional() });
const manualRate = z.object({ rate: z.string().regex(/^\d{2,3}(\.\d{1,6})?$/, 'Enter a rate such as 148.10'), reason: text(300, 'Give a reason'), expiresAt: z.coerce.date() });
const coupon = z.object({ code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{3,20}$/, 'Use 3 to 20 letters and numbers'), percent: z.number().min(1).max(90), startsAt: z.coerce.date(), endsAt: z.coerce.date(), maxUses: z.number().int().positive().nullable(), perEmail: z.number().int().min(1).max(100).default(1), destinations: z.array(z.string().max(100)).max(300).default([]) }).refine((c) => c.endsAt > c.startsAt, { path: ['endsAt'], message: 'Choose an end after the start' });
const settingBody = z.object({ value: z.unknown() });
const editCoupon = z.object({ active: z.boolean().optional(), endsAt: z.coerce.date().optional(), maxUses: z.number().int().positive().nullable().optional() });

@ApiTags('Operations: catalogue and pricing')
@Controller('ops')
export class OpsCatalogueController {
  constructor(@Inject(Db) private readonly db: Db, @Inject(Catalogue) private readonly catalogue: Catalogue, @Inject(CatalogueSync) private readonly sync: CatalogueSync, @Inject(Pricing) private readonly pricing: Pricing, @Inject(Settings) private readonly settings: Settings, @Inject(Jobs) private readonly jobs: Jobs, @Inject(Audit) private readonly audit: Audit, @Inject(Suppliers) private readonly connections: Suppliers) {}

  // ── Suppliers ──
  @ApiOperation({ summary: 'Suppliers and their last syncs. `connected` is false when the credentials are missing. Credit appears only for roles that may see costs or finance' })
  @Staff('suppliers.view') @Get('suppliers')
  async suppliers(@CurrentStaff() by: StaffMember) {
    const list = await this.db.supplier.findMany({ include: { syncRuns: { orderBy: { startedAt: 'desc' }, take: 10 }, _count: { select: { packages: true } } }, orderBy: { name: 'asc' } });
    return list.map((s) => ({ ...withoutCredit(s, by), connected: this.connections.connected(s) }));
  }
  @ApiOperation({ summary: 'Switch a supplier off, or pause and resume ordering' })
  @Staff('suppliers.manage') @Patch('suppliers/:id')
  async editSupplier(@Id() id: string, @CurrentStaff() by: StaffMember, @ZBody(supplierBody) b: z.infer<typeof supplierBody>) {
    return this.db.$transaction(async (tx) => {
      const before = await tx.supplier.findUniqueOrThrow({ where: { id } });
      const after = await tx.supplier.update({ where: { id }, data: { enabled: b.enabled, orderingPaused: b.orderingPaused, ...(b.orderingPaused !== undefined && { pausedReason: b.orderingPaused ? b.reason : null }) } });
      if (b.orderingPaused === false) await tx.alert.updateMany({ where: { kind: 'ordering_paused', resolvedAt: null }, data: { resolvedAt: new Date(), resolvedBy: by.name } });
      await this.audit.write(tx, by, 'supplier.changed', 'supplier', id, { enabled: before.enabled, orderingPaused: before.orderingPaused }, b);
      return withoutCredit(after, by);
    });
  }
  @Staff('suppliers.manage') @Post('suppliers/:id/sync')
  async runSync(@Id() id: string, @CurrentStaff() by: StaffMember, @ZBody(syncBody) b: z.infer<typeof syncBody>) {
    const s = await this.db.supplier.findUniqueOrThrow({ where: { id } });
    await this.audit.write(this.db, by, 'supplier.sync', 'supplier', id, null, b);
    return this.sync.run(s.code, b.acceptLargeLoss);
  }
  @ApiOperation({ summary: 'What the supplier offers. Costs appear only for roles that may see them' })
  @Staff('suppliers.view') @Get('suppliers/:id/packages')
  async supplierPackages(@Id() supplierId: string, @CurrentStaff() by: StaffMember, @ZQuery(supplierPackages) q: z.infer<typeof supplierPackages>) {
    const where: Prisma.SupplierPackageWhereInput = { supplierId, ...(q.search && { title: { contains: q.search, mode: 'insensitive' } }), ...(q.notImported && { sources: { none: {} } }) };
    const [items, total] = await Promise.all([this.db.supplierPackage.findMany({ where, omit: { raw: true }, include: { location: { include: { destination: { select: { id: true, name: true } } } }, ...(by.permissions.has('costs.view') && { costs: { orderBy: { validFrom: 'desc' as const }, take: 1 } }) }, orderBy: { title: 'asc' }, ...paged(q) }), this.db.supplierPackage.count({ where })]);
    return { items, total };
  }
  @Staff('suppliers.view') @Get('suppliers/:id/locations') locations(@Id() supplierId: string) { return this.db.supplierLocation.findMany({ where: { supplierId }, include: { destination: { select: { id: true, name: true, slug: true } } }, orderBy: { name: 'asc' } }); }
  @ApiOperation({ summary: 'Match a supplier’s location to one of our destinations' })
  @Staff('catalogue.edit') @Put('supplier-locations/:id/destination')
  mapLocation(@Id() id: string, @CurrentStaff() by: StaffMember, @ZBody(mapLocation) b: z.infer<typeof mapLocation>) {
    return this.db.$transaction(async (tx) => {
      const before = await tx.supplierLocation.findUniqueOrThrow({ where: { id } }), after = await tx.supplierLocation.update({ where: { id }, data: b });
      await this.audit.write(tx, by, 'location.matched', 'supplier_location', id, { destinationId: before.destinationId }, b);
      return after;
    });
  }
  @ApiOperation({ summary: 'Match every country by its ISO code in one step. Regions still need a person' })
  @Staff('catalogue.edit') @HttpCode(200) @Post('suppliers/:id/match-countries')
  matchCountries(@Id() id: string, @CurrentStaff() by: StaffMember, @ZBody(matchBody) b: z.infer<typeof matchBody>) {
    return this.db.$transaction(async (tx) => {
      await tx.supplier.findUniqueOrThrow({ where: { id } });
      const open = await tx.supplierLocation.findMany({ where: { supplierId: id, destinationId: null }, orderBy: { name: 'asc' } });
      const ours = new Map((await tx.destination.findMany({ where: { iso2: { not: null } } })).map((d) => [d.iso2!.toLowerCase(), d.id])), slugs = new Set((await tx.destination.findMany({ select: { slug: true } })).map((d) => d.slug));
      let matched = 0, created = 0;
      for (const l of open) {
        const iso2 = l.kind === 'country' && l.iso2 ? l.iso2.toLowerCase() : null;
        if (!iso2) continue;
        let destinationId = ours.get(iso2);
        if (!destinationId && b.createMissing) {
          const name = slugOf(l.name), slug = !name || slugs.has(name) ? `${name || 'country'}-${iso2}` : name;
          destinationId = (await tx.destination.create({ data: { slug, name: l.name, kind: 'country', iso2, visible: false } })).id;
          ours.set(iso2, destinationId); slugs.add(slug); created++;
        }
        if (!destinationId) continue;
        await tx.supplierLocation.update({ where: { id: l.id }, data: { destinationId } });
        matched++;
      }
      const result = { matched, created, left: open.length - matched };
      await this.audit.write(tx, by, 'locations.matched', 'supplier', id, null, { ...b, ...result });
      return result;
    }, { timeout: 60_000 });
  }

  // ── Our catalogue ──
  @Staff('pricing.view') @Get('packages')
  async packages(@CurrentStaff() by: StaffMember, @ZQuery(packages) q: z.infer<typeof packages>) {
    const where: Prisma.PackageWhereInput = { visible: q.visible, kind: q.kind, ...((q.destination || q.place) && { destination: { slug: q.destination, kind: q.place } }), ...(q.search && { title: { contains: q.search, mode: 'insensitive' } }) };
    const [rows, total, rate] = await Promise.all([this.db.package.findMany({ where, include: { prices: true, destination: { select: { slug: true, name: true, iso2: true, _count: { select: { covers: true } } } }, sources: { orderBy: { priority: 'asc' }, include: { supplierPackage: { omit: { raw: true }, include: { supplier: { select: { name: true } }, costs: { orderBy: { validFrom: 'desc' }, take: 1 } } } } } }, orderBy: [{ destination: { name: 'asc' } }, { title: 'asc' }], ...paged(q) }), this.db.package.count({ where }), this.pricing.currentRate()]);
    const costs = by.permissions.has('costs.view');
    return { total, items: rows.map(({ sources, ...p }) => {
      const sp = sources[0]?.supplierPackage, c = sp?.costs[0];
      return { ...p, supplier: sp && { name: sp.supplier.name, externalId: sp.externalId, availability: sp.availability, soldOutAt: sp.soldOutAt }, ...(costs && c && { cost: { net: c.netCost, minimum: c.minimumPrice, currency: c.currency }, prices: p.prices.map((x) => ({ ...x, marginPercent: marginPercent(c.netCost.toString(), x.amountMinor, x.currency, rate.rate.toString()) })) }) };
    }) };
  }
  @ApiOperation({ summary: 'Add supplier packages to our catalogue. They start hidden' })
  @Staff('catalogue.edit') @Post('packages/import')
  import(@CurrentStaff() by: StaffMember, @ZBody(importBody) b: z.infer<typeof importBody>) {
    return this.db.$transaction(async (tx) => { const added = await this.catalogue.importPackages(tx, this.jobs, b.supplierPackageIds); await this.audit.write(tx, by, 'packages.imported', 'package', 'many', null, { added, ...b }); return { added }; }, { timeout: 60_000 });
  }
  @Staff('catalogue.edit') @Patch('packages/:id')
  editPackage(@Id() id: string, @CurrentStaff() by: StaffMember, @ZBody(editPackage) b: z.infer<typeof editPackage>) {
    return this.db.$transaction(async (tx) => {
      const before = await tx.package.findUniqueOrThrow({ where: { id }, include: { prices: true } });
      if (b.visible && before.prices.length < 2) throw conflict('no_price', 'This package has no price yet');
      const after = await tx.package.update({ where: { id }, data: b });
      await this.audit.write(tx, by, 'package.changed', 'package', id, pick(before, b), b);
      return after;
    });
  }
  @ApiOperation({ summary: 'Set a price by hand. It cannot go below the supplier’s minimum or our minimum margin' })
  @Staff('pricing.edit') @HttpCode(204) @Put('packages/:id/manual-price')
  async manualPrice(@Id() id: string, @CurrentStaff() by: StaffMember, @ZBody(manualPrice) b: z.infer<typeof manualPrice>) {
    const p = await this.db.package.findUniqueOrThrow({ where: { id }, include: { prices: { where: { currency: b.currency } }, sources: { orderBy: { priority: 'asc' }, take: 1, include: { supplierPackage: { include: { costs: { orderBy: { validFrom: 'desc' }, take: 1 } } } } } } });
    const c = p.sources[0]?.supplierPackage.costs[0], now = p.prices[0];
    if (!c || !now) throw conflict('no_price', 'This package has no price yet');
    const lowest = lowestAllowed({ net: c.netCost.toString(), minimum: c.minimumPrice?.toString() ?? null }, b.currency, (await this.pricing.currentRate()).rate.toString(), await this.settings.get('pricing'));
    if (b.amountMinor !== null && b.amountMinor < lowest) throw badRequest('too_low', `The lowest price allowed is ${money(lowest, b.currency)}`, { amountMinor: `The lowest price allowed is ${money(lowest, b.currency)}` });
    await this.db.$transaction(async (tx) => {
      await tx.packagePrice.update({ where: { packageId_currency: { packageId: id, currency: b.currency } }, data: { manualOverrideMinor: b.amountMinor } });
      await this.audit.write(tx, by, 'price.manual', 'package', id, { currency: b.currency, amountMinor: now.amountMinor, manual: now.manualOverrideMinor }, b);
    });
    await this.pricing.recalculate(`Manual price by ${by.name}`, [id]);
  }
  @Staff('pricing.view') @Get('packages/:id/price-history') history(@Id() packageId: string) { return this.db.priceHistory.findMany({ where: { packageId }, orderBy: { at: 'desc' }, take: 200 }); }

  @Staff('pricing.view') @Get('destinations') destinations() { return this.db.destination.findMany({ include: { _count: { select: { packages: true } } }, orderBy: { name: 'asc' } }); }
  @Staff('catalogue.edit') @Patch('destinations/:id')
  editDestination(@Id() id: string, @CurrentStaff() by: StaffMember, @ZBody(destination) b: z.infer<typeof destination>) {
    return this.db.$transaction(async (tx) => { const before = await tx.destination.findUniqueOrThrow({ where: { id } }), after = await tx.destination.update({ where: { id }, data: b }); await this.audit.write(tx, by, 'destination.changed', 'destination', id, pick(before, b), b); return after; });
  }

  // ── Pricing rules and exchange rates ──
  @Staff('pricing.view') @Get('pricing-rules') rules() { return this.db.pricingRule.findMany({ where: { active: true }, orderBy: { createdAt: 'asc' } }); }
  @ApiOperation({ summary: 'Set the markup for everything, a supplier, a destination or one package. Replaces the rule already there' })
  @Staff('pricing.edit') @Put('pricing-rules')
  setRule(@CurrentStaff() by: StaffMember, @ZBody(rule) b: z.infer<typeof rule>) {
    if ((b.scope === 'global') !== (b.targetId === null)) throw badRequest('bad_target', b.scope === 'global' ? 'The global rule has no target' : 'Choose what this rule applies to');
    return this.db.$transaction(async (tx) => {
      if (b.targetId && !(await exists(tx, b.scope, b.targetId))) throw notFound('Rule target');
      const before = await tx.pricingRule.findFirst({ where: { scope: b.scope, targetId: b.targetId, active: true } });
      if (before) await tx.pricingRule.update({ where: { id: before.id }, data: { active: false } });
      const after = await tx.pricingRule.create({ data: b });
      await this.audit.write(tx, by, 'pricing_rule.set', 'pricing_rule', after.id, before, after);
      await this.jobs.add(tx, 'prices.recalculate', { reason: `Pricing rule changed by ${by.name}` });
      return after;
    });
  }
  @ApiOperation({ summary: 'See what another default markup or other limits would do. Saves nothing' })
  @Staff('costs.view') @HttpCode(200) @Post('pricing-preview')
  async preview(@ZBody(tryPricing) b: z.infer<typeof tryPricing>) { return this.pricing.preview({ markupPercent: b.markupPercent, settings: { ...(await this.settings.get('pricing')), ...(b.minMarginPercent && { minMarginPercent: b.minMarginPercent }), ...(b.fxBufferPercent && { fxBufferPercent: b.fxBufferPercent }) } }); }
  @Staff('pricing.edit') @HttpCode(204) @Delete('pricing-rules/:id')
  async removeRule(@Id() id: string, @CurrentStaff() by: StaffMember) {
    await this.db.$transaction(async (tx) => {
      const before = await tx.pricingRule.findFirst({ where: { id, active: true } });
      if (!before) throw notFound('Rule');
      if (before.scope === 'global') throw conflict('global_rule', 'The global rule can be changed but not removed');
      await tx.pricingRule.update({ where: { id }, data: { active: false } });
      await this.audit.write(tx, by, 'pricing_rule.removed', 'pricing_rule', id, before);
      await this.jobs.add(tx, 'prices.recalculate', { reason: `Pricing rule removed by ${by.name}` });
    });
  }
  @Staff('pricing.view') @Get('exchange-rates') async rates() { return { current: await this.pricing.currentRate(), history: await this.db.exchangeRate.findMany({ orderBy: { effectiveAt: 'desc' }, take: 100 }) }; }
  @Staff('pricing.edit') @Post('exchange-rates')
  setRate(@CurrentStaff() by: StaffMember, @ZBody(manualRate) b: z.infer<typeof manualRate>) {
    if (b.expiresAt <= new Date() || b.expiresAt.getTime() > Date.now() + 31 * 86_400_000) throw badRequest('bad_expiry', 'Choose an end within the next 31 days', { expiresAt: 'Choose an end within the next 31 days' });
    return this.pricing.setManualRate(by, b.rate, b.reason, b.expiresAt);
  }
  @Staff('pricing.edit') @Post('exchange-rates/:id/approve') approveRate(@Id() id: string, @CurrentStaff() by: StaffMember) { return this.pricing.approveHeldRate(by, id); }

  // ── Coupons ──
  @Staff('promotions.edit') @Get('coupons') coupons() { return this.db.coupon.findMany({ where: { kind: 'promotion' }, include: { _count: { select: { redemptions: { where: { status: { not: 'released' } } } } } }, orderBy: { startsAt: 'desc' } }); }
  @Staff('promotions.edit') @Post('coupons')
  async addCoupon(@CurrentStaff() by: StaffMember, @ZBody(coupon) b: z.infer<typeof coupon>) {
    try { return await this.db.$transaction(async (tx) => { const c = await tx.coupon.create({ data: b }); await this.audit.write(tx, by, 'coupon.created', 'coupon', c.id, null, b); return c; }); }
    catch (e) { throw isUniqueViolation(e) ? conflict('code_taken', 'That code already exists') : e; }
  }
  @Staff('promotions.edit') @Patch('coupons/:id')
  editCoupon(@Id() id: string, @CurrentStaff() by: StaffMember, @ZBody(editCoupon) b: z.infer<typeof editCoupon>) {
    return this.db.$transaction(async (tx) => { const before = await tx.coupon.findUniqueOrThrow({ where: { id, kind: 'promotion' } }), after = await tx.coupon.update({ where: { id }, data: b }); await this.audit.write(tx, by, 'coupon.changed', 'coupon', id, pick(before, b), b); return after; });
  }

  // ── Settings ──
  @Staff('finance.view') @Get('settings') async allSettings() { return Object.fromEntries(await Promise.all((Object.keys(SETTINGS) as SettingKey[]).map(async (k) => [k, await this.settings.get(k)]))); }
  @ApiOperation({ summary: 'Change one group: pricing, fx, suppliers, payment_methods, bank_account, feedback or app' })
  @Staff('finance.edit') @Put('settings/:key')
  async setSetting(@Param('key') key: string, @CurrentStaff() by: StaffMember, @ZBody(settingBody) b: z.infer<typeof settingBody>) {
    // Friend codes have their own page, because changing the discount also changes the codes.
    if (!Object.hasOwn(SETTINGS, key) || key === 'referrals') throw notFound('Setting');
    const k = key as SettingKey, need: Permission = k === 'pricing' || k === 'fx' ? 'pricing.edit' : 'finance.edit';
    if (!by.permissions.has(need)) throw new AppError(403, 'forbidden', 'Your role does not allow this');
    const parsed = SETTINGS[k].safeParse(b.value);
    if (!parsed.success) throw badRequest('invalid', 'Check the highlighted details', Object.fromEntries(parsed.error.issues.map((i) => [i.path.join('.') || '_', i.message])));
    await this.db.$transaction(async (tx) => {
      const before = await this.settings.get(k, tx);
      await this.settings.set(tx, k, parsed.data as never);
      await this.audit.write(tx, by, 'setting.changed', 'setting', k, { value: before }, { value: parsed.data });
      if (k === 'pricing') await this.jobs.add(tx, 'prices.recalculate', { reason: `Pricing settings changed by ${by.name}` });
    });
    return this.settings.get(k);
  }
}
const slugOf = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const withoutCredit = <T extends { creditBalance: unknown; creditCurrency: unknown }>({ creditBalance, creditCurrency, ...s }: T, by: StaffMember) => ({ ...s, ...((by.permissions.has('costs.view') || by.permissions.has('finance.view')) && { creditBalance, creditCurrency }) });
const pick = (from: object, keys: object) => Object.fromEntries(Object.keys(keys).map((k) => [k, (from as Record<string, unknown>)[k]]));
const exists = async (tx: Tx, scope: string, id: string) => !!(scope === 'supplier' ? await tx.supplier.count({ where: { id } }) : scope === 'destination' ? await tx.destination.count({ where: { id } }) : await tx.package.count({ where: { id } }));
