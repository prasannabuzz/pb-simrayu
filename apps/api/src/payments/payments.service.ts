import { Inject, Injectable } from '@nestjs/common';
import { log } from '../common/context.ts';
import { hmac, safeEqual } from '../common/crypto.ts';
import { AppError, badRequest, conflict, notFound } from '../common/errors.ts';
import { CONFIG, type Config, environmentAllowed } from '../config.ts';
import { Db, lockOrder, type Tx } from '../db/db.service.ts';
import type { CustomerOrder, OrderItem, Payment } from '../generated/prisma/client.ts';
import { Audit } from '../identity/audit.service.ts';
import type { StaffMember } from '../identity/auth.ts';
import { Jobs } from '../jobs/jobs.service.ts';
import { Referrals } from '../marketing/referrals.service.ts';
import { Notify } from '../notify/notify.service.ts';
import { OrderAccessService } from '../orders/access.service.ts';
import { quoteExpired } from '../orders/quotes.service.ts';
import { changeFulfilment, changePayment } from '../orders/states.ts';
import { Settings } from '../platform-settings.ts';
import { money } from '../pricing/engine.ts';
import { GATEWAYS, type GatewayStatus, type PayAction, type PaymentGateway } from './gateway.ts';

export const BANK = 'bank_transfer';
const HOUR = 3_600_000;
type Received = Extract<GatewayStatus, { state: 'complete' }>;
type LockedOrder = CustomerOrder & { items: OrderItem[] };

/** After this many checks, about half an hour, staff hear that a gateway is silent. */
const TELL_STAFF = 6;

@Injectable()
export class Payments {
  private readonly gateways: Map<string, PaymentGateway>;
  constructor(
    @Inject(Db) private readonly db: Db, @Inject(Jobs) private readonly jobs: Jobs, @Inject(Settings) private readonly settings: Settings, @Inject(Notify) private readonly notify: Notify, @Inject(Referrals) private readonly referrals: Referrals,
    @Inject(OrderAccessService) private readonly access: OrderAccessService, @Inject(Audit) private readonly audit: Audit, @Inject(CONFIG) private readonly config: Config, @Inject(GATEWAYS) list: PaymentGateway[],
  ) {
    for (const g of list) if (!environmentAllowed(config.env, g.environment)) throw new Error(`Payment gateway "${g.code}" is ${g.environment}, which is not allowed when APP_ENV is ${config.env}`);
    this.gateways = new Map(list.map((g) => [g.code, g]));
    jobs.on('payment.check', (p) => this.checkAgain(p.paymentId));
    jobs.on('payment.late', async (p) => { await this.settle(p.paymentId); });
  }
  gateway(code: string) { const g = this.gateways.get(code); if (!g) throw badRequest('bad_method', 'That way to pay is not available'); return g; }

  /** Everything this server is connected to, switched on or not. */
  async allMethods() {
    const [on, bank] = await Promise.all([this.settings.get('payment_methods'), this.settings.get('bank_account')]);
    return [...[...this.gateways.values()].map((g) => ({ code: g.code, name: g.name, environment: g.environment as string, on: !!on[g.code], ready: true })), { code: BANK, name: 'Bank transfer', environment: this.config.local ? 'mock' : 'production', on: !!on[BANK], ready: !!bank }];
  }
  /** Only methods that are connected, turned on and able to charge this currency. */
  async methods(currency: 'NPR' | 'USD') {
    const [on, bank] = await Promise.all([this.settings.get('payment_methods'), this.settings.get('bank_account')]);
    return [
      ...[...this.gateways.values()].filter((g) => on[g.code] && g.currencies.includes(currency)).map((g) => ({ code: g.code, name: g.name, environment: g.environment, automatic: true })),
      ...(on[BANK] && bank && currency === 'NPR' ? [{ code: BANK, name: 'Bank transfer', environment: this.config.local ? 'mock' : 'production', automatic: false }] : []),
    ];
  }

