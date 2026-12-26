import { Controller, Get, Header, HttpCode, Inject, Param, Post, Req as Request } from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request as HttpRequest } from 'express';
import { z } from 'zod';
import { FeedbackForm } from '../answers.ts';
import { BY_CUSTOMER } from '../cms/testimonials.controller.ts';
import { RateLimit } from '../common/rate-limit.ts';
import { page, paged, ZAnswer, ZBody, ZQuery } from '../common/zod.ts';
import { Db } from '../db/db.service.ts';
import { Public, Staff } from '../identity/auth.ts';
import { OrderAccessService } from '../orders/access.service.ts';
import { Feedback } from './feedback.service.ts';

const stars = 'Choose from 1 to 5 stars';
const give = z.object({
  rating: z.number(stars).int(stars).min(1, stars).max(5, stars),
  text: z.string().trim().max(600, 'Use 600 characters or fewer').default(''),
  share: z.boolean().default(false).describe('The customer ticked the box beside `agreement`. Then the text and a name are needed'),
  name: z.string().trim().max(60, 'Use 60 characters or fewer').default(''),
});
const list = page.extend({ rating: z.coerce.number().int().min(1).max(5).optional().catch(undefined) });
const withToken = ApiHeader({ name: 'x-order-token', required: false, description: 'Needed unless the order belongs to the signed-in customer' });

@ApiTags('Orders')
@Public()
@Controller('orders/:number/feedback')
export class FeedbackController {
  constructor(@Inject(OrderAccessService) private readonly access: OrderAccessService, @Inject(Feedback) private readonly feedback: Feedback) {}

  @ApiOperation({ summary: 'Whether this order can be rated, and the words a customer agrees to when they share their comment' })
  @withToken @ZAnswer(FeedbackForm) @Header('cache-control', 'no-store') @Get()
  async form(@Request() req: HttpRequest, @Param('number') number: string) { return this.feedback.form((await this.access.open(req, number)).order); }

  @ApiOperation({ summary: 'Rate a trip, once. Staff see it. With `share`, it can also appear on the website after staff approve it' })
  @withToken @RateLimit(10, 900) @ZAnswer(null) @HttpCode(204) @Post()
  async give(@Request() req: HttpRequest, @Param('number') number: string, @ZBody(give) b: z.infer<typeof give>) { await this.feedback.give((await this.access.open(req, number)).order.id, b); }
}

@ApiTags('CMS')
@Controller('cms/feedback')
export class CmsFeedbackController {
  constructor(@Inject(Db) private readonly db: Db) {}

  @Staff('content.view') @Get()
  async list(@ZQuery(list) q: z.infer<typeof list>) {
    const where = { rating: q.rating };
    const [rows, total] = await Promise.all([
      this.db.feedback.findMany({ where, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], ...paged(q), include: { order: { select: { number: true, testimonial: { select: { publishedAt: true, addedBy: true } }, items: { select: { packageSnapshot: true }, take: 1 } } } } }),
      this.db.feedback.count({ where }),
    ]);
    return { total, items: rows.map((f) => ({ id: f.id, rating: f.rating, text: f.text, createdAt: f.createdAt, order: f.order.number, place: (f.order.items[0]!.packageSnapshot as { destination: { name: string } }).destination.name, testimonial: f.order.testimonial?.addedBy === BY_CUSTOMER ? (f.order.testimonial.publishedAt ? 'published' : 'waiting') : null })) };
  }
  @Staff('content.view') @Get('summary')
  async summary() { const s = await this.db.feedback.aggregate({ _count: true, _avg: { rating: true } }); return { count: s._count, average: s._avg.rating }; }
}
