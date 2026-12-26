import { Inject, Injectable } from '@nestjs/common';
import { decrypt, randomCode } from '../common/crypto.ts';
import { AppError, badRequest, conflict, isUniqueViolation, notFound } from '../common/errors.ts';
import { paged } from '../common/zod.ts';
import { CONFIG, type Config } from '../config.ts';
import { Db, lockOrder, type Tx } from '../db/db.service.ts';
import type { CustomerOrder, Prisma } from '../generated/prisma/client.ts';
import { Audit } from '../identity/audit.service.ts';
import type { SignedInCustomer, StaffMember } from '../identity/auth.ts';
import { Jobs } from '../jobs/jobs.service.ts';
import { Suppliers } from '../suppliers/registry.ts';
import type { Usage } from '../suppliers/adapter.ts';
import { type Level, OrderAccessService } from './access.service.ts';
import { quoteExpired, redeem } from './quotes.service.ts';
import { changeDelivery, changePayment } from './states.ts';

export interface PlaceOrder { quoteId: string; name: string; email: string; phone: string }
const HOUR = 3_600_000, USAGE_CACHE_MS = 20 * 60_000;

@Injectable()
export class Orders {
  constructor(@Inject(Db) private readonly db: Db, @Inject(OrderAccessService) private readonly access: OrderAccessService, @Inject(Jobs) private readonly jobs: Jobs, @Inject(Suppliers) private readonly suppliers: Suppliers, @Inject(CONFIG) private readonly config: Config, @Inject(Audit) private readonly audit: Audit) {
    jobs.on('order.expire', (p) => this.expire(p.orderId));
  }

  /** The same idempotency key always returns the same order, so a double click cannot buy twice. */
  async place(b: PlaceOrder, idempotencyKey: string, customer?: SignedInCustomer, app = false): Promise<{ number: string; accessToken: string; followToken?: string }> {
    const again = await this.repeat(b, idempotencyKey, app);
    if (again) return again;
    const quote = await this.db.quote.findUnique({ where: { id: b.quoteId } });
    if (!quote) throw notFound('Quote');
    if (quote.expiresAt < new Date()) throw quoteExpired();
    const source = await this.db.supplierPackage.findUniqueOrThrow({ where: { id: quote.supplierPackageId }, include: { supplier: true } });
    try {
      return await this.db.$transaction(async (tx) => {
        const o = await tx.customerOrder.create({
          data: {
            number: `SR-${randomCode(8)}`, customerId: customer?.id, name: b.name, email: b.email, phone: b.phone, idempotencyKey, quoteId: quote.id, currency: quote.currency, subtotalMinor: quote.subtotalMinor, discountMinor: quote.discountMinor,
            taxMinor: quote.taxMinor, totalMinor: quote.totalMinor, displayCurrency: quote.displayCurrency, displayMinor: quote.displayMinor, fxRateSnapshot: quote.fxRate, quoteExpiresAt: quote.expiresAt, environment: source.supplier.environment,
            items: { create: { kind: source.kind, packageId: quote.packageId, supplierPackageId: quote.supplierPackageId, topUpEsimId: quote.topUpEsimId, quantity: quote.quantity, packageSnapshot: quote.packageSnapshot as object, costSnapshot: quote.costSnapshot, retailSnapshot: quote.retailSnapshot, costCurrency: quote.costCurrency, unitPriceMinor: quote.unitPriceMinor } },
            events: { create: { dimension: 'payment', to: 'pending', actor: 'customer', detail: 'Order placed' } },
          },
        });
        if (quote.couponId) await redeem(tx, quote.couponId, o);
        await this.jobs.add(tx, 'order.expire', { orderId: o.id }, { delayMs: 24 * HOUR });
        return this.keys(tx, o, app);
      });
    } catch (e) {
      if (!isUniqueViolation(e)) throw e;
      const twin = await this.repeat(b, idempotencyKey, app);
      if (twin) return twin;
      throw conflict('quote_used', 'This price was already used for another order');
    }
  }
  /** Phones keep orders for a long time, so the app also gets a key that still shows progress after the first one ends. */
  private async keys(tx: Tx, o: { id: string; number: string }, app: boolean) { return { number: o.number, accessToken: await this.access.grant(tx, o.id, 'checkout'), ...(app && { followToken: await this.access.grant(tx, o.id, 'link') }) }; }
  private async repeat(b: PlaceOrder, idempotencyKey: string, app: boolean) {
    const o = await this.db.customerOrder.findUnique({ where: { idempotencyKey } });
    if (!o) return;
    if (o.quoteId !== b.quoteId || o.email !== b.email) throw conflict('key_reused', 'That idempotency key belongs to a different order');
    return this.keys(this.db, o, app);
  }