  /** Starts one attempt to pay. An order can have several, but only one can ever be the paid one. */
  async start(orderId: string, method: string): Promise<{ reference: string; action: PayAction; expiresAt: Date }> {
    const bank = method === BANK;
    const { order, payment } = await this.db.$transaction(async (tx) => {
      const order = await lockOrder(tx, orderId);
      if (!['pending', 'processing', 'failed', 'cancelled'].includes(order.paymentStatus)) throw conflict('not_payable', 'This order cannot be paid now');
      if (!(await this.methods(order.currency)).some((m) => m.code === method)) throw badRequest('bad_method', 'That way to pay is not available');
      const least = bank ? undefined : this.gateway(method).minimum?.[order.currency];
      if (least && order.totalMinor < least) throw badRequest('too_small', `${this.gateway(method).name} only takes ${money(least, order.currency)} or more. Choose another way to pay.`);
      if (await tx.payment.count({ where: { orderId, status: 'submitted' } })) throw conflict('being_checked', 'We are already checking your bank transfer. Please do not pay again.');
      if (bank) {
        // Reloading the page shows the same transfer again. The customer may already have used its reference at the bank.
        const waiting = await tx.payment.findFirst({ where: { orderId, gateway: BANK, status: 'open', expiresAt: { gt: new Date() } }, orderBy: { createdAt: 'desc' } });
        if (waiting) return { order, payment: waiting };
      }
      if (order.quoteExpiresAt < new Date()) throw quoteExpired();
      const n = await tx.payment.count({ where: { orderId } });
      if (n >= 20) throw conflict('too_many_attempts', 'Too many tries for this order. Contact support.');
      // A person needs time to visit a bank, so a transfer holds the price for a day.
      const expiresAt = new Date(Date.now() + (bank ? 24 * HOUR : HOUR));
      const payment = await tx.payment.create({ data: { orderId, gateway: method, environment: bank ? order.environment : this.gateway(method).environment, merchantReference: `${order.number}-${n + 1}`, amountMinor: order.totalMinor, currency: order.currency, expiresAt } });
      if (bank) {
        await tx.customerOrder.update({ where: { id: orderId }, data: { quoteExpiresAt: expiresAt } });
        await this.jobs.add(tx, 'order.expire', { orderId }, { delayMs: 25 * HOUR });
      } else {
        await changePayment(tx, orderId, 'processing', 'customer', `Started ${method}`);
        // The customer may pay and close the page, so the worker asks the gateway too.
        await this.jobs.add(tx, 'payment.check', { paymentId: payment.id }, { delayMs: 30_000 });
      }
      return { order, payment };
    });
    const reference = payment.merchantReference;
    if (bank) return { reference, action: { kind: BANK, account: (await this.settings.get('bank_account'))!, reference }, expiresAt: payment.expiresAt! };
    try {
      // In the path, not the query: eSewa adds its own "?data=" to whatever address it is given.
      const returnUrl = `${this.config.origins.web}/pay/${order.number}/back/${method}/${reference}`;
      const s = await this.gateway(method).start({ ...payment, orderNumber: order.number, returnUrl, cancelUrl: `${returnUrl}/${this.cancelKey(payment.id)}` });
      await this.db.payment.update({ where: { id: payment.id }, data: { gatewayReference: s.gatewayReference, expiresAt: s.expiresAt } });
      return { reference, action: s.action, expiresAt: s.expiresAt };
    } catch (err) {
      log.error({ err, method }, 'could not start a payment');
      await this.db.$transaction(async (tx) => { await lockOrder(tx, orderId); await this.ended(tx, payment.id, 'failed'); });
      throw new AppError(502, 'gateway_unavailable', 'That payment service is not answering. You have not been charged. Try again or choose another way to pay.');
    }
  }

  /** Only the browser that was sent away has this, so nobody can cancel someone else's payment by guessing its reference. */
  private cancelKey(paymentId: string) { return hmac(this.config.sessionSecret, `cancel:${paymentId}`).slice(0, 32); }

  /** The browser came back from the gateway. This only tells us to go and ask. */
  async returned(method: string, query: Record<string, string>) {
    this.gateway(method);
    const p = query.reference ? await this.db.payment.findFirst({ where: { merchantReference: query.reference, gateway: method } }) : null;
    if (!p) throw notFound('Payment');
    const cancelled = !!query.cancel && safeEqual(query.cancel, this.cancelKey(p.id));
    try { await this.settle(p.id, cancelled); } catch (err) { log.warn({ err }, 'gateway did not answer, the worker will ask again'); }
    const now = await this.db.payment.findUniqueOrThrow({ where: { id: p.id }, include: { order: true } });
    return { order: now.order.number, payment: now.order.paymentStatus, attempt: now.status };
  }

