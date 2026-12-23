import { Inject, Injectable } from '@nestjs/common';
import { AppError, badRequest, conflict } from '../common/errors.ts';
import { Db, lockOrder, type Tx } from '../db/db.service.ts';
import type { Payment, Refund } from '../generated/prisma/client.ts';
import { Audit } from '../identity/audit.service.ts';
import type { StaffMember } from '../identity/auth.ts';
import { Jobs } from '../jobs/jobs.service.ts';
import { Notify } from '../notify/notify.service.ts';
import { changeFulfilment, changePayment } from '../orders/states.ts';
import { money } from '../pricing/engine.ts';
import type { RefundResult } from './gateway.ts';
import { BANK, Payments } from './payments.service.ts';

/** Money going back to customers. What a supplier gives back to us is a separate matter. */
@Injectable()
export class Refunds {
  constructor(@Inject(Db) private readonly db: Db, @Inject(Jobs) private readonly jobs: Jobs, @Inject(Audit) private readonly audit: Audit, @Inject(Notify) private readonly notify: Notify, @Inject(Payments) private readonly payments: Payments) {
    jobs.on('refund.execute', (p) => this.execute(p.refundId));
  }

  async request(orderId: string, r: { amountMinor?: number; reason: string }, staff?: StaffMember) {
    return this.db.$transaction(async (tx) => {
      const order = await lockOrder(tx, orderId);
      const p = await tx.payment.findFirst({ where: { orderId, status: 'paid' } });
      if (!p || !['paid', 'partially_refunded'].includes(order.paymentStatus)) throw conflict('not_refundable', 'There is no payment to refund');
      if (await tx.refund.count({ where: { paymentId: p.id, status: { in: ['requested', 'processing', 'manual'] } } })) throw conflict('already_requested', 'A refund is already in progress');
      const left = p.amountMinor - (await refunded(tx, p.id)), amountMinor = r.amountMinor ?? left;
      if (amountMinor > left) throw badRequest('too_much', `Only ${money(left, p.currency)} is left to refund`);
      const row = await tx.refund.create({ data: { orderId, paymentId: p.id, amountMinor, currency: p.currency, reason: r.reason, requestedBy: staff?.name ?? 'customer', requestedByStaffId: staff?.id } });
      if (staff) await this.audit.write(tx, staff, 'refund.requested', 'refund', row.id, null, { order: order.number, amountMinor, reason: r.reason });
      return row;
    });
  }

  async decide(by: StaffMember, refundId: string, d: { approve: boolean; note: string }) {
    await this.db.$transaction(async (tx) => {
      const { orderId } = await tx.refund.findUniqueOrThrow({ where: { id: refundId } });
      const order = await lockOrder(tx, orderId), r = await tx.refund.findUniqueOrThrow({ where: { id: refundId }, include: { payment: true } });
      if (r.status !== 'requested') throw conflict('already_decided', 'This refund has already been decided');
      if (d.approve && r.requestedByStaffId === by.id) throw new AppError(403, 'two_people', 'Someone else must approve a refund that you requested');
      // The database refuses to record the same person as both, so a withdrawn request keeps the requester's name in the audit log.
      const decidedByStaffId = r.requestedByStaffId === by.id ? null : by.id;
      if (d.approve && (await settlesOrder(tx, r.payment))) {
        const whole = r.amountMinor + (await refunded(tx, r.paymentId)) >= (r.payment.receivedMinor ?? r.payment.amountMinor);
        if (['submitted', 'unknown'].includes(order.fulfilmentStatus)) throw conflict('with_supplier', 'The supplier may still deliver this eSIM. Settle that first.');
        if (whole && ['not_started', 'queued', 'failed'].includes(order.fulfilmentStatus)) await changeFulfilment(tx, orderId, 'cancelled', by.name, 'Refunded');
        await changePayment(tx, orderId, 'refund_pending', by.name, d.note);
      }
      await tx.refund.update({ where: { id: refundId }, data: { status: d.approve ? 'processing' : 'rejected', decidedByStaffId, decisionNote: d.note } });
      if (d.approve) await this.jobs.add(tx, 'refund.execute', { refundId }, { dedupeKey: `refund:${refundId}` });
      await this.audit.write(tx, by, d.approve ? 'refund.approved' : 'refund.rejected', 'refund', refundId, null, { order: order.number, amountMinor: r.amountMinor, note: d.note });
    });
  }

