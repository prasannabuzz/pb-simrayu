import { Inject, Injectable } from '@nestjs/common';
import { conflict } from '../common/errors.ts';
import { Db } from '../db/db.service.ts';
import { DELETED, Notify } from '../notify/notify.service.ts';
import { Audit } from './audit.service.ts';

const MOVING = ['processing', 'review', 'refund_pending'] as const;

/**
 * Removes a person and keeps the books. An order keeps its number, plan, dates and amounts, because accounts and tax records need them.
 * The name, addresses, phone number, support messages and every way to open the order go.
 */
@Injectable()
export class AccountDeletion {
  constructor(@Inject(Db) private readonly db: Db, @Inject(Notify) private readonly notify: Notify, @Inject(Audit) private readonly audit: Audit) {}

  async delete(customerId: string) {
    await this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM customer WHERE id = ${customerId}::uuid FOR UPDATE`;
      const c = await tx.customer.findUniqueOrThrow({ where: { id: customerId } });
      // Guest orders with this address are theirs too: the address was proved when they signed up.
      const mine = { OR: [{ customerId }, { customerId: null, email: c.email }] };
      await tx.$queryRaw`SELECT id FROM customer_order WHERE "customerId" = ${customerId}::uuid OR ("customerId" IS NULL AND email = ${c.email}) FOR UPDATE`;
      // We still need to reach them while money or an eSIM is on its way.
      const open = await tx.customerOrder.findFirst({
        where: { AND: [mine, { OR: [{ paymentStatus: { in: [...MOVING] } }, { paymentStatus: { in: ['paid', 'partially_refunded'] }, fulfilmentStatus: { not: 'fulfilled' } }, { payments: { some: { status: { in: ['open', 'submitted', 'review'] } } } }, { refunds: { some: { status: { in: ['requested', 'processing', 'manual'] } } } }] }] }, select: { number: true },
      });
      if (open) throw conflict('order_open', `Order ${open.number} isn’t finished yet. You can delete your account once it has been delivered, refunded or closed.`);

      const orders = (await tx.customerOrder.findMany({ where: mine, select: { id: true } })).map((o) => o.id), theirs = { orderId: { in: orders } };
      await tx.orderAccess.deleteMany({ where: theirs });
      await tx.couponRedemption.updateMany({ where: { OR: [theirs, { email: c.email }] }, data: { email: DELETED } });
      await tx.notification.updateMany({ where: { OR: [theirs, { recipient: c.email }] }, data: { recipient: DELETED, payload: null } });
      await tx.oneTimeToken.deleteMany({ where: { OR: [{ subject: { in: [customerId, ...orders] } }, { subject: { endsWith: `:${c.email}` } }] } });
      const tickets = (await tx.supportTicket.findMany({ where: { OR: [{ email: c.email }, theirs] }, select: { id: true } })).map((t) => t.id);
      await tx.supportMessage.deleteMany({ where: { ticketId: { in: tickets } } });
      await tx.supportTicket.updateMany({ where: { id: { in: tickets } }, data: { email: DELETED, status: 'resolved' } });
      await tx.testimonial.deleteMany({ where: theirs });
      await tx.feedback.deleteMany({ where: theirs });
      // Notes are what staff wrote about the person.
      await tx.orderNote.deleteMany({ where: theirs });
      await tx.customerOrder.updateMany({ where: { id: { in: orders } }, data: { customerId: null, name: 'Deleted customer', email: DELETED, phone: '' } });
      // Without an owner a code would work for anyone, so it is switched off first.
      await tx.coupon.updateMany({ where: { ownerId: customerId }, data: { active: false } });
      await tx.customer.delete({ where: { id: customerId } }); // Sessions and answers about offers go with it.
      await this.audit.write(tx, 'system', 'customer.deleted_account', 'customer', customerId, null, { orders: orders.length });
      await this.notify.queue(tx, 'account_deleted', c.email, { name: c.name });
    });
  }
}
