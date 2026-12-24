import { Controller, Head, HttpCode, Inject, Param, Post, Req, type RawBodyRequest } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { AppError, badRequest, notFound } from '../common/errors.ts';
import { RateLimit } from '../common/rate-limit.ts';
import { Db } from '../db/db.service.ts';
import { Fulfilment } from '../fulfilment/fulfilment.service.ts';
import { Public } from '../identity/auth.ts';
import { Jobs } from '../jobs/jobs.service.ts';
import type { SupplierEvent } from './adapter.ts';
import { Suppliers } from './registry.ts';

@ApiTags('Webhooks')
@Public()
@Controller('webhooks/suppliers')
export class WebhooksController {
  constructor(@Inject(Db) private readonly db: Db, @Inject(Jobs) private readonly jobs: Jobs, @Inject(Suppliers) private readonly suppliers: Suppliers, @Inject(Fulfilment) private readonly fulfilment: Fulfilment) {
    jobs.on('webhook.process', (p) => this.process(p.eventId));
  }

  /** Airalo checks the address with HEAD before it sends anything. */
  @Head(':code') @HttpCode(200) check(@Param('code') code: string) { this.suppliers.get(code); }

  @ApiOperation({ summary: 'Checks the signature, stores the event once, and answers straight away' })
  @RateLimit(600, 60) @HttpCode(200) @Post(':code')
  async receive(@Param('code') code: string, @Req() req: RawBodyRequest<Request>) {
    const adapter = this.suppliers.get(code);
    if (!adapter.verifyWebhook || !adapter.parseWebhook) throw notFound('Webhook');
    if (!req.rawBody || !adapter.verifyWebhook(req.rawBody, req.headers)) throw new AppError(401, 'bad_signature', 'The signature does not match');
    let event: SupplierEvent;
    try { event = adapter.parseWebhook(req.rawBody); } catch { throw badRequest('bad_body', 'The event could not be read'); }
    if (!event.dedupeKey) throw badRequest('bad_body', 'The event has no ID');
    await this.db.$transaction(async (tx) => {
      const { count } = await tx.webhookEvent.createMany({ data: [{ source: code, dedupeKey: event.dedupeKey, payload: { ...event } }], skipDuplicates: true });
      if (!count) return; // Seen before.
      const row = await tx.webhookEvent.findUniqueOrThrow({ where: { source_dedupeKey: { source: code, dedupeKey: event.dedupeKey } } });
      await this.jobs.add(tx, 'webhook.process', { eventId: row.id });
    });
    return { received: true };
  }

  private async process(id: string) {
    const row = await this.db.webhookEvent.findUniqueOrThrow({ where: { id } }), e = row.payload as unknown as SupplierEvent;
    if (row.processedAt) return;
    if (e.kind === 'order' && e.ourReference) await this.fulfilment.heardAbout(e.ourReference);
    if (e.kind === 'low_data' && e.iccid && e.level) await this.fulfilment.lowData(row.source, e.iccid, e.level);
    if (e.kind === 'low_credit') await this.jobs.alert(this.db, 'low_credit', 'urgent', `Supplier credit is running low (${row.source})`, `credit:${id}`);
    await this.db.webhookEvent.update({ where: { id }, data: { processedAt: new Date() } });
  }
}
