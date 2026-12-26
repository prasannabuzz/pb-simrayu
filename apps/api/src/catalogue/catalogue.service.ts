import { Inject, Injectable } from '@nestjs/common';
import { AppError, badRequest, notFound } from '../common/errors.ts';
import { Db, type Tx } from '../db/db.service.ts';
import type { Environment, Prisma } from '../generated/prisma/client.ts';
import type { PlanAttributes } from '../suppliers/adapter.ts';
import { Suppliers } from '../suppliers/registry.ts';
import type { Jobs } from '../jobs/jobs.service.ts';

const withPrices = { prices: true, destination: true } satisfies Prisma.PackageInclude;
type PackageRow = Prisma.PackageGetPayload<{ include: typeof withPrices }>;

/** On sale: shown by us, and the supplier can deliver it. One missed sync does not take a package off sale. */
export const onSale = {
  visible: true, prices: { some: {} }, destination: { visible: true },
  sources: { some: { supplierPackage: { availability: { not: 'discontinued' }, soldOutAt: null, supplier: { enabled: true, orderingPaused: false } } } },
} satisfies Prisma.PackageWhereInput;

/** What customers may see. Supplier names, costs and minimum prices are never here. */
export const packageView = (p: PackageRow) => ({
  id: p.id, slug: p.slug, title: p.title, kind: p.kind, destination: { slug: p.destination.slug, name: p.destination.name, kind: p.destination.kind, iso2: p.destination.iso2 },
  dataMb: p.dataMb, unlimited: p.isUnlimited, days: p.validityDays, voiceMinutes: p.voiceMinutes, sms: p.smsCount, network: p.network, has5g: p.has5g, hotspot: p.hotspot, rechargeable: p.rechargeable,
  activation: p.activationPolicy, fairUse: p.fairUse, featured: p.featured, price: Object.fromEntries(p.prices.map((x) => [x.currency, x.amountMinor])) as { NPR: number; USD: number },
});

@Injectable()
export class Catalogue {
  constructor(@Inject(Db) private readonly db: Db, @Inject(Suppliers) private readonly suppliers: Suppliers) {}

  async destinations(q: { kind?: 'country' | 'region' | 'global'; search?: string }) {
    const words = q.search?.trim();
    const [list, from] = await Promise.all([
      this.db.destination.findMany({
        where: { visible: true, kind: q.kind, packages: { some: { ...onSale, kind: 'sim' } }, ...(words && { OR: [{ name: { contains: words, mode: 'insensitive' } }, { iso2: { equals: words, mode: 'insensitive' } }, { covers: { some: { name: { contains: words, mode: 'insensitive' } } } }] }) },
        include: { covers: { select: { slug: true, name: true, iso2: true }, orderBy: { name: 'asc' } } }, orderBy: [{ popular: { sort: 'asc', nulls: 'last' } }, { name: 'asc' }],
      }),
      this.lowest(),
    ]);
    return list.map((d) => ({ slug: d.slug, name: d.name, kind: d.kind, iso2: d.iso2, note: d.note, tags: d.tags, popular: d.popular, covers: d.covers, fromPrice: from.get(d.id) ?? null }));
  }
  private async lowest() {
    const prices = await this.db.packagePrice.findMany({ where: { package: { ...onSale, kind: 'sim' } }, select: { currency: true, amountMinor: true, package: { select: { destinationId: true } } } });
    const out = new Map<string, { NPR: number; USD: number }>();
    for (const p of prices) {
      const e = out.get(p.package.destinationId) ?? { NPR: Infinity, USD: Infinity };
      e[p.currency] = Math.min(e[p.currency], p.amountMinor);
      out.set(p.package.destinationId, e);
    }
    return out;
  }
  async destination(slug: string) {
    const d = await this.db.destination.findFirst({
      where: { slug, visible: true }, include: {
        covers: { select: { slug: true, name: true, iso2: true }, orderBy: { name: 'asc' } }, coveredBy: { where: { visible: true }, select: { slug: true, name: true, kind: true } },
        packages: { where: { ...onSale, kind: 'sim' }, include: withPrices, orderBy: [{ validityDays: 'asc' }, { dataMb: { sort: 'asc', nulls: 'last' } }] },
      },
    });
    if (!d) throw notFound('Destination');
    return { slug: d.slug, name: d.name, kind: d.kind, iso2: d.iso2, note: d.note, seoTitle: d.seoTitle || null, seoText: d.seoText || null, tags: d.tags, covers: d.covers, alsoCoveredBy: d.coveredBy, packages: d.packages.map(packageView) };
  }
  async packages(featured?: boolean) {
    const list = await this.db.package.findMany({ where: { ...onSale, kind: 'sim', featured }, include: withPrices });
    return list.map(packageView).sort((a, b) => a.price.NPR - b.price.NPR).slice(0, 100);
  }
  async package(slug: string) {
    const p = await this.db.package.findFirst({ where: { slug, ...onSale, kind: 'sim' }, include: withPrices });
    if (!p) throw notFound('Plan');
    return packageView(p);
  }

