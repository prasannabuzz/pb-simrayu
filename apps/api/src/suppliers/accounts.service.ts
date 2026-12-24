import { Inject, Injectable } from '@nestjs/common';
import { Decimal } from 'decimal.js';
import { log } from '../common/context.ts';
import { AppError, badRequest, conflict, isUniqueViolation, notFound } from '../common/errors.ts';
import { Db } from '../db/db.service.ts';
import { Audit } from '../identity/audit.service.ts';
import type { StaffMember } from '../identity/auth.ts';
import { Jobs } from '../jobs/jobs.service.ts';
import { Settings } from '../platform-settings.ts';
import type { RefundReason, SupplierRefundResult } from './adapter.ts';
import { Suppliers } from './registry.ts';

const HOUR = 3_600_000, DAY = 24 * HOUR, GIVEN_UP_AFTER_MS = 10 * 60_000;

/** Our own account with each supplier: the prepaid credit, and asking for some of it back. Customer refunds are separate, in payments/refunds.service.ts. */
@Injectable()
export class SupplierAccounts {
  constructor(
    @Inject(Db) private readonly db: Db, @Inject(Jobs) private readonly jobs: Jobs, @Inject(Suppliers) private readonly suppliers: Suppliers,
    @Inject(Settings) private readonly settings: Settings, @Inject(Audit) private readonly audit: Audit,
  ) {
    jobs.every('supplier-credit', HOUR, () => this.checkCredit());
  }

  /** Warns once a day while credit is low, before orders start to fail. */
  async checkCredit() {
    const { lowCreditUsd } = await this.settings.get('suppliers');
    for (const s of await this.db.supplier.findMany({ where: { enabled: true } })) {
      if (!this.suppliers.connected(s)) continue;
      const credit = await this.suppliers.for(s).getCredit?.().catch((err) => { log.warn({ err, supplier: s.code }, 'could not read supplier credit'); });
      if (!credit) continue;
      await this.db.supplier.update({ where: { id: s.id }, data: { creditBalance: credit.amount, creditCurrency: credit.currency, creditCheckedAt: new Date() } });
      if (s.environment === 'sandbox' || credit.currency !== 'USD' || new Decimal(credit.amount).gte(lowCreditUsd)) continue;
      await this.jobs.alert(this.db, 'low_credit', 'urgent', `${s.name} credit is below USD ${lowCreditUsd}. Orders stop when it runs out.`, `credit:${s.id}:${new Date().toISOString().slice(0, 10)}`);
    }
  }

  /** Asks the supplier to return the cost of unused eSIMs. Our own checks come first, because a supplier can restrict us for bad requests. */
  async requestRefund(by: StaffMember, orderId: string, b: { esimIds: string[]; reason: RefundReason; notes: string }) {
    const ids = [...new Set(b.esimIds)];
    const esims = await this.db.esim.findMany({ where: { id: { in: ids }, supplierOrder: { item: { orderId } } }, include: { supplierOrder: { include: { supplier: true } } } });
    if (!esims.length || esims.length !== ids.length) throw notFound('eSIM');
    const { supplier, settledAt } = esims[0]!.supplierOrder;
    if (!this.suppliers.connected(supplier)) throw conflict('not_connected', `${supplier.name} is not connected`);
    const adapter = this.suppliers.for(supplier), rules = adapter.refundRules;
    if (!adapter.requestRefund || !adapter.getUsage || !rules) throw conflict('not_supported', `${supplier.name} does not take refund requests from here`);
    if (ids.length > rules.maxEsims) throw badRequest('too_many', `Ask for ${rules.maxEsims} eSIMs or fewer at a time`);
    if (!settledAt || Date.now() - settledAt.getTime() > rules.days * DAY) throw conflict('too_old', `${supplier.name} only refunds within ${rules.days} days`);
    if (await this.db.orderItem.count({ where: { topUpEsimId: { in: ids }, supplierOrders: { some: { status: 'fulfilled' } } } })) throw conflict('topped_up', 'Data was added to this eSIM. Ask the supplier directly.');
    for (const e of esims) {
      const usage = await adapter.getUsage(e.iccid).catch(() => null);
      if (!usage || usage.status === 'unavailable') throw new AppError(503, 'usage_unavailable', 'The supplier cannot say whether this eSIM was used. Try again later.');
      if (usage.status !== 'not_active') throw conflict('used', `eSIM ${e.iccid} is in use or has ended, so the supplier will not refund it`);
    }

    // Saved before the supplier is asked, so a crash cannot hide a request. One left behind counts as unknown.
    await this.db.supplierRefund.updateMany({ where: { esimId: { in: ids }, status: 'sending', createdAt: { lt: new Date(Date.now() - GIVEN_UP_AFTER_MS) } }, data: { status: 'unknown' } });
    const rows = await this.db.$transaction(async (tx) => {
      const made = await tx.supplierRefund.createManyAndReturn({ data: ids.map((esimId) => ({ esimId, reason: b.reason, notes: b.notes || null, requestedBy: by.name, requestedByStaffId: by.id })), select: { id: true } });
      await this.audit.write(tx, by, 'supplier_refund.requested', 'order', orderId, null, { esimIds: ids, reason: b.reason, notes: b.notes });
      return made.map((r) => r.id);
    }).catch((e) => { throw isUniqueViolation(e) ? conflict('already_requested', 'A supplier refund was already requested for this eSIM') : e; });
    const r = await adapter.requestRefund(esims.map((e) => e.iccid), b.reason, b.notes).catch((): SupplierRefundResult => ({ state: 'unknown' }));
    await this.db.supplierRefund.updateMany({
      where: { id: { in: rows } },
      data: { status: r.state, externalRefundId: r.state === 'requested' ? r.externalRefundId : undefined, ...(r.state === 'refused' && { outcomeNote: r.detail, settledAt: new Date() }) },
    });
    return { state: r.state, ...(r.state === 'refused' && { detail: r.detail }) };
  }

  /** Suppliers answer by email, so a person records what they decided. */
  async recordOutcome(by: StaffMember, id: string, b: { approved: boolean; creditAmount?: string; note: string }) {
    await this.db.$transaction(async (tx) => {
      const row = await tx.supplierRefund.findUniqueOrThrow({ where: { id } });
      const { count } = await tx.supplierRefund.updateMany({ where: { id, status: { in: ['requested', 'unknown'] } }, data: { status: b.approved ? 'approved' : 'declined', creditAmount: b.approved ? b.creditAmount : null, outcomeNote: b.note, settledAt: new Date() } });
      if (!count) throw conflict('already_settled', 'This request already has an outcome');
      await this.audit.write(tx, by, 'supplier_refund.settled', 'supplier_refund', id, { status: row.status }, b);
    });
  }
}