  /** Closes an order nobody paid for. One with money possibly on its way is left alone. */
  private async expire(orderId: string) {
    await this.db.$transaction(async (tx) => {
      const o = await lockOrder(tx, orderId);
      if (!['pending', 'processing', 'failed', 'cancelled'].includes(o.paymentStatus)) return;
      const live = await tx.payment.findMany({ where: { orderId, status: { in: ['open', 'submitted'] } } });
      if (live.some((p) => p.status === 'submitted')) return; // Finance decides.
      const waiting = live.filter((p) => p.gateway !== 'bank_transfer' || (p.expiresAt && p.expiresAt > new Date()));
      if (waiting.length) return this.jobs.add(tx, 'order.expire', { orderId }, { delayMs: HOUR });
      await tx.payment.updateMany({ where: { orderId, status: 'open' }, data: { status: 'expired' } });
      await changePayment(tx, orderId, 'expired', 'system', 'Not paid in time');
      await tx.couponRedemption.updateMany({ where: { orderId, status: 'reserved' }, data: { status: 'released' } });
    });
  }

  /** Staff close an unpaid order for a customer. If money may be on its way, the order stays open. */
  async close(by: StaffMember, orderId: string, note: string) {
    await this.db.$transaction(async (tx) => {
      const o = await lockOrder(tx, orderId);
      if (!['pending', 'processing', 'failed', 'cancelled'].includes(o.paymentStatus)) throw conflict('not_unpaid', 'Only an unpaid order can be cancelled. Refund a paid one instead.');
      if (await tx.payment.count({ where: { orderId, OR: [{ status: 'submitted' }, { status: 'open', gateway: { not: 'bank_transfer' } }] } })) throw conflict('payment_open', 'A payment for this order may still arrive. Wait until it is settled.');
      await tx.payment.updateMany({ where: { orderId, status: 'open' }, data: { status: 'cancelled' } });
      await changePayment(tx, orderId, 'expired', by.name, note);
      await tx.couponRedemption.updateMany({ where: { orderId, status: 'reserved' }, data: { status: 'released' } });
      await this.audit.write(tx, by, 'order.cancelled', 'order', orderId, { payment: o.paymentStatus }, { note });
    });
  }