  /** Top-ups for this eSIM. If the supplier can say what fits this exact eSIM, its answer wins over the catalogue. */
  async topUpsFor(esimId: string, tx: Tx = this.db) {
    const e = await tx.esim.findUniqueOrThrow({ where: { id: esimId }, include: { supplierOrder: { include: { item: true } } } });
    const parent = await tx.supplierPackage.findUniqueOrThrow({ where: { id: e.supplierOrder.item.supplierPackageId }, include: { supplier: true } });
    const fits = await this.whatFits(parent, e.iccid);
    const sources = { some: { supplierPackage: { ...onSale.sources.some.supplierPackage, supplierId: parent.supplierId, ...fits } } };
    return tx.package.findMany({ where: { ...onSale, kind: 'topup', sources }, include: withPrices, orderBy: { validityDays: 'asc' } });
  }

  private async whatFits(parent: { externalId: string; supplier: { code: string; environment: Environment } }, iccid: string): Promise<Prisma.SupplierPackageWhereInput> {
    if (!this.suppliers.connected(parent.supplier)) return { id: { in: [] } }; // It could not be delivered.
    const adapter = this.suppliers.for(parent.supplier);
    if (!adapter.listTopUps) return { parentExternalIds: { has: parent.externalId } };
    try { return { externalId: { in: await adapter.listTopUps(iccid) } }; }
    catch { throw new AppError(503, 'top_ups_unavailable', 'We cannot check which plans fit this eSIM right now. Please try again soon.'); }
  }

  async devices(search?: string) {
    const words = search?.trim().split(/\s+/).filter(Boolean).slice(0, 5) ?? [];
    return this.db.deviceModel.findMany({ where: { AND: words.map((w) => ({ OR: [{ brand: { contains: w, mode: 'insensitive' as const } }, { model: { contains: w, mode: 'insensitive' as const } }] })) }, select: { brand: true, model: true, support: true, note: true }, orderBy: [{ brand: 'asc' }, { model: 'asc' }], take: 100 });
  }

  /** Makes our own packages from supplier ones. They stay hidden until someone shows them. */
  async importPackages(tx: Tx, jobs: Jobs, supplierPackageIds: string[], options: { visible?: boolean; slug?: (externalId: string) => string; featured?: (raw: unknown) => boolean } = {}) {
    const list = await tx.supplierPackage.findMany({ where: { id: { in: supplierPackageIds }, sources: { none: {} } }, include: { location: true } });
    const unmapped = list.find((p) => !p.location.destinationId);
    if (unmapped) throw badRequest('unmapped_location', `Match the supplier's location "${unmapped.location.name}" to a destination first`);
    for (const p of list) {
      const a = p.attributes as unknown as PlanAttributes;
      await tx.package.create({
        data: {
          slug: options.slug?.(p.externalId) ?? `${p.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${p.id.slice(-6)}`, title: p.title, kind: p.kind, destinationId: p.location.destinationId!,
          dataMb: a.unlimited ? null : a.dataMb, isUnlimited: a.unlimited, validityDays: a.days, voiceMinutes: a.voiceMinutes, smsCount: a.sms, network: p.operator, has5g: a.has5g, hotspot: a.hotspot, rechargeable: a.rechargeable,
          activationPolicy: a.activation, fairUse: a.fairUse, visible: options.visible ?? false, featured: options.featured?.(p.raw) ?? false, sources: { create: { supplierPackageId: p.id } },
        },
      });
    }
    if (list.length) await jobs.add(tx, 'prices.recalculate', { reason: 'New packages' });
    return list.length;
  }
}