  /** Asks the gateway what happened and records it. Safe to call any number of times. Returns false while there is no final answer. */
  async settle(paymentId: string, cancelled = false): Promise<boolean> {
    const p = await this.db.payment.findUniqueOrThrow({ where: { id: paymentId } });
    if (['paid', 'review', 'duplicate'].includes(p.status)) return true;
    const gateway = this.gateway(p.gateway), s = cancelled && p.status === 'open' && gateway.cancel ? await gateway.cancel(p) : await gateway.verify(p);
    if (s.state === 'pending') return p.status !== 'open';
    await this.db.$transaction(async (tx) => {
      const order = await lockOrder(tx, p.orderId);
      if (s.state === 'complete') await this.received(tx, order, paymentId, s, 'system');
      else if (s.state === 'check') {
        const now = await tx.payment.findUniqueOrThrow({ where: { id: paymentId } });
        if (!['paid', 'review', 'duplicate'].includes(now.status)) await this.review(tx, order, now, s.reason);
      } else await this.ended(tx, paymentId, s.state);
      await this.reached(tx, paymentId);
    });
    return true;
  }

  /** A gateway that cannot be reached counts as no answer yet. The customer may have paid, so we keep asking until the time limit, and then a person decides. */
  private async checkAgain(paymentId: string) {
    let down = false;
    try { if (await this.settle(paymentId)) return; } catch (err) { down = true; log.warn({ err, paymentId }, 'gateway did not answer, will ask again'); }
    const p = await this.db.payment.update({ where: { id: paymentId }, data: { checks: { increment: 1 } } });
    if (p.status !== 'open') return;
    if (p.expiresAt && Date.now() > p.expiresAt.getTime() + 24 * HOUR) {
      await this.db.$transaction(async (tx) => {
        const order = await lockOrder(tx, p.orderId), now = await tx.payment.findUniqueOrThrow({ where: { id: paymentId } });
        if (now.status !== 'open') return; // Answered while we waited for the lock.
        await this.review(tx, order, now, down ? 'The gateway could not be reached, so we don’t know if this was paid' : 'The gateway never gave a final answer');
        await this.reached(tx, paymentId);
      });
      return;
    }
    if (down && p.checks >= TELL_STAFF) await this.db.$transaction(async (tx) => {
      const { number } = await tx.customerOrder.findUniqueOrThrow({ where: { id: p.orderId } });
      await this.jobs.alert(tx, 'gateway_down', 'urgent', `${number}: ${this.gateway(p.gateway).name} is not answering, so we can’t tell if this order was paid. We keep asking.`, `gateway-down:${paymentId}`, p.orderId);
    });
    await this.jobs.add(this.db, 'payment.check', { paymentId }, { delayMs: Math.min(30_000 * 2 ** p.checks, 15 * 60_000) });
  }

  /** The alert about a silent gateway is no longer needed. */
  private async reached(tx: Tx, paymentId: string) { await tx.alert.updateMany({ where: { dedupeKey: `gateway-down:${paymentId}`, resolvedAt: null }, data: { resolvedAt: new Date(), resolvedBy: 'System' } }); }

  /** An attempt that brought no money. The order can be tried again unless another attempt is still open. */
  private async ended(tx: Tx, paymentId: string, state: 'failed' | 'cancelled' | 'expired') {
    const { count } = await tx.payment.updateMany({ where: { id: paymentId, status: { in: ['open', 'submitted'] } }, data: { status: state } });
    if (!count) return;
    const p = await tx.payment.findUniqueOrThrow({ where: { id: paymentId }, include: { order: true } });
    // Someone can still pay on a page we gave up on, and then close it. Ask twice more, so that money is found.
    if (p.gateway !== BANK) for (const h of [2, 24]) await this.jobs.add(tx, 'payment.late', { paymentId }, { delayMs: h * HOUR, dedupeKey: `late:${paymentId}:${h}` });
    const others = await tx.payment.count({ where: { orderId: p.orderId, status: { in: ['open', 'submitted'] } } });
    if (!others && p.order.paymentStatus === 'processing') await changePayment(tx, p.orderId, state === 'cancelled' ? 'cancelled' : 'failed', 'system', state === 'expired' ? 'The payment page ran out of time' : undefined);
  }

