import { Inject, Injectable } from '@nestjs/common';
import { log } from '../common/context.ts';
import { encrypt } from '../common/crypto.ts';
import { conflict } from '../common/errors.ts';
import { CONFIG, type Config } from '../config.ts';
import { Db, lockOrder, type Tx } from '../db/db.service.ts';
import type { OrderItem, SupplierOrder } from '../generated/prisma/client.ts';
import { Audit } from '../identity/audit.service.ts';
import type { StaffMember } from '../identity/auth.ts';
import { backoff, Jobs } from '../jobs/jobs.service.ts';
import { Notify } from '../notify/notify.service.ts';
import { OrderAccessService } from '../orders/access.service.ts';
import { changeDelivery, changeFulfilment } from '../orders/states.ts';
import type { Installation, LowData, SupplierOrderInfo, SupplierOrderResult } from '../suppliers/adapter.ts';
import { Suppliers } from '../suppliers/registry.ts';

const MINUTE = 60_000, MAX_TRIES = 6;
/** How long to wait before each search for an order the supplier never confirmed. */
const SEARCH_AFTER = [1, 5, 15, 60, 240].map((m) => m * MINUTE);

/**
 * Turns a paid order into an eSIM, following docs/05-suppliers-and-airalo.md.
 * The rule behind everything here: an order that might exist at the supplier is never sent again.
 */
@Injectable()
export class Fulfilment {
  constructor(
    @Inject(Db) private readonly db: Db, @Inject(Jobs) private readonly jobs: Jobs, @Inject(Suppliers) private readonly suppliers: Suppliers, @Inject(Notify) private readonly notify: Notify,
    @Inject(OrderAccessService) private readonly access: OrderAccessService, @Inject(Audit) private readonly audit: Audit, @Inject(CONFIG) private readonly config: Config,
  ) {
    jobs.on('fulfil', (p) => this.fulfil(p.itemId, p.tries));
    jobs.on('supplier.search', (p) => this.search(p.supplierOrderId));
    jobs.on('installation.fetch', (p, j) => this.fetchInstallation(p.supplierOrderId, j.attempts));
    jobs.every('late-orders', MINUTE, () => this.watch());
  }

  private async fulfil(itemId: string, tries: number) {
    const item = await this.db.orderItem.findUniqueOrThrow({ where: { id: itemId }, include: { topUpEsim: true } });
    const pkg = await this.db.supplierPackage.findUniqueOrThrow({ where: { id: item.supplierPackageId }, include: { supplier: true } });

    // Our own record is saved before the supplier is asked, so a crash cannot hide an order.
    const started = await this.db.$transaction(async (tx) => {
      const order = await lockOrder(tx, item.orderId);
      if (order.fulfilmentStatus === 'submitted') return { interrupted: await tx.supplierOrder.findFirst({ where: { itemId, status: 'submitted', externalRequestId: null } }) };
      if (order.fulfilmentStatus !== 'queued' || !['paid', 'partially_refunded'].includes(order.paymentStatus)) return {};
      const supplier = await tx.supplier.findUniqueOrThrow({ where: { id: pkg.supplierId } });
      if (supplier.orderingPaused || !supplier.enabled || !this.suppliers.connected(supplier)) { await this.jobs.add(tx, 'fulfil', { itemId, tries }, { delayMs: 5 * MINUTE }); return {}; }
      const attempt = (await tx.supplierOrder.count({ where: { itemId } })) + 1;
      const row = await tx.supplierOrder.create({ data: { itemId, supplierId: pkg.supplierId, attempt, ourReference: `${order.number}-F${attempt}` } });
      await changeFulfilment(tx, order.id, 'submitted', 'system', `Attempt ${attempt}`);
      return { row };
    });
    // This job ran before and stopped after contacting the supplier, so we cannot know what happened.
    if (started.interrupted) return this.settle(started.interrupted, item, tries, { state: 'unknown', detail: 'Our worker stopped before the answer arrived' });
    if (!started.row) return;

    let result: SupplierOrderResult;
    try {
      result = await this.suppliers.for(pkg.supplier).createOrder({ ourReference: started.row.ourReference, externalPackageId: pkg.externalId, quantity: item.quantity, topUpIccid: item.topUpEsim?.iccid });
    } catch (err) {
      log.error({ err }, 'supplier call failed');
      result = { state: 'unknown', detail: 'The call failed without a clear answer' };
    }
    await this.settle(started.row, item, tries, result);
  }

