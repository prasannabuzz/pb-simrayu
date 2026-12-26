import { Controller, Delete, Get, Header, HttpCode, Inject, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { Testimonial } from '../answers.ts';
import { badRequest, conflict, isUniqueViolation } from '../common/errors.ts';
import { Id, text, ZAnswer, ZBody } from '../common/zod.ts';
import { CONFIG, environmentAllowed, type Config } from '../config.ts';
import { Db } from '../db/db.service.ts';
import { Audit } from '../identity/audit.service.ts';
import { CurrentStaff, Public, Staff, type StaffMember } from '../identity/auth.ts';
import { DELETED } from '../notify/notify.service.ts';

/** One or two would look like all we have, so the website shows none until there are this many. */
const NEEDED = 3, SHOWN = 6;
/** Who added a testimonial that came through the feedback form. Otherwise it is a member of staff. */
export const BY_CUSTOMER = 'the customer';
const add = z.object({
  orderNumber: z.string().trim().toUpperCase().regex(/^SR-[A-Z0-9]{4,20}$/, 'Enter an order number like SR-7K2M9QXA'),
  text: z.string().trim().min(15, 'Enter what the customer wrote').max(600, 'Use 600 characters or fewer'),
  name: text(60, 'Enter the name they agreed to show'),
  permission: text(200, 'Write where their permission is kept'),
  agreed: z.literal(true, 'You need the customer’s written permission'),
});
const placeOf = (o: { items: { packageSnapshot: unknown }[] }) => (o.items[0]!.packageSnapshot as { destination: { name: string } }).destination.name;
const order = { select: { number: true, items: { select: { packageSnapshot: true }, take: 1 } } } as const;

@ApiTags('Content')
@Public()
@Controller('testimonials')
export class TestimonialsController {
  constructor(@Inject(Db) private readonly db: Db) {}
  @ApiOperation({ summary: `The newest ${SHOWN}. Empty until ${NEEDED} are published` })
  @ZAnswer([Testimonial]) @Header('cache-control', 'public, max-age=60') @Get()
  async list() {
    const rows = await this.db.testimonial.findMany({ where: { publishedAt: { not: null } }, orderBy: { publishedAt: 'desc' }, take: SHOWN, include: { order } });
    return rows.length < NEEDED ? [] : rows.map((t) => ({ id: t.id, text: t.text, name: t.name, place: placeOf(t.order) }));
  }
}

/**
 * Only real customers: each one belongs to a delivered order, and an order has at most one.
 * The words can't be edited, because they are the customer's. To fix a typing mistake, remove it and add it again.
 * Staff here learn that an order was delivered and where to, and nothing else about it.
 */
@ApiTags('CMS')
@Controller('cms/testimonials')
export class CmsTestimonialsController {
  constructor(@Inject(Db) private readonly db: Db, @Inject(Audit) private readonly audit: Audit, @Inject(CONFIG) private readonly config: Config) {}

  @Staff('content.view') @Get()
  async list() {
    const [rows, home] = await Promise.all([
      this.db.testimonial.findMany({ orderBy: { createdAt: 'desc' }, include: { order } }),
      this.db.contentRevision.findFirst({ where: { status: 'published', entry: { type: 'banner', slug: 'home' } }, select: { body: true } }),
    ]);
    // Without a homepage in the CMS, the website uses its built-in one, which has the section.
    return { needed: NEEDED, shown: SHOWN, onHomepage: !home || home.body.split('\n').some((x) => x.trim() === 'reviews'), items: rows.map(({ order: o, orderId: _, ...t }) => ({ ...t, order: o.number, place: placeOf(o) })) };
  }

  @Staff('content.edit') @Post()
  async add(@CurrentStaff() by: StaffMember, @ZBody(add) { orderNumber, agreed: _, ...b }: z.infer<typeof add>) {
    const wrong = (code: string, message: string) => badRequest(code, message, { orderNumber: message });
    try {
      return await this.db.$transaction(async (tx) => {
        // Locked, so an account being deleted at this moment can't leave the words behind.
        await tx.$queryRaw`SELECT id FROM customer_order WHERE number = ${orderNumber} FOR UPDATE`;
        const o = await tx.customerOrder.findUnique({ where: { number: orderNumber }, select: { id: true, email: true, environment: true, fulfilmentStatus: true } });
        if (!o) throw wrong('no_order', 'There is no order with this number');
        if (o.email === DELETED) throw wrong('customer_gone', 'This customer deleted their account, so their words can’t be used');
        if (o.fulfilmentStatus !== 'fulfilled' || !environmentAllowed(this.config.env, o.environment)) throw wrong('not_delivered', 'This order was not delivered');
        const t = await tx.testimonial.create({ data: { ...b, orderId: o.id, addedBy: by.name } });
        await this.audit.write(tx, by, 'testimonial.added', 'testimonial', t.id, null, { order: orderNumber });
        return { id: t.id };
      });
    } catch (e) { throw isUniqueViolation(e) ? wrong('order_used', 'This order already has a testimonial') : e; }
  }

  @Staff('content.publish') @HttpCode(204) @Post(':id/publish') publish(@Id() id: string, @CurrentStaff() by: StaffMember) { return this.show(by, id, true); }
  @ApiOperation({ summary: 'Off the website, and back to waiting' })
  @Staff('content.publish') @HttpCode(204) @Post(':id/unpublish') unpublish(@Id() id: string, @CurrentStaff() by: StaffMember) { return this.show(by, id, false); }

  @ApiOperation({ summary: 'Deletes the words and the name for good. A published one must be taken down first' })
  @Staff('content.edit') @HttpCode(204) @Delete(':id')
  async remove(@Id() id: string, @CurrentStaff() by: StaffMember) {
    await this.db.$transaction(async (tx) => {
      const t = await tx.testimonial.findUniqueOrThrow({ where: { id }, include: { order } });
      if (!(await tx.testimonial.deleteMany({ where: { id, publishedAt: null } })).count) throw conflict('published', 'Take it down before removing it');
      // The feedback form keeps the same words. The stars stay.
      if (t.addedBy === BY_CUSTOMER) await tx.feedback.updateMany({ where: { orderId: t.orderId }, data: { text: '' } });
      // The audit log is kept, so it must not hold the words or the name.
      await this.audit.write(tx, by, 'testimonial.removed', 'testimonial', id, { order: t.order.number });
    });
  }

  private async show(by: StaffMember, id: string, on: boolean) {
    await this.db.$transaction(async (tx) => {
      await tx.testimonial.findUniqueOrThrow({ where: { id } });
      const { count } = await tx.testimonial.updateMany({ where: { id, publishedAt: on ? null : { not: null } }, data: on ? { publishedAt: new Date(), publishedBy: by.name } : { publishedAt: null, publishedBy: null } });
      if (!count) throw conflict('wrong_state', on ? 'It is already published' : 'It is not published');
      await this.audit.write(tx, by, on ? 'testimonial.published' : 'testimonial.unpublished', 'testimonial', id);
    });
  }
}