  /** Money arrived. The order must be locked. */
  private async received(tx: Tx, order: LockedOrder, paymentId: string, r: Received, actor: string) {
    const p = await tx.payment.findUniqueOrThrow({ where: { id: paymentId } });
    if (['paid', 'review', 'duplicate'].includes(p.status)) return;
    if (await tx.payment.count({ where: { gateway: p.gateway, gatewayTransactionId: r.transactionId, id: { not: p.id } } })) return this.review(tx, order, p, REUSED);
    const got = await tx.payment.update({ where: { id: p.id }, data: { gatewayTransactionId: r.transactionId, receivedMinor: r.amountMinor, receivedCurrency: r.currency, gatewayFeeMinor: r.feeMinor } });
    if (r.amountMinor !== p.amountMinor || r.currency !== p.currency) return this.review(tx, order, got, `Expected ${p.currency} ${(p.amountMinor / 100).toFixed(2)}, received ${r.currency} ${(r.amountMinor / 100).toFixed(2)}`);
    if (await tx.payment.count({ where: { orderId: order.id, status: 'paid' } })) {
      await tx.payment.update({ where: { id: p.id }, data: { status: 'duplicate' } });
      await tx.refund.create({ data: { orderId: order.id, paymentId: p.id, amountMinor: r.amountMinor, currency: p.currency, reason: 'Paid twice', requestedBy: 'system' } });
      return this.jobs.alert(tx, 'paid_twice', 'normal', `${order.number} was paid twice. A refund is waiting for approval.`, `duplicate:${p.id}`, order.id);
    }
    if (['failed', 'cancelled', 'expired'].includes(order.paymentStatus)) return this.review(tx, order, got, 'The money arrived after the order was closed');
    await this.paid(tx, order, got, actor);
  }

  /** Marks the order paid and queues the eSIM in one transaction, so one cannot happen without the other. */
  private async paid(tx: Tx, order: LockedOrder, p: Payment, actor: string) {
    await tx.payment.update({ where: { id: p.id }, data: { status: 'paid', paidAt: new Date() } });
    if (order.paymentStatus === 'pending') await changePayment(tx, order.id, 'processing', actor);
    await changePayment(tx, order.id, 'paid', actor);
    await changeFulfilment(tx, order.id, 'queued', 'system');
    for (const i of order.items) await this.jobs.add(tx, 'fulfil', { itemId: i.id, tries: 1 }, { dedupeKey: `fulfil:${i.id}` });
    await tx.couponRedemption.updateMany({ where: { orderId: order.id }, data: { status: 'used' } });
    await this.referrals.bought(tx, order.id);
    await this.notify.queue(tx, 'payment_received', order.email, { number: order.number, total: money(order.totalMinor, order.currency), token: await this.access.grant(tx, order.id, 'link') }, order.id);
  }

  private async review(tx: Tx, order: LockedOrder, p: Payment, reason: string) {
    await tx.payment.update({ where: { id: p.id }, data: { status: 'review', reviewReason: reason } });
    // An order already paid by another attempt keeps its status. Only the extra money needs a decision.
    if (['processing', 'failed', 'cancelled', 'expired'].includes(order.paymentStatus)) await changePayment(tx, order.id, 'review', 'system', reason);
    await this.jobs.alert(tx, 'payment_review', 'urgent', `${order.number}: ${reason}`, `review:${p.id}`, order.id);
  }

  // ── Bank transfers ──

