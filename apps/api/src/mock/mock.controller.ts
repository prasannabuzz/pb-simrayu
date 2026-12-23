import { Controller, Get, Header, HttpCode, Inject, Param, Post, Res } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { z } from 'zod';
import { notFound } from '../common/errors.ts';
import { text, ZBody, ZQuery } from '../common/zod.ts';
import { CONFIG, type Config } from '../config.ts';
import { Db } from '../db/db.service.ts';
import { Public } from '../identity/auth.ts';
import type { GatewayStatus } from '../payments/gateway.ts';
import { MockGateway } from '../payments/mock.gateway.ts';
import { SCENARIOS } from '../suppliers/mock.adapter.ts';

export const MOCK_GATEWAY = Symbol('mock gateway');
const OUTCOMES = ['complete', 'pending', 'failed', 'cancelled', 'expired', 'wrong_amount', 'down'] as const;
const outcome = z.object({ outcome: z.enum(OUTCOMES) });
const scenario = z.object({ packageSlug: text(120), scenarios: z.array(z.enum(SCENARIOS)).max(20) });
const used = z.object({ iccid: text(60), usedMb: z.number().int().min(0) });
const to = z.object({ to: z.string().max(254).optional() });

/** Controls for the pretend gateway, supplier and mailbox. The app only loads this controller in local development. */
@ApiTags('Mock controls (local only)')
@Public()
@Controller('mock')
export class MockController {
  constructor(@Inject(Db) private readonly db: Db, @Inject(MOCK_GATEWAY) private readonly gateway: MockGateway, @Inject(CONFIG) private readonly config: Config) {}

  @ApiOperation({ summary: 'The pretend payment page' })
  @Header('content-type', 'text/html; charset=utf-8') @Get('pay/:reference')
  async page(@Param('reference') reference: string) {
    const p = await this.db.payment.findUnique({ where: { merchantReference: reference } });
    if (!p) throw notFound('Payment');
    const buttons = OUTCOMES.map((o) => `<button name="outcome" value="${o}">${o.replace('_', ' ')}</button>`).join(' ');
    return `<!doctype html><html lang="en"><meta charset="utf-8"><title>MOCK payment</title><body style="font:16px system-ui;max-width:32rem;margin:3rem auto;padding:0 1rem"><p><strong>MOCK. No money moves.</strong></p><h1>${p.currency} ${(p.amountMinor / 100).toFixed(2)}</h1><p>Reference ${p.merchantReference}. Choose what the gateway should say:</p><form method="post">${buttons}</form></body></html>`;
  }
  @ApiOperation({ summary: 'Decide what the pretend gateway says about a payment' })
  @HttpCode(200) @Post('pay/:reference')
  async decide(@Param('reference') reference: string, @ZBody(outcome) b: z.infer<typeof outcome>, @Res() res: Response) {
    const p = await this.db.payment.findUnique({ where: { merchantReference: reference }, include: { order: true } });
    if (!p || p.gateway !== this.gateway.code) throw notFound('Payment');
    const complete = (amountMinor: number): GatewayStatus => ({ state: 'complete', transactionId: `MOCKTX-${reference}`, amountMinor, currency: p.currency, feeMinor: Math.round(p.amountMinor * 0.02) });
    await this.gateway.write(reference, { status: b.outcome === 'complete' ? complete(p.amountMinor) : b.outcome === 'wrong_amount' ? complete(Math.round(p.amountMinor / 100)) : { state: b.outcome } });
    const back = `${this.config.origins.web}/pay/${p.order.number}?method=mock&reference=${reference}`;
    if (res.req.is('application/x-www-form-urlencoded')) res.redirect(303, back); else res.json({ returnUrl: back });
  }

  @ApiOperation({ summary: 'Decide what the pretend supplier does with the next orders for a plan' })
  @HttpCode(204) @Post('supplier/scenarios')
  async scenarios(@ZBody(scenario) b: z.infer<typeof scenario>) {
    const p = await this.db.package.findUnique({ where: { slug: b.packageSlug }, include: { sources: { include: { supplierPackage: true } } } });
    if (!p) throw notFound('Plan');
    await this.save(`supplier:scenario:${p.sources[0]!.supplierPackage.externalId}`, b.scenarios);
  }
  @ApiOperation({ summary: 'Pretend an eSIM used some data' })
  @HttpCode(204) @Post('supplier/usage') async used(@ZBody(used) b: z.infer<typeof used>) { await this.save(`supplier:used:${b.iccid}`, { mb: b.usedMb }); }

  @ApiOperation({ summary: 'Emails that would have been sent, newest first' })
  @Get('mail')
  async mail(@ZQuery(to) q: z.infer<typeof to>) {
    const rows = await this.db.mockState.findMany({ where: { key: { startsWith: 'mail:' }, ...(q.to && { value: { path: ['to'], equals: q.to } }) }, orderBy: { at: 'desc' }, take: 50 });
    return rows.map((r) => ({ at: r.at, ...(r.value as object) }));
  }
  private save(key: string, value: object) { return this.db.mockState.upsert({ where: { key }, create: { key, value }, update: { value } }); }
}