  private async execute(refundId: string) {
    const r = await this.db.refund.findUniqueOrThrow({ where: { id: refundId }, include: { payment: true } });
    if (r.status !== 'processing') return;
    const gateway = r.payment.gateway === BANK ? null : this.payments.gateway(r.payment.gateway);
    const full = r.amountMinor === (r.payment.receivedMinor ?? r.payment.amountMinor);
    if (!gateway?.refund || gateway.refunds === 'none' || (gateway.refunds === 'full' && !full)) return this.byHand(refundId, 'Send this refund by hand');
    // Marked before asking. If we stop half way, a person checks instead of the refund being sent twice.
    const first = await this.db.refund.updateMany({ where: { id: refundId, sentAt: null }, data: { sentAt: new Date() } });
    if (!first.count) return this.byHand(refundId, 'This refund may already have been sent. Check the gateway’s portal first.');
    let result: RefundResult;
    try { result = await gateway.refund({ refundId, transactionId: r.payment.gatewayTransactionId!, amountMinor: r.amountMinor, currency: r.currency, full }); } catch { result = { state: 'unknown' }; }
    if (result.state === 'done') await this.complete(refundId, result.gatewayRefundId);
    else await this.byHand(refundId, result.state === 'refused' ? result.reason : 'The gateway did not answer. Check its portal before sending anything.');
  }
  private async byHand(refundId: string, why: string) {
    await this.db.$transaction(async (tx) => {
      const { count } = await tx.refund.updateMany({ where: { id: refundId, status: 'processing' }, data: { status: 'manual' } });
      const r = await tx.refund.findUniqueOrThrow({ where: { id: refundId }, include: { order: true } });
      if (count) await this.jobs.alert(tx, 'refund_manual', 'normal', `${r.order.number}: ${why}`, `refund:${refundId}`, r.orderId);
    });
  }

  /** `by` is set when Finance sent the money by hand and recorded the reference. */
  async complete(refundId: string, reference: string, by?: StaffMember) {
    await this.db.$transaction(async (tx) => {
      const { orderId } = await tx.refund.findUniqueOrThrow({ where: { id: refundId } });
      const order = await lockOrder(tx, orderId);
      const { count } = await tx.refund.updateMany({ where: { id: refundId, status: by ? 'manual' : 'processing' }, data: { status: 'completed', gatewayRefundId: reference, completedAt: new Date() } });
      if (!count) { if (by) throw conflict('not_waiting', 'This refund is not waiting to be sent by hand'); return; }
      const r = await tx.refund.findUniqueOrThrow({ where: { id: refundId }, include: { payment: true } });
      if (await settlesOrder(tx, r.payment)) await changePayment(tx, orderId, (await refunded(tx, r.paymentId)) >= (r.payment.receivedMinor ?? r.payment.amountMinor) ? 'refunded' : 'partially_refunded', by?.name ?? 'system');
      await this.notify.queue(tx, 'refund_sent', order.email, { number: order.number, amount: money((r as Refund).amountMinor, r.currency) }, orderId);
      await tx.alert.updateMany({ where: { dedupeKey: `refund:${refundId}`, resolvedAt: null }, data: { resolvedAt: new Date(), resolvedBy: by?.name ?? 'System' } });
      if (by) await this.audit.write(tx, by, 'refund.sent_by_hand', 'refund', refundId, null, { reference });
    });
  }
}

const refunded = async (tx: Tx, paymentId: string) => (await tx.refund.aggregate({ where: { paymentId, status: 'completed' }, _sum: { amountMinor: true } }))._sum.amountMinor ?? 0;
/** False for a second payment on an order that another payment settled. Refunding that one must not change the order. */
const settlesOrder = async (tx: Tx, p: Payment) => p.status === 'paid' || (p.status === 'review' && !(await tx.payment.count({ where: { orderId: p.orderId, status: 'paid' } })));