  private async settle(row: SupplierOrder, item: OrderItem, tries: number, r: SupplierOrderResult) {
    if (r.state === 'fulfilled') return this.complete(row.id, r.order);
    await this.db.$transaction(async (tx) => {
      const order = await lockOrder(tx, item.orderId);
      const now = await tx.supplierOrder.findUniqueOrThrow({ where: { id: row.id } });
      if (now.status !== 'submitted') return; // Something else settled it first.
      if (r.state === 'accepted') {
        await tx.supplierOrder.update({ where: { id: row.id }, data: { externalRequestId: r.externalRequestId } });
        return this.jobs.add(tx, 'supplier.search', { supplierOrderId: row.id }, { delayMs: 10 * MINUTE });
      }
      if (r.state === 'unknown') {
        await tx.supplierOrder.update({ where: { id: row.id }, data: { status: 'unknown', reason: r.detail } });
        await changeFulfilment(tx, order.id, 'unknown', 'system', r.detail);
        return this.jobs.add(tx, 'supplier.search', { supplierOrderId: row.id }, { delayMs: SEARCH_AFTER[0] });
      }

      await tx.supplierOrder.update({ where: { id: row.id }, data: { status: 'rejected', reason: r.reason, settledAt: new Date() } });
      if (r.reason === 'no_credit' || r.reason === 'blocked') {
        // Not this order's fault. Every order would fail, so stop sending them and keep this one in the queue.
        const why = r.reason === 'no_credit' ? 'Not enough credit with the supplier' : r.detail ?? 'The supplier has blocked our orders';
        await tx.supplier.update({ where: { id: row.supplierId }, data: { orderingPaused: true, pausedReason: why } });
        await changeFulfilment(tx, order.id, 'queued', 'system', why);
        await this.jobs.add(tx, 'fulfil', { itemId: item.id, tries }, { delayMs: 5 * MINUTE });
        return this.jobs.alert(tx, 'ordering_paused', 'urgent', `${why.replace(/\.$/, '')}. Ordering is paused until someone resumes it.`, `paused:${row.id}`);
      }
      if (r.retryable && tries < MAX_TRIES) {
        await changeFulfilment(tx, order.id, 'queued', 'system', `The supplier said no: ${r.reason.replaceAll('_', ' ')}. Trying again`);
        return this.jobs.add(tx, 'fulfil', { itemId: item.id, tries: tries + 1 }, { delayMs: Math.max(backoff(tries), r.retryAfterMs ?? 0) });
      }
      if (['out_of_stock', 'invalid', 'low_stock'].includes(r.reason)) await tx.supplierPackage.update({ where: { id: item.supplierPackageId }, data: { soldOutAt: new Date() } });
      await changeFulfilment(tx, order.id, 'failed', 'system', `The supplier said no: ${r.reason.replaceAll('_', ' ')}${r.detail ? `: ${r.detail}` : ''}`);
      await this.jobs.alert(tx, 'fulfilment_failed', 'urgent', `${order.number}: paid, but the supplier can’t deliver it (${r.reason.replaceAll('_', ' ')}). Offer another plan or a refund.`, `failed:${row.id}`, order.id);
    });
  }

  /** Looks for an order by our reference. Finding nothing never leads to ordering again without a person. */
  private async search(supplierOrderId: string) {
    const row = await this.db.supplierOrder.findUniqueOrThrow({ where: { id: supplierOrderId }, include: { supplier: true, item: { include: { order: true } } } });
    if (row.status !== 'submitted' && row.status !== 'unknown') return;
    let found: SupplierOrderInfo | null;
    try { found = await this.suppliers.for(row.supplier).findOrderByReference(row.ourReference); }
    catch (err) {
      // They could not be asked, which says nothing about the order. Keep asking for as long as it takes. The late-order alert tells staff.
      log.warn({ err, supplier: row.supplier.code }, 'could not search for an order');
      return this.jobs.add(this.db, 'supplier.search', { supplierOrderId }, { delayMs: 15 * MINUTE });
    }
    if (found) return this.complete(row.id, found);
    await this.db.$transaction(async (tx) => {
      const order = await lockOrder(tx, row.item.orderId);
      const now = await tx.supplierOrder.findUniqueOrThrow({ where: { id: row.id } });
      if (now.status !== 'submitted' && now.status !== 'unknown') return;
      const { searches } = await tx.supplierOrder.update({ where: { id: row.id }, data: { searches: { increment: 1 }, status: 'unknown' } });
      await changeFulfilment(tx, order.id, 'unknown', 'system', 'The supplier has no result yet');
      if (searches < SEARCH_AFTER.length) return this.jobs.add(tx, 'supplier.search', { supplierOrderId }, { delayMs: SEARCH_AFTER[searches] });
      await this.jobs.alert(tx, 'order_unknown', 'urgent', `${order.number}: searched ${searches} times and the supplier has no such order. Confirm with them before ordering again.`, `unknown:${row.id}`, order.id);
    });
  }
  /** A webhook said something about an order. We look it up ourselves instead of trusting the message. */
  async heardAbout(ourReference: string) {
    const row = await this.db.supplierOrder.findUnique({ where: { ourReference }, include: { item: { include: { order: true } } } });
    if (!row || row.status === 'fulfilled') return;
    if (row.status === 'submitted' || row.status === 'unknown') return this.search(row.id);
    await this.jobs.alert(this.db, 'late_supplier_order', 'urgent', `${row.item.order.number}: the supplier reports order ${ourReference}, which we had given up on. We may be charged for it.`, `late:${row.id}`, row.item.orderId);
  }

