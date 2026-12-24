import { Controller, Get, HttpCode, Inject, Patch, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { AppError } from '../common/errors.ts';
import { Id, page, paged, text, ZBody, ZQuery } from '../common/zod.ts';
import { Db } from '../db/db.service.ts';
import type { Prisma } from '../generated/prisma/client.ts';
import { Audit } from '../identity/audit.service.ts';
import { CurrentStaff, Staff, type StaffMember } from '../identity/auth.ts';
import { Fulfilment } from '../fulfilment/fulfilment.service.ts';
import { Orders } from '../orders/orders.service.ts';
import { orderLabel } from '../orders/states.ts';
import { Payments } from '../payments/payments.service.ts';
import { Reconciliation } from '../payments/reconciliation.service.ts';
import { Refunds } from '../payments/refunds.service.ts';
import { SupplierAccounts } from '../suppliers/accounts.service.ts';
import { REFUND_REASONS } from '../suppliers/adapter.ts';
import { AttemptStatus, DeliveryStatus, FulfilmentStatus, PaymentStatus, RefundStatus } from '../generated/prisma/enums.ts';

const list = page.extend({ search: z.string().trim().max(100).optional(), payment: z.enum(PaymentStatus).optional(), fulfilment: z.enum(FulfilmentStatus).optional(), delivery: z.enum(DeliveryStatus).optional(), from: z.coerce.date().optional(), to: z.coerce.date().optional(), needsAttention: z.stringbool().optional(), method: z.string().max(40).optional(), sort: z.enum(['newest', 'oldest', 'highest', 'lowest']).default('newest') });
const SORT = { newest: { createdAt: 'desc' }, oldest: { createdAt: 'asc' }, highest: { totalMinor: 'desc' }, lowest: { totalMinor: 'asc' } } as const;
const paymentList = page.extend({ status: z.enum(AttemptStatus).optional(), method: z.string().max(40).optional(), search: z.string().trim().max(100).optional() });
const cancel = z.object({ note: text(500, 'Give a reason') });
const note = z.object({ text: text(2000) }), reason = z.object({ note: text(500, 'Say how you confirmed it') });
const transfer = z.object({ transactionNumber: text(60) });
const decideTransfer = z.discriminatedUnion('approve', [
  z.object({ approve: z.literal(true), statementReference: text(80, 'Enter the reference from the bank statement'), amountMinor: z.number().int().positive() }),
  z.object({ approve: z.literal(false), reason: text(500, 'Give a reason') }),
]);
const review = z.object({ decision: z.enum(['accept', 'refund', 'close']), note: text(500, 'Give a reason') });
const isoDay = z.iso.date('Choose a date');
const statement = z.object({ method: text(40), from: isoDay, to: isoDay, rows: z.array(z.tuple([z.string().trim().min(1).max(120), z.string().trim().max(30)])).max(2000, 'Use a shorter time, with at most 2,000 rows').describe('For each payment: the number, then the amount in rupees or dollars, as the statement shows them') }).refine((b) => b.from <= b.to, { path: ['to'], message: 'The end is before the start' });
const askRefund = z.object({ amountMinor: z.number().int().positive().optional().describe('Leave out for the whole amount'), reason: text(500, 'Give a reason') });
const decideRefund = z.object({ approve: z.boolean(), note: text(500, 'Give a reason') });
const sent = z.object({ reference: text(100, 'Enter the reference of the refund you sent') });
const askSupplier = z.object({ esimIds: z.array(z.uuid()).min(1).max(10), reason: z.enum(REFUND_REASONS), notes: z.string().trim().max(255).default('') }).refine((b) => b.reason !== 'other' || b.notes, { path: ['notes'], message: 'Explain the reason' });
const supplierOutcome = z.object({ approved: z.boolean(), creditAmount: z.string().regex(/^\d{1,6}(\.\d{1,4})?$/, 'Enter an amount such as 4.50').optional().describe('US dollars returned to our credit'), note: text(500, 'Say how the supplier answered') });
const refundList = page.extend({ status: z.enum(RefundStatus).optional() });
const alerts = page.extend({ open: z.stringbool().default(true) });
const status = z.object({ status: z.enum(['active', 'restricted']) });
const customers = page.extend({ search: z.string().trim().max(100).optional() });

const OPEN_REFUND = { some: { status: 'requested' as const } };
const attention: Prisma.CustomerOrderWhereInput = { OR: [{ paymentStatus: 'review' }, { fulfilmentStatus: { in: ['unknown', 'failed'] } }, { deliveryStatus: 'send_failed' }, { refunds: OPEN_REFUND }, { payments: { some: { status: { in: ['submitted', 'review'] } } } }] };

@ApiTags('Operations: orders and money')
@Controller('ops')
export class OpsOrdersController {
  constructor(@Inject(Db) private readonly db: Db, @Inject(Fulfilment) private readonly fulfilment: Fulfilment, @Inject(Payments) private readonly payments: Payments, @Inject(Refunds) private readonly refunds: Refunds, @Inject(Audit) private readonly audit: Audit, @Inject(Orders) private readonly orders: Orders, @Inject(SupplierAccounts) private readonly accounts: SupplierAccounts, @Inject(Reconciliation) private readonly reconciliation: Reconciliation) {}

  @Staff('orders.view') @Get('orders')
  async list(@ZQuery(list) q: z.infer<typeof list>) {
    const s = q.search, like = { contains: s, mode: 'insensitive' as const };
    const where: Prisma.CustomerOrderWhereInput = { AND: [
      { paymentStatus: q.payment, fulfilmentStatus: q.fulfilment, deliveryStatus: q.delivery, createdAt: { gte: q.from, lt: q.to } }, q.method ? { payments: { some: { gateway: q.method } } } : {}, q.needsAttention ? attention : {},
      s ? { OR: [{ number: like }, { email: like }, { name: like }, { payments: { some: { gatewayTransactionId: s } } }, { items: { some: { supplierOrders: { some: { esims: { some: { iccid: s } } } } } } }] } : {},
    ] };
    const [rows, total] = await Promise.all([this.db.customerOrder.findMany({ where, include: { items: true, payments: { orderBy: { createdAt: 'desc' }, take: 1 }, _count: { select: { refunds: { where: { status: 'requested' } } } } }, orderBy: [SORT[q.sort], { id: 'desc' }], ...paged(q) }), this.db.customerOrder.count({ where })]);
    return { total, items: rows.map((o) => ({ id: o.id, number: o.number, environment: o.environment, createdAt: o.createdAt, name: o.name, email: o.email, label: orderLabel(o, o._count.refunds > 0), payment: o.paymentStatus, fulfilment: o.fulfilmentStatus, delivery: o.deliveryStatus, method: o.payments[0]?.gateway ?? null, plan: (o.items[0]!.packageSnapshot as { title: string }).title, quantity: o.items[0]!.quantity, totalMinor: o.totalMinor, currency: o.currency })) };
  }

  @ApiOperation({ summary: 'Everything about one order. Costs appear only for roles that may see them. QR codes are never shown to staff' })
  @Staff('orders.view') @Get('orders/:id')
  async one(@Id() id: string, @CurrentStaff() by: StaffMember) {
    const costs = by.permissions.has('costs.view');
    const o = await this.db.customerOrder.findUniqueOrThrow({
      where: { id }, include: {
        items: { include: { supplierOrders: { include: { esims: { select: { id: true, iccid: true, activatedAt: true, expiresAt: true, supplierRefunds: { omit: { creditAmount: !costs }, orderBy: { createdAt: 'asc' } } } }, supplier: { select: { name: true, environment: true } } }, orderBy: { attempt: 'asc' } } } },
        payments: { orderBy: { createdAt: 'asc' } }, refunds: { orderBy: { createdAt: 'asc' } }, events: { orderBy: { at: 'asc' } }, notes: { orderBy: { at: 'desc' } }, notifications: { select: { template: true, status: true, attempts: true, sentAt: true, createdAt: true }, orderBy: { createdAt: 'asc' } }, redemption: { include: { coupon: { select: { code: true, percent: true, kind: true } } } },
      },
    });
    const { idempotencyKey: _, quoteId: __, items, ...rest } = o;
    return { ...rest, label: orderLabel(o, o.refunds.some((r) => r.status === 'requested')), items: items.map(({ costSnapshot, retailSnapshot, costCurrency, ...i }) => ({ ...i, ...(costs && { cost: { net: costSnapshot, recommendedRetail: retailSnapshot, currency: costCurrency } }) })) };
  }

  @Staff('orders.edit') @Post('orders/:id/notes')
  note(@Id() id: string, @CurrentStaff() by: StaffMember, @ZBody(note) b: z.infer<typeof note>) { return this.db.orderNote.create({ data: { orderId: id, staffId: by.id, author: by.name, text: b.text } }); }
  @ApiOperation({ summary: 'Order again after a failure' })
  @Staff('orders.edit') @HttpCode(204) @Post('orders/:id/retry') async retry(@Id() id: string, @CurrentStaff() by: StaffMember) { await this.fulfilment.retry(by, id); }
  @ApiOperation({ summary: 'Record that the supplier confirmed no order exists. Searches once more first' })
  @Staff('orders.edit') @HttpCode(200) @Post('orders/:id/confirm-no-supplier-order') missing(@Id() id: string, @CurrentStaff() by: StaffMember, @ZBody(reason) b: z.infer<typeof reason>) { return this.fulfilment.confirmNoOrder(by, id, b.note); }
  @Staff('orders.resend') @HttpCode(202) @Post('orders/:id/resend') async resend(@Id() id: string, @CurrentStaff() by: StaffMember) { await this.fulfilment.resend(by, id); return { queued: true }; }

  @ApiOperation({ summary: 'Cancel an order nobody has paid for' })
  @Staff('orders.edit') @HttpCode(204) @Post('orders/:id/cancel') async cancel(@Id() id: string, @CurrentStaff() by: StaffMember, @ZBody(cancel) b: z.infer<typeof cancel>) { await this.orders.close(by, id, b.note); }

  // ── Payments ──
  @ApiOperation({ summary: 'Every way to pay this server is connected to. `ready` is false while the bank account is missing' })
  @Staff('finance.view') @Get('payment-methods') methods() { return this.payments.allMethods(); }
  @Staff('finance.view') @Get('payments')
  async paymentList(@ZQuery(paymentList) q: z.infer<typeof paymentList>) {
    const like = { contains: q.search, mode: 'insensitive' as const };
    const where: Prisma.PaymentWhereInput = { status: q.status, gateway: q.method, ...(q.search && { OR: [{ merchantReference: like }, { gatewayTransactionId: like }, { submittedReference: like }, { order: { name: like } }] }) };
    const [items, total] = await Promise.all([this.db.payment.findMany({ where, include: { order: { select: { id: true, number: true, name: true, paymentStatus: true } } }, orderBy: { createdAt: 'desc' }, ...paged(q) }), this.db.payment.count({ where })]);
    return { items, total };
  }
  @ApiOperation({ summary: 'Payments waiting for a person: bank transfers, mismatches and late money' })
  @Staff('finance.view') @Get('payments/waiting')
  waiting() { return this.db.payment.findMany({ where: { status: { in: ['submitted', 'review'] } }, include: { order: { select: { id: true, number: true, name: true, paymentStatus: true } } }, orderBy: { createdAt: 'asc' }, take: 200 }); }
  @ApiOperation({ summary: 'Enter transfer details for a customer. Someone else must approve them' })
  @Staff('finance.edit') @HttpCode(204) @Post('orders/:id/bank-transfer') async enterTransfer(@Id() id: string, @CurrentStaff() by: StaffMember, @ZBody(transfer) b: z.infer<typeof transfer>) { await this.payments.submitTransfer(id, b.transactionNumber, by); }
  @ApiOperation({ summary: 'Approve or reject a transfer after checking the bank statement' })
  @Staff('finance.edit') @HttpCode(204) @Post('payments/:id/bank-transfer') async decideTransfer(@Id() id: string, @CurrentStaff() by: StaffMember, @ZBody(decideTransfer) b: z.infer<typeof decideTransfer>) { await this.payments.decideTransfer(by, id, b); }
  @Staff('finance.edit') @HttpCode(204) @Post('payments/:id/review') async review(@Id() id: string, @CurrentStaff() by: StaffMember, @ZBody(review) b: z.infer<typeof review>) { await this.payments.decideReview(by, id, b); }
  @ApiOperation({ summary: 'Compare a payment company’s statement with our payments. Dates are in Nepal time. Changes nothing' })
  @Staff('finance.view') @HttpCode(200) @Post('reconciliation') reconcile(@CurrentStaff() by: StaffMember, @ZBody(statement) b: z.infer<typeof statement>) { return this.reconciliation.compare(by, b); }

  // ── Refunds ──
  @Staff('refunds.view') @Get('refunds')
  async refundList(@ZQuery(refundList) q: z.infer<typeof refundList>) {
    const where = { status: q.status };
    const [items, total] = await Promise.all([this.db.refund.findMany({ where, include: { order: { select: { id: true, number: true, name: true, fulfilmentStatus: true, deliveryStatus: true } }, payment: { select: { gateway: true, status: true } } }, orderBy: { createdAt: 'desc' }, ...paged(q) }), this.db.refund.count({ where })]);
    return { items, total };
  }
  @ApiOperation({ summary: 'What to check before refunding: when the eSIM was ready, whether it was opened, and data used' })
  @Staff('refunds.view') @Get('orders/:id/refund-facts') facts(@Id() id: string) { return this.orders.refundFacts(id); }
  @Staff('refunds.request') @Post('orders/:id/refunds') askRefund(@Id() id: string, @CurrentStaff() by: StaffMember, @ZBody(askRefund) b: z.infer<typeof askRefund>) { return this.refunds.request(id, b, by); }
  @ApiOperation({ summary: 'Approve or reject. Nobody can approve a refund they requested' })
  @Staff('refunds.approve') @HttpCode(204) @Post('refunds/:id/decision') async decideRefund(@Id() id: string, @CurrentStaff() by: StaffMember, @ZBody(decideRefund) b: z.infer<typeof decideRefund>) { await this.refunds.decide(by, id, b); }
  @ApiOperation({ summary: 'Record a refund that Finance sent outside this system' })
  @Staff('finance.edit') @HttpCode(204) @Post('refunds/:id/sent') async sent(@Id() id: string, @CurrentStaff() by: StaffMember, @ZBody(sent) b: z.infer<typeof sent>) { await this.refunds.complete(id, b.reference, by); }
  @ApiOperation({ summary: 'Ask the supplier to return the cost of unused eSIMs. This does not refund the customer' })
  @Staff('refunds.approve') @HttpCode(200) @Post('orders/:id/supplier-refunds') askSupplier(@Id() id: string, @CurrentStaff() by: StaffMember, @ZBody(askSupplier) b: z.infer<typeof askSupplier>) { return this.accounts.requestRefund(by, id, b); }
  @ApiOperation({ summary: 'Record what the supplier decided. They answer by email' })
  @Staff('refunds.approve') @HttpCode(204) @Post('supplier-refunds/:id/outcome') async supplierOutcome(@Id() id: string, @CurrentStaff() by: StaffMember, @ZBody(supplierOutcome) b: z.infer<typeof supplierOutcome>) { await this.accounts.recordOutcome(by, id, b); }

  @ApiOperation({ summary: 'Requests to suppliers that have no answer yet' })
  @Staff('refunds.view') @Get('supplier-refunds')
  async supplierRefunds() {
    const rows = await this.db.supplierRefund.findMany({ where: { status: { in: ['sending', 'unknown', 'requested'] } }, omit: { creditAmount: true }, include: { esim: { select: { iccid: true, supplierOrder: { select: { supplier: { select: { name: true } }, item: { select: { order: { select: { id: true, number: true } } } } } } } } }, orderBy: { createdAt: 'asc' }, take: 200 });
    return rows.map(({ esim, ...r }) => ({ ...r, iccid: esim.iccid, supplier: esim.supplierOrder.supplier.name, order: esim.supplierOrder.item.order }));
  }

  // ── Customers ──
  @Staff('customers.view') @Get('customers')
  async customers(@ZQuery(customers) q: z.infer<typeof customers>) {
    const like = { contains: q.search, mode: 'insensitive' as const }, where = q.search ? { OR: [{ email: like }, { name: like }] } : {};
    const [items, total] = await Promise.all([this.db.customer.findMany({ where, select: { id: true, name: true, email: true, phone: true, status: true, createdAt: true, _count: { select: { orders: true } } }, orderBy: { createdAt: 'desc' }, ...paged(q) }), this.db.customer.count({ where })]);
    return { items, total };
  }
  @ApiOperation({ summary: 'Restrict or restore an account. Restricting signs the customer out' })
  @Staff('customers.edit') @HttpCode(204) @Patch('customers/:id')
  async restrict(@Id() id: string, @CurrentStaff() by: StaffMember, @ZBody(status) b: z.infer<typeof status>) {
    await this.db.$transaction(async (tx) => {
      const before = await tx.customer.findUniqueOrThrow({ where: { id } });
      await tx.customer.update({ where: { id }, data: { status: b.status } });
      if (b.status === 'restricted') await tx.customerSession.deleteMany({ where: { customerId: id } });
      await this.audit.write(tx, by, `customer.${b.status}`, 'customer', id, { status: before.status }, b);
    });
  }

  // ── Dashboard ──
  @Staff('orders.view') @Get('alerts')
  async alerts(@ZQuery(alerts) q: z.infer<typeof alerts>) {
    const where = q.open ? { resolvedAt: null } : {};
    const [items, total] = await Promise.all([this.db.alert.findMany({ where, orderBy: { createdAt: 'desc' }, ...paged(q) }), this.db.alert.count({ where })]);
    return { items, total };
  }
  @Staff('orders.edit') @HttpCode(204) @Post('alerts/:id/resolve')
  async resolve(@Id() id: string, @CurrentStaff() by: StaffMember) {
    if (!(await this.db.alert.updateMany({ where: { id, resolvedAt: null }, data: { resolvedAt: new Date(), resolvedBy: by.name } })).count) throw new AppError(404, 'not_found', 'Alert not found, or already resolved');
  }
  @ApiOperation({ summary: 'Counts for the dashboard. Money appears only for roles with finance access' })
  @Staff('orders.view') @Get('summary')
  async summary(@CurrentStaff() by: StaffMember) {
    const since = new Date(Date.now() - 30 * 86_400_000), recent = { createdAt: { gte: since } };
    const [tickets, orders, needsAttention, urgent, transfers, refunds] = await Promise.all([this.db.supportTicket.count({ where: { status: 'open' } }), this.db.customerOrder.count({ where: recent }), this.db.customerOrder.count({ where: attention }), this.db.alert.count({ where: { resolvedAt: null, severity: 'urgent' } }), this.db.payment.count({ where: { status: 'submitted' } }), this.db.refund.count({ where: { status: 'requested' } })]);
    const base = { days: 30, orders, needsAttention, urgentAlerts: urgent, transfersWaiting: transfers, refundsWaiting: refunds, ticketsOpen: tickets };
    if (!by.permissions.has('finance.view')) return base;
    const [paid, returned] = await Promise.all([
      this.db.payment.groupBy({ by: ['currency'], where: { status: 'paid', paidAt: { gte: since } }, _sum: { receivedMinor: true, gatewayFeeMinor: true } }),
      this.db.refund.groupBy({ by: ['currency'], where: { status: 'completed', completedAt: { gte: since }, payment: { status: 'paid' } }, _sum: { amountMinor: true } }),
    ]);
    return { ...base, money: paid.map((p) => ({ currency: p.currency, receivedMinor: p._sum.receivedMinor ?? 0, gatewayFeesMinor: p._sum.gatewayFeeMinor ?? 0, refundedMinor: returned.find((r) => r.currency === p.currency)?._sum.amountMinor ?? 0 })) };
  }
}