  /** The payer's transaction number. It is a claim to be checked, not proof. */
  async submitTransfer(orderId: string, transactionNumber: string, staff?: StaffMember) {
    await this.db.$transaction(async (tx) => {
      const order = await lockOrder(tx, orderId);
      const p = await tx.payment.findFirst({ where: { orderId, gateway: BANK, status: 'open' }, orderBy: { createdAt: 'desc' } });
      if (!p) throw conflict('no_transfer', 'There is no bank transfer waiting for this order');
      if (!['pending', 'processing', 'failed', 'cancelled'].includes(order.paymentStatus)) throw conflict('not_payable', 'This order cannot be paid now');
      await tx.payment.update({ where: { id: p.id }, data: { status: 'submitted', submittedReference: transactionNumber, submittedByStaffId: staff?.id } });
      await changePayment(tx, orderId, 'processing', staff?.name ?? 'customer', 'Bank transfer details sent');
      await this.notify.queue(tx, 'payment_checking', order.email, { number: order.number }, order.id);
      if (staff) await this.audit.write(tx, staff, 'bank_transfer.submitted', 'payment', p.id, null, { transactionNumber });
    });
  }
  /** Finance compared it with the bank statement. The person who entered the details cannot also approve them. */
  async decideTransfer(by: StaffMember, paymentId: string, d: { approve: true; statementReference: string; amountMinor: number } | { approve: false; reason: string }) {
    await this.db.$transaction(async (tx) => {
      const found = await tx.payment.findUniqueOrThrow({ where: { id: paymentId } });
      const order = await lockOrder(tx, found.orderId), p = await tx.payment.findUniqueOrThrow({ where: { id: paymentId } });
      if (p.gateway !== BANK || p.status !== 'submitted') throw conflict('not_waiting', 'This transfer is not waiting for a decision');
      if (d.approve && p.submittedByStaffId === by.id) throw new AppError(403, 'two_people', 'Someone else must approve a transfer that you entered');
      if (d.approve) await this.received(tx, order, p.id, { state: 'complete', transactionId: d.statementReference, amountMinor: d.amountMinor, currency: 'NPR', feeMinor: 0 }, by.name);
      else await this.ended(tx, p.id, 'failed');
      await this.audit.write(tx, by, d.approve ? 'bank_transfer.approved' : 'bank_transfer.rejected', 'payment', p.id, null, d);
    });
  }

  // ── Payments that need a person ──

  /**
   * `accept` fulfils the order as if the payment were right. `refund` asks for the money to go back, which a second person approves.
   * `close` is for when no money reached us for this order.
   */
  async decideReview(by: StaffMember, paymentId: string, d: { decision: 'accept' | 'refund' | 'close'; note: string }) {
    await this.db.$transaction(async (tx) => {
      const found = await tx.payment.findUniqueOrThrow({ where: { id: paymentId } });
      const order = await lockOrder(tx, found.orderId), p = await tx.payment.findUniqueOrThrow({ where: { id: paymentId } });
      if (p.status !== 'review') throw conflict('not_in_review', 'This payment does not need a decision');
      const received = p.gatewayTransactionId ? p.receivedMinor : null;
      if (d.decision === 'close') {
        if (received) throw conflict('money_seen', 'Money did arrive for this payment. Accept it or refund it.');
        await tx.payment.update({ where: { id: p.id }, data: { status: 'failed' } });
        if (order.paymentStatus === 'review' && !(await tx.payment.count({ where: { orderId: order.id, status: 'review' } }))) await changePayment(tx, order.id, 'failed', by.name, d.note);
      } else if (!received) throw conflict('no_money_seen', 'No money has been matched to this payment, so it can only be closed');
      else if (d.decision === 'accept') {
        if (order.paymentStatus !== 'review') throw conflict('already_paid', 'This order is already paid. Refund this payment instead.');
        await this.paid(tx, order, p, by.name);
      } else {
        if (await tx.refund.count({ where: { paymentId, status: { not: 'rejected' } } })) throw conflict('already_requested', 'A refund has already been requested');
        if (p.receivedCurrency !== 'NPR' && p.receivedCurrency !== 'USD') throw conflict('other_currency', 'Refund this one in the gateway’s own portal');
        await tx.refund.create({ data: { orderId: order.id, paymentId, amountMinor: received, currency: p.receivedCurrency, reason: d.note, requestedBy: by.name, requestedByStaffId: by.id } });
      }
      await tx.alert.updateMany({ where: { dedupeKey: `review:${p.id}`, resolvedAt: null }, data: { resolvedAt: new Date(), resolvedBy: by.name } });
      await this.audit.write(tx, by, `payment_review.${d.decision}`, 'payment', p.id, { reason: p.reviewReason }, d);
    });
  }
}
const REUSED = 'That transaction already paid for another order';
