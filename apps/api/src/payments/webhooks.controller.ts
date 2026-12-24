import { Controller, HttpCode, Inject, Param, Post, Req, type RawBodyRequest } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { AppError, badRequest, notFound } from '../common/errors.ts';
import { RateLimit } from '../common/rate-limit.ts';
import { Db } from '../db/db.service.ts';
import { Public } from '../identity/auth.ts';
import { Jobs } from '../jobs/jobs.service.ts';
import type { GatewayEvent } from './gateway.ts';
import { Payments } from './payments.service.ts';

/** Only Stripe sends news. Khalti and eSewa document none, so the worker asks them. */
@ApiTags('Webhooks')
@Public()
@Controller('webhooks/payments')
export class PaymentWebhooksController {
  constructor(@Inject(Db) private readonly db: Db, @Inject(Jobs) private readonly jobs: Jobs, @Inject(Payments) private readonly payments: Payments) {
    jobs.on('payment.webhook', (p) => this.process(p.eventId));
  }

  @ApiOperation({ summary: 'Checks the signature, stores the event once, and answers straight away' })
  @RateLimit(600, 60) @HttpCode(200) @Post(':code')
  async receive(@Param('code') code: string, @Req() req: RawBodyRequest<Request>) {
    const gateway = this.payments.gateway(code), source = `payment:${code}`;
    if (!gateway.verifyWebhook || !gateway.parseWebhook) throw notFound('Webhook');
    if (!req.rawBody || !gateway.verifyWebhook(req.rawBody, req.headers)) throw new AppError(401, 'bad_signature', 'The signature does not match');
    let event: GatewayEvent;
    try { event = gateway.parseWebhook(req.rawBody); } catch { throw badRequest('bad_body', 'The event could not be read'); }
    if (!event.dedupeKey) throw badRequest('bad_body', 'The event has no ID');
    if (!event.reference && !event.failedRefundId) return { received: true }; // Nothing we act on.
    await this.db.$transaction(async (tx) => {
      const { count } = await tx.webhookEvent.createMany({ data: [{ source, dedupeKey: event.dedupeKey, payload: { ...event } }], skipDuplicates: true });
      if (!count) return; // Seen before.
      const row = await tx.webhookEvent.findUniqueOrThrow({ where: { source_dedupeKey: { source, dedupeKey: event.dedupeKey } } });
      await this.jobs.add(tx, 'payment.webhook', { eventId: row.id });
    });
    return { received: true };
  }

  private async process(id: string) {
    const row = await this.db.webhookEvent.findUniqueOrThrow({ where: { id } }), e = row.payload as unknown as GatewayEvent;
    if (row.processedAt) return;
    if (e.reference) {
      const p = await this.db.payment.findFirst({ where: { merchantReference: e.reference, gateway: row.source.replace('payment:', '') } });
      if (p) await this.payments.settle(p.id); // The event is only a hint. This asks the gateway.
    }
    if (e.failedRefundId) {
      const r = await this.db.refund.findFirst({ where: { id: e.failedRefundId }, include: { order: true } });
      if (r) await this.jobs.alert(this.db, 'refund_failed', 'urgent', `${r.order.number}: the refund did not reach the customer. Check the payment company’s dashboard.`, `refund-failed:${r.id}`, r.orderId);
    }
    await this.db.webhookEvent.update({ where: { id }, data: { processedAt: new Date() } });
  }
}
