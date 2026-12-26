import { Controller, Get, HttpCode, Inject, Patch, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { randomCode } from '../common/crypto.ts';
import { conflict } from '../common/errors.ts';
import { RateLimit, RateLimiter } from '../common/rate-limit.ts';
import { Ticket } from '../answers.ts';
import { email, Id, page, paged, text, ZAnswer, ZBody, ZQuery } from '../common/zod.ts';
import { Db } from '../db/db.service.ts';
import type { Prisma } from '../generated/prisma/client.ts';
import { TicketStatus } from '../generated/prisma/enums.ts';
import { Audit } from '../identity/audit.service.ts';
import { CurrentStaff, Public, Staff, type StaffMember } from '../identity/auth.ts';
import { Notify } from '../notify/notify.service.ts';

const ask = z.object({ topic: text(80, 'Choose what it’s about'), email, orderNumber: z.string().trim().max(40).default(''), message: text(4000, 'Tell us what happened').pipe(z.string().min(10, 'Add a little more detail')), ticket: z.string().trim().max(20).default('').describe('The reference from our email, when this answers it') });
const list = page.extend({ status: z.enum(TicketStatus).optional(), search: z.string().trim().max(100).optional(), mine: z.stringbool().optional() });
const say = z.object({ text: text(4000, 'Write a message') });
const change = z.object({ status: z.enum(TicketStatus).optional(), mine: z.boolean().optional().describe('true takes the ticket, false gives it back') });

/** The website's contact form. */
@ApiTags('Support')
@Public()
@Controller('support')
export class SupportController {
  constructor(@Inject(Db) private readonly db: Db, @Inject(Notify) private readonly notify: Notify, @Inject(RateLimiter) private readonly limiter: RateLimiter) {}

  @ApiOperation({ summary: 'Send a message to support. The answer never says whether an order or a ticket exists' })
  @ZAnswer(Ticket, 202) @RateLimit(10, 3600) @HttpCode(202) @Post()
  async ask(@ZBody(ask) b: z.infer<typeof ask>) {
    await this.limiter.check('support', b.email, 5, 3600); // Each message sends an email, so nobody can use us to fill someone's inbox.
    return this.db.$transaction(async (tx) => {
      const known = b.ticket ? await tx.supportTicket.findFirst({ where: { number: b.ticket.toUpperCase(), email: b.email } }) : null;
      const message = { kind: 'customer', author: b.email, text: b.message };
      if (known) {
        await tx.supportMessage.create({ data: { ...message, ticketId: known.id } });
        await tx.supportTicket.update({ where: { id: known.id }, data: { status: 'open', updatedAt: new Date() } });
        return { number: known.number };
      }
      const order = b.orderNumber ? await tx.customerOrder.findFirst({ where: { number: b.orderNumber.toUpperCase(), email: b.email } }) : null;
      const t = await tx.supportTicket.create({ data: { number: `T-${randomCode(7)}`, topic: b.topic, email: b.email, orderId: order?.id, orderNumber: b.orderNumber || null, messages: { create: message } } });
      await this.notify.queue(tx, 'ticket_received', b.email, { number: t.number });
      return { number: t.number };
    });
  }
}

@ApiTags('Operations: support')
@Controller('ops/tickets')
export class OpsSupportController {
  constructor(@Inject(Db) private readonly db: Db, @Inject(Notify) private readonly notify: Notify, @Inject(Audit) private readonly audit: Audit) {}

  @Staff('support.view') @Get()
  async list(@CurrentStaff() by: StaffMember, @ZQuery(list) q: z.infer<typeof list>) {
    const like = { contains: q.search, mode: 'insensitive' as const };
    const where: Prisma.SupportTicketWhereInput = { status: q.status, staffId: q.mine ? by.id : undefined, ...(q.search && { OR: [{ number: like }, { email: like }, { orderNumber: like }, { topic: like }] }) };
    const [items, total] = await Promise.all([this.db.supportTicket.findMany({ where, include: { _count: { select: { messages: true } } }, orderBy: { updatedAt: 'desc' }, ...paged(q) }), this.db.supportTicket.count({ where })]);
    return { items, total };
  }
  @ApiOperation({ summary: 'One ticket. `orderId` is there only when the order belongs to the same email address' })
  @Staff('support.view') @Get(':id')
  one(@Id() id: string) { return this.db.supportTicket.findUniqueOrThrow({ where: { id }, include: { messages: { orderBy: { at: 'asc' } }, order: { select: { id: true, number: true, name: true } } } }); }

  @ApiOperation({ summary: 'Email an answer to the customer' })
  @Staff('support.edit') @HttpCode(204) @Post(':id/replies')
  async reply(@Id() id: string, @CurrentStaff() by: StaffMember, @ZBody(say) b: z.infer<typeof say>) {
    await this.db.$transaction(async (tx) => {
      const t = await tx.supportTicket.findUniqueOrThrow({ where: { id } });
      await tx.supportMessage.create({ data: { ticketId: id, kind: 'reply', author: by.name, staffId: by.id, text: b.text } });
      await tx.supportTicket.update({ where: { id }, data: { status: 'waiting', updatedAt: new Date(), ...(!t.staffId && { staffId: by.id, staffName: by.name }) } });
      await this.notify.queue(tx, 'ticket_reply', t.email, { number: t.number, text: b.text });
      await this.audit.write(tx, by, 'ticket.answered', 'ticket', id);
    });
  }
  @ApiOperation({ summary: 'A note for staff only' })
  @Staff('support.edit') @Post(':id/notes')
  note(@Id() ticketId: string, @CurrentStaff() by: StaffMember, @ZBody(say) b: z.infer<typeof say>) { return this.db.supportMessage.create({ data: { ticketId, kind: 'note', author: by.name, staffId: by.id, text: b.text } }); }

  @Staff('support.edit') @HttpCode(204) @Patch(':id')
  async change(@Id() id: string, @CurrentStaff() by: StaffMember, @ZBody(change) b: z.infer<typeof change>) {
    await this.db.$transaction(async (tx) => {
      const t = await tx.supportTicket.findUniqueOrThrow({ where: { id } });
      if (b.mine && t.staffId && t.staffId !== by.id) throw conflict('taken', `${t.staffName} is already looking after this`);
      const after = { status: b.status, ...(b.mine !== undefined && { staffId: b.mine ? by.id : null, staffName: b.mine ? by.name : null }) };
      await tx.supportTicket.update({ where: { id }, data: { ...after, updatedAt: new Date() } });
      await this.audit.write(tx, by, 'ticket.changed', 'ticket', id, { status: t.status, staff: t.staffName }, after);
    });
  }
}