  private async complete(supplierOrderId: string, info: SupplierOrderInfo) {
    await this.db.$transaction(async (tx) => {
      const { itemId } = await tx.supplierOrder.findUniqueOrThrow({ where: { id: supplierOrderId } });
      const item = await tx.orderItem.findUniqueOrThrow({ where: { id: itemId } }), order = await lockOrder(tx, item.orderId);
      const row = await tx.supplierOrder.findUniqueOrThrow({ where: { id: supplierOrderId } });
      if (row.status !== 'submitted' && row.status !== 'unknown') return;
      if (info.ourReference !== row.ourReference) throw new Error('The supplier returned a different order');
      await tx.supplierOrder.update({ where: { id: row.id }, data: { status: 'fulfilled', externalOrderId: info.externalOrderId, settledAt: new Date(), reason: null } });
      for (const e of info.esims) {
        const esim = await tx.esim.create({ data: { supplierOrderId: row.id, iccid: e.iccid } });
        if (e.installation) await this.saveInstallation(tx, esim.id, e.installation);
      }
      await changeFulfilment(tx, order.id, 'fulfilled', 'system', info.externalOrderId);
      if (item.kind === 'topup') await tx.esimUsage.deleteMany({ where: { esimId: item.topUpEsimId! } }); // The old figure is wrong now.
      else if (info.esims.length !== item.quantity) await this.jobs.alert(tx, 'wrong_quantity', 'urgent', `${order.number}: ordered ${item.quantity}, received ${info.esims.length}`, `quantity:${row.id}`, order.id);
      if (item.kind === 'topup' || (info.esims.length > 0 && info.esims.every((e) => e.installation))) await this.ready(tx, order.id);
      else await this.jobs.add(tx, 'installation.fetch', { supplierOrderId: row.id });
      await tx.alert.updateMany({ where: { orderId: order.id, kind: { in: ['order_unknown', 'late_order', 'fulfilment_failed'] }, resolvedAt: null }, data: { resolvedAt: new Date(), resolvedBy: 'System' } });
    });
  }

  private async saveInstallation(tx: Tx, esimId: string, i: Installation) {
    const hide = (s?: string) => (s ? encrypt(this.config.encryptionKey, s, esimId) : undefined);
    const data = { activationCode: hide(i.activationCode)!, smdpAddress: i.smdpAddress, confirmationCode: hide(i.confirmationCode), iosUrl: hide(i.iosUrl), androidUrl: hide(i.androidUrl) };
    await tx.esimInstallation.upsert({ where: { esimId }, create: { esimId, ...data }, update: data });
  }
  /** The eSIM exists but its QR code was missing. The customer sees "getting ready" until it arrives. */
  private async fetchInstallation(supplierOrderId: string, attempts: number) {
    const row = await this.db.supplierOrder.findUniqueOrThrow({ where: { id: supplierOrderId }, include: { supplier: true, item: { include: { order: true } }, esims: { include: { installation: true } } } });
    const adapter = this.suppliers.for(row.supplier);
    for (const e of row.esims.filter((x) => !x.installation)) {
      const i = await adapter.getInstallation(e.iccid);
      if (i) await this.db.$transaction((tx) => this.saveInstallation(tx, e.id, i));
      else {
        if (attempts >= 4) await this.jobs.alert(this.db, 'no_installation', 'urgent', `${row.item.order.number}: the supplier has not sent the QR code`, `install:${row.id}`, row.item.orderId);
        throw new Error('The supplier has no installation details yet');
      }
    }
    if (!row.esims.length) throw new Error('The supplier returned no eSIMs');
    await this.db.$transaction(async (tx) => { await lockOrder(tx, row.item.orderId); await this.ready(tx, row.item.orderId); });
  }