  async view(o: CustomerOrder, level: Level) {
    const [item, payments, refunds, esims] = await Promise.all([
      this.db.orderItem.findFirstOrThrow({ where: { orderId: o.id }, include: { topUpEsim: { include: { supplierOrder: { include: { item: { include: { order: true } } } } } } } }),
      this.db.payment.findMany({ where: { orderId: o.id }, orderBy: { createdAt: 'desc' } }), this.db.refund.findMany({ where: { orderId: o.id }, orderBy: { createdAt: 'desc' } }),
      level === 'full' ? this.db.esim.findMany({ where: { supplierOrder: { item: { orderId: o.id } } }, select: { id: true }, orderBy: { iccid: 'asc' } }) : [],
    ]);
    return {
      number: o.number, environment: o.environment, createdAt: o.createdAt, access: level, stage: stage(o), payment: o.paymentStatus, fulfilment: o.fulfilmentStatus, delivery: o.deliveryStatus,
      email: level === 'full' ? o.email : maskEmail(o.email), ...(level === 'full' && { name: o.name, phone: o.phone, esims }),
      kind: item.kind, topUpFor: item.topUpEsim && { order: item.topUpEsim.supplierOrder.item.order.number }, package: item.packageSnapshot, quantity: item.quantity,
      currency: o.currency, subtotalMinor: o.subtotalMinor, discountMinor: o.discountMinor, taxIncludedMinor: o.taxMinor, totalMinor: o.totalMinor, display: { currency: o.displayCurrency, totalMinor: o.displayMinor }, priceHeldUntil: o.quoteExpiresAt,
      payments: payments.map((p) => ({ reference: p.merchantReference, method: p.gateway, status: p.status, amountMinor: p.amountMinor, currency: p.currency, createdAt: p.createdAt })),
      refunds: refunds.map((r) => ({ status: r.status, amountMinor: r.amountMinor, currency: r.currency, createdAt: r.createdAt, completedAt: r.completedAt })),
    };
  }
  async listFor(customerId: string, page: { page: number; size: number }) {
    const list = await this.db.customerOrder.findMany({ where: { customerId }, include: { items: { include: { supplierOrders: { select: { esims: { select: { id: true } } } } } } }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], ...paged(page) });
    return list.map((o) => ({ number: o.number, environment: o.environment, createdAt: o.createdAt, stage: stage(o), payment: o.paymentStatus, delivery: o.deliveryStatus, kind: o.items[0]!.kind, package: o.items[0]!.packageSnapshot, quantity: o.items[0]!.quantity, totalMinor: o.totalMinor, currency: o.currency, esims: o.items[0]!.supplierOrders.flatMap((s) => s.esims) }));
  }

  /** One line for each eSIM, and one for each order still being prepared. Asks no supplier and reads no code. */
  async esimsFor(customerId: string, page: { page: number; size: number }) {
    const list = await this.db.customerOrder.findMany({
      where: { customerId, paymentStatus: { in: ['paid', 'refund_pending', 'partially_refunded', 'refunded'] }, fulfilmentStatus: { notIn: ['failed', 'cancelled'] }, items: { some: { kind: 'sim' } } },
      include: { items: { include: { supplierOrders: { include: { esims: { select: { id: true, usage: { orderBy: { at: 'desc' }, take: 1 } }, orderBy: { iccid: 'asc' } } } } } } }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], ...paged(page),
    });
    return list.flatMap((o) => {
      const line = { order: o.number, environment: o.environment, package: o.items[0]!.packageSnapshot, orderedAt: o.createdAt, stage: stage(o) }, esims = o.items[0]!.supplierOrders.flatMap((s) => s.esims);
      return line.stage === 'preparing' || !esims.length ? [{ id: null as string | null, ...line, usage: null }] : esims.map((e) => ({ id: e.id as string | null, ...line, usage: e.usage[0] ? showUsage(e.usage[0]) : null }));
    });
  }

  /** The QR codes. Opening them counts as delivery. */
  async esims(o: CustomerOrder) {
    if (o.fulfilmentStatus !== 'fulfilled' || o.deliveryStatus === 'not_ready') return [];
    const list = await this.db.esim.findMany({ where: { supplierOrder: { item: { orderId: o.id } } }, include: { installation: true }, orderBy: { iccid: 'asc' } });
    if (list.length) await this.db.$transaction((tx) => changeDelivery(tx, o.id, 'delivered', 'customer', 'Opened on the website'));
    const open = (id: string, d: Uint8Array | null) => (d ? decrypt(this.config.encryptionKey, d, id) : null);
    return list.map((e) => ({ id: e.id, iccid: e.iccid, installation: e.installation && { activationCode: open(e.id, e.installation.activationCode), smdpAddress: e.installation.smdpAddress, confirmationCode: open(e.id, e.installation.confirmationCode), iosUrl: open(e.id, e.installation.iosUrl), androidUrl: open(e.id, e.installation.androidUrl) } }));
  }
  async esim(o: CustomerOrder, esimId: string) {
    const e = await this.db.esim.findFirst({ where: { id: esimId, supplierOrder: { item: { orderId: o.id } } }, include: { supplierOrder: { include: { supplier: true, item: { select: { packageSnapshot: true } } } } } });
    if (!e) throw notFound('eSIM');
    return e;
  }
  /** Asks the supplier at most once every 20 minutes. If the supplier cannot answer, the last known figure is used. */
  async usage(o: CustomerOrder, esimId: string) {
    const e = await this.esim(o, esimId), last = await this.db.esimUsage.findFirst({ where: { esimId }, orderBy: { at: 'desc' } });
    if (last && Date.now() - last.at.getTime() < USAGE_CACHE_MS) return showUsage(last);
    let u: Usage | undefined;
    try { u = await this.suppliers.for(e.supplierOrder.supplier).getUsage?.(e.iccid); } catch { /* shown as the last known figure below */ }
    // Airalo's sandbox reports an unlimited plan as 0 of 0. The plan that was sold is the better source.
    if (u && (e.supplierOrder.item.packageSnapshot as { unlimited?: boolean }).unlimited) u = { ...u, unlimited: true, totalMb: null, remainingMb: null };
    if (u) return showUsage(await this.db.esimUsage.create({ data: { esimId, ...u } }));
    if (last) return showUsage(last);
    throw new AppError(503, 'usage_unavailable', 'We cannot see the data left on this eSIM right now');
  }

  /** What staff look at before deciding a refund: how old the eSIM is and how much was used. The decision stays with them. */
  async refundFacts(orderId: string) {
    const o = await this.db.customerOrder.findUniqueOrThrow({ where: { id: orderId }, include: { events: { where: { dimension: 'delivery', to: { in: ['available', 'delivered'] } } } } });
    const at = (to: string) => o.events.find((e) => e.to === to)?.at ?? null, readyAt = at('available');
    const esims = await this.db.esim.findMany({ where: { supplierOrder: { item: { orderId } } }, select: { id: true, iccid: true }, orderBy: { iccid: 'asc' } });
    return {
      readyAt, daysSinceReady: readyAt && Math.floor((Date.now() - readyAt.getTime()) / (24 * HOUR)), openedAt: at('delivered'),
      // No figure is reported as no figure, never as zero.
      esims: await Promise.all(esims.map(async (e) => ({ ...e, usage: await this.usage(o, e.id).catch(() => null) }))),
    };
  }

  /** The order an eSIM must be in before anything is added to it. */
  async checkTopUp(o: CustomerOrder) { if (['refund_pending', 'refunded'].includes(o.paymentStatus)) throw badRequest('refunded', 'This eSIM was refunded, so data cannot be added'); }
}

const showUsage = (u: { status: string; unlimited: boolean; totalMb: number | null; remainingMb: number | null; expiresAt: Date | null; at: Date }) => ({ status: u.status, unlimited: u.unlimited, totalMb: u.totalMb, remainingMb: u.remainingMb, expiresAt: u.expiresAt, checkedAt: u.at });

/** One word for the customer's page. The website turns it into a sentence. */
export function stage(o: Pick<Prisma.CustomerOrderGetPayload<object>, 'paymentStatus' | 'fulfilmentStatus' | 'deliveryStatus'>) {
  switch (o.paymentStatus) {
    case 'pending': return 'awaiting_payment';
    case 'processing': case 'review': return 'checking_payment';
    case 'failed': case 'cancelled': return 'payment_not_completed';
    case 'expired': return 'expired';
    case 'refund_pending': return 'refund_in_progress';
    case 'refunded': return 'refunded';
  }
  if (o.fulfilmentStatus === 'failed' || o.fulfilmentStatus === 'cancelled') return 'cannot_deliver';
  return o.fulfilmentStatus === 'fulfilled' && o.deliveryStatus !== 'not_ready' ? 'ready' : 'preparing';
}
const maskEmail = (e: string) => e.replace(/^(.)[^@]*/, '$1•••');
