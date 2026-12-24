import { Inject, Injectable } from '@nestjs/common';
import { log } from '../common/context.ts';
import { conflict } from '../common/errors.ts';
import { Db } from '../db/db.service.ts';
import type { Prisma } from '../generated/prisma/client.ts';
import { Jobs } from '../jobs/jobs.service.ts';
import type { NormalizedPackage, SupplierAdapter } from '../suppliers/adapter.ts';
import { Suppliers } from '../suppliers/registry.ts';

const MAX_LOSS = 0.2, MISSES_BEFORE_DISCONTINUED = 3, SOLD_OUT_FOR_MS = 6 * 3_600_000;

/** Copies a supplier's catalogue. Writes only to supplier_* tables, so it can never change our names, prices or visibility. */
@Injectable()
export class CatalogueSync {
  constructor(@Inject(Db) private readonly db: Db, @Inject(Jobs) private readonly jobs: Jobs, @Inject(Suppliers) private readonly suppliers: Suppliers) {
    jobs.every('catalogue-sync', 3_600_000, async () => { for (const a of this.suppliers.all()) await this.run(a.code).catch((err) => log.error({ err, supplier: a.code }, 'catalogue sync did not start')); });
  }

  /** `force` accepts a run that lost many packages, after a person has looked at it. */
  async run(code: string, force = false) {
    const adapter = this.suppliers.get(code);
    const supplier = await this.db.supplier.upsert({ where: { code }, create: { code, name: adapter.name, environment: adapter.environment }, update: {} });
    if (supplier.environment !== adapter.environment) throw conflict('environment_changed', `${supplier.name} is stored as ${supplier.environment}, but its credentials are ${adapter.environment}`);
    // A run that has been "running" for 15 minutes belonged to a process that stopped.
    const [run] = await this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM supplier WHERE id = ${supplier.id}::uuid FOR UPDATE`;
      if (await tx.supplierSyncRun.count({ where: { supplierId: supplier.id, status: 'running', startedAt: { gt: new Date(Date.now() - 15 * 60_000) } } })) return [null];
      return [await tx.supplierSyncRun.create({ data: { supplierId: supplier.id, status: 'running' } })];
    });
    if (!run) throw conflict('already_running', 'A sync is already running');
    const finish = (status: string, data: Prisma.SupplierSyncRunUpdateInput = {}) => this.db.supplierSyncRun.update({ where: { id: run.id }, data: { ...data, status, finishedAt: new Date() } });
    try {
      const seen = await collect(adapter);
      const known = await this.db.supplierPackage.findMany({ where: { supplierId: supplier.id }, include: { costs: { orderBy: { validFrom: 'desc' }, take: 1 } } });
      const live = known.filter((k) => k.availability === 'active'), gone = known.filter((k) => k.availability !== 'discontinued' && !seen.has(k.externalId));
      const lost = live.filter((k) => !seen.has(k.externalId)).length;
      if (!force && live.length && lost / live.length > MAX_LOSS) {
        await this.jobs.alert(this.db, 'sync_held', 'urgent', `${adapter.name} sync stopped: ${lost} of ${live.length} packages were missing`, `sync:${run.id}`);
        return finish('held', { seen: seen.size, missing: lost, detail: 'Too many packages were missing. Nothing was changed.' });
      }
      const counts = await this.save(supplier.id, [...seen.values()], new Map(known.map((k) => [k.externalId, k])));
      await this.db.supplierPackage.updateMany({ where: { id: { in: gone.filter((g) => g.missedSyncs + 1 < MISSES_BEFORE_DISCONTINUED).map((g) => g.id) } }, data: { availability: 'missing', missedSyncs: { increment: 1 } } });
      await this.db.supplierPackage.updateMany({ where: { id: { in: gone.filter((g) => g.missedSyncs + 1 >= MISSES_BEFORE_DISCONTINUED).map((g) => g.id) } }, data: { availability: 'discontinued', missedSyncs: { increment: 1 } } });
      if (counts.costs) await this.jobs.add(this.db, 'prices.recalculate', { reason: 'Supplier cost changed' });
      return await finish('done', { seen: seen.size, added: counts.added, changed: counts.costs, missing: gone.length });
    } catch (err) {
      log.error({ err, supplier: code }, 'catalogue sync failed');
      await this.jobs.alert(this.db, 'sync_failed', 'urgent', `${adapter.name} sync failed`, `sync:${run.id}`);
      return finish('failed', { detail: String(err).slice(0, 500) });
    }
  }

  private async save(supplierId: string, list: NormalizedPackage[], known: Map<string, Prisma.SupplierPackageGetPayload<{ include: { costs: true } }>>) {
    const locations = new Map(list.map((p) => [p.location.externalId, p.location]));
    const ids = new Map<string, string>();
    for (const l of locations.values()) ids.set(l.externalId, (await this.db.supplierLocation.upsert({ where: { supplierId_externalId: { supplierId, externalId: l.externalId } }, create: { supplierId, ...l }, update: { name: l.name, iso2: l.iso2 } })).id);
    let added = 0, costs = 0;
    for (let i = 0; i < list.length; i += 100) {
      await this.db.$transaction(async (tx) => {
        for (const p of list.slice(i, i + 100)) {
          const old = known.get(p.externalId);
          const data = { locationId: ids.get(p.location.externalId)!, kind: p.kind, parentExternalIds: p.parentExternalIds, title: p.title, operator: p.operator, attributes: p.attributes as object, raw: p.raw as object, availability: 'active' as const, missedSyncs: 0, lastSeenAt: new Date() };
          const soldOut = old?.soldOutAt && Date.now() - old.soldOutAt.getTime() < SOLD_OUT_FOR_MS ? old.soldOutAt : null;
          const row = old ? await tx.supplierPackage.update({ where: { id: old.id }, data: { ...data, soldOutAt: soldOut } }) : await tx.supplierPackage.create({ data: { supplierId, externalId: p.externalId, ...data } });
          if (!old) added++;
          const c = old?.costs[0], same = (a: { equals(x: string): boolean } | null | undefined, b: string | null) => (b === null ? !a : !!a?.equals(b));
          if (c && same(c.netCost, p.netCost) && same(c.minimumPrice, p.minimumPrice) && same(c.recommendedRetail, p.recommendedRetail)) continue;
          await tx.supplierPackageCost.create({ data: { supplierPackageId: row.id, netCost: p.netCost, recommendedRetail: p.recommendedRetail, minimumPrice: p.minimumPrice, currency: p.currency } });
          costs++;
        }
      }, { timeout: 30_000 });
    }
    return { added, costs };
  }
}

async function collect(adapter: SupplierAdapter) {
  const seen = new Map<string, NormalizedPackage>();
  for await (const p of adapter.syncCatalogue()) seen.set(p.externalId, p);
  return seen;
}