  private async ready(tx: Tx, orderId: string) {
    if (!(await changeDelivery(tx, orderId, 'available', 'system'))) return;
    await this.sendEmail(tx, orderId);
    // The soonest a trip can be over, for someone who leaves today. src/feedback then checks whether it is.
    const { kind, packageSnapshot } = await tx.orderItem.findFirstOrThrow({ where: { orderId } });
    if (kind === 'sim') await this.jobs.add(tx, 'feedback.ask', { orderId }, { delayMs: (packageSnapshot as { days: number }).days * 24 * 60 * MINUTE, dedupeKey: `feedback:${orderId}` });
  }
  private async sendEmail(tx: Tx, orderId: string) {
    const order = await tx.customerOrder.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } });
    await this.notify.queue(tx, 'esim_ready', order.email, { number: order.number, title: (order.items[0]!.packageSnapshot as { title: string }).title, topUp: order.items[0]!.kind === 'topup', token: await this.access.grant(tx, orderId, 'link') }, orderId);
  }

  /** The supplier noticed that data or time is running out. The customer can add more before they are cut off. */
  async lowData(supplier: string, iccid: string, level: LowData) {
    const e = await this.db.esim.findFirst({ where: { iccid, supplierOrder: { supplier: { code: supplier } } }, include: { supplierOrder: { include: { item: { include: { order: true } } } } } });
    if (!e) return;
    const { item } = e.supplierOrder, { order } = item;
    if (['refund_pending', 'refunded'].includes(order.paymentStatus) || order.deliveryStatus === 'not_ready') return;
    await this.db.$transaction(async (tx) => this.notify.queue(tx, 'low_data', order.email, { number: order.number, title: (item.packageSnapshot as { title: string }).title, level, token: await this.access.grant(tx, order.id, 'link') }, order.id));
  }

  /** Paid for more than 10 minutes with nothing delivered. */
  async watch() {
    const paidBefore = new Date(Date.now() - 10 * MINUTE);
    const late = await this.db.customerOrder.findMany({ where: { fulfilmentStatus: { in: ['queued', 'submitted', 'unknown'] }, payments: { some: { status: 'paid', paidAt: { lt: paidBefore } } } }, take: 100 });
    for (const o of late) await this.jobs.alert(this.db, 'late_order', 'urgent', `${o.number} was paid over 10 minutes ago and has no eSIM`, `late-order:${o.id}`, o.id);
  }

  // ── Staff actions ──

  async retry(by: StaffMember, orderId: string) {
    await this.db.$transaction(async (tx) => {
      const order = await lockOrder(tx, orderId);
      if (order.fulfilmentStatus !== 'failed') throw conflict('not_failed', 'Only a failed order can be tried again');
      if (order.paymentStatus !== 'paid') throw conflict('not_paid', 'This order is not paid');
      if (await tx.refund.count({ where: { orderId, status: { in: ['requested', 'processing', 'manual'] } } })) throw conflict('refund_open', 'Decide the refund request first');
      await changeFulfilment(tx, orderId, 'queued', by.name, 'Tried again by staff');
      for (const i of order.items) {
        await tx.supplierPackage.update({ where: { id: i.supplierPackageId }, data: { soldOutAt: null } });
        await this.jobs.add(tx, 'fulfil', { itemId: i.id, tries: 1 });
      }
      await this.audit.write(tx, by, 'order.retried', 'order', orderId);
    });
  }
  /** Staff have confirmed with the supplier that no order exists. We search one last time ourselves. */
  async confirmNoOrder(by: StaffMember, orderId: string, note: string) {
    const row = await this.db.supplierOrder.findFirst({ where: { item: { orderId }, status: 'unknown' }, include: { supplier: true } });
    if (!row) throw conflict('not_unknown', 'This order is not waiting for that answer');
    const found = await this.suppliers.for(row.supplier).findOrderByReference(row.ourReference);
    if (found) { await this.complete(row.id, found); return { found: true }; }
    await this.db.$transaction(async (tx) => {
      await lockOrder(tx, orderId);
      const { count } = await tx.supplierOrder.updateMany({ where: { id: row.id, status: 'unknown' }, data: { status: 'not_found', settledAt: new Date() } });
      if (!count) throw conflict('changed_meanwhile', 'This order just changed. Reload it and try again.');
      await changeFulfilment(tx, orderId, 'failed', by.name, note);
      await tx.alert.updateMany({ where: { orderId, kind: 'order_unknown', resolvedAt: null }, data: { resolvedAt: new Date(), resolvedBy: by.name } });
      await this.audit.write(tx, by, 'order.confirmed_missing', 'order', orderId, null, { reference: row.ourReference, note });
    });
    return { found: false };
  }
  async resend(by: StaffMember, orderId: string) {
    await this.db.$transaction(async (tx) => {
      const order = await lockOrder(tx, orderId);
      if (order.deliveryStatus === 'not_ready') throw conflict('not_ready', 'The eSIM is not ready yet');
      if (['refund_pending', 'refunded'].includes(order.paymentStatus)) throw conflict('refunded', 'This order was refunded');
      await this.sendEmail(tx, orderId);
      await this.audit.write(tx, by, 'order.email_resent', 'order', orderId);
    });
  }
}
