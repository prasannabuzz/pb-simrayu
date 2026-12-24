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
import { LOGO } from '../notify/mailer.ts';
import { escapeHtml as safe, LOGO_CID } from '../notify/templates.ts';
import { MockGateway } from '../payments/mock.gateway.ts';
import { SCENARIOS } from '../suppliers/mock.adapter.ts';

export const MOCK_GATEWAY = Symbol('mock gateway');
const OUTCOMES = ['complete', 'pending', 'failed', 'cancelled', 'expired', 'wrong_amount', 'down'] as const;
const outcome = z.object({ outcome: z.enum(OUTCOMES) });
const scenario = z.object({ packageSlug: text(120), scenarios: z.array(z.enum(SCENARIOS)).max(20) });
const used = z.object({ iccid: text(60), usedMb: z.number().int().min(0) });
const choice = outcome.extend({ supplier: z.enum(SCENARIOS).optional() });
const CHOICES = [['Payment succeeds', 'outcome=complete'], ['Confirmation is delayed', 'outcome=pending'], ['Payment fails', 'outcome=failed'], ['Cancel and go back', 'outcome=cancelled'], ['Paid, supplier is slow', 'outcome=complete&supplier=accepted'], ['Paid, plan is sold out', 'outcome=complete&supplier=out_of_stock'], ['The wrong amount arrives', 'outcome=wrong_amount']];
const html = (title: string, body: string) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="icon" href="data:,"><title>${title}</title><style>body{font:17px/1.5 system-ui;max-width:40rem;margin:3rem auto;padding:0 1rem;color:#003522}a{color:#005f35}li{margin:.7rem 0}article{border-top:1px solid #cbecdc;padding:1rem 0}h2{font-size:1.1rem;margin:0}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit}</style></head><body>${body}</body></html>`;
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
    const links = CHOICES.map(([label, query]) => `<li><a href="${reference}/choose?${query}">${label}</a></li>`).join('');
    return html('Test payment', `<p><strong>Test payment. No money moves.</strong></p><h1>${p.currency} ${(p.amountMinor / 100).toLocaleString('en-IN')}</h1><p>Reference ${p.merchantReference}. A real wallet or bank page opens here later. Choose what should happen:</p><ul>${links}</ul>`);
  }
  // Links, not a form: this page is on another address than the website, so a form would be refused like any other site's.
  @ApiOperation({ summary: 'The links on the pretend payment page' })
  @Get('pay/:reference/choose')
  async choose(@Param('reference') reference: string, @ZQuery(choice) q: z.infer<typeof choice>, @Res() res: Response) {
    const back = await this.answer(reference, q.outcome);
    if (q.supplier) {
      const { order } = await this.db.payment.findUniqueOrThrow({ where: { merchantReference: reference }, include: { order: { include: { items: true } } } });
      const { externalId } = await this.db.supplierPackage.findUniqueOrThrow({ where: { id: order.items[0]!.supplierPackageId } });
      await this.save(`supplier:scenario:${externalId}`, [q.supplier]);
    }
    res.redirect(303, back);
  }
  @ApiOperation({ summary: 'Decide what the pretend gateway says about a payment' })
  @HttpCode(200) @Post('pay/:reference')
  async decide(@Param('reference') reference: string, @ZBody(outcome) b: z.infer<typeof outcome>) { return { returnUrl: await this.answer(reference, b.outcome) }; }
  private async answer(reference: string, said: (typeof OUTCOMES)[number]) {
    const p = await this.db.payment.findUnique({ where: { merchantReference: reference }, include: { order: true } });
    if (!p || p.gateway !== this.gateway.code) throw notFound('Payment');
    const complete = (amountMinor: number): GatewayStatus => ({ state: 'complete', transactionId: `MOCKTX-${reference}`, amountMinor, currency: p.currency, feeMinor: Math.round(p.amountMinor * 0.02) });
    await this.gateway.write(reference, { status: said === 'complete' ? complete(p.amountMinor) : said === 'wrong_amount' ? complete(Math.round(p.amountMinor / 100)) : { state: said } });
    return `${this.config.origins.web}/pay/${p.order.number}?method=mock&reference=${reference}`;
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
  @ApiOperation({ summary: 'The same emails as a page, with links that open' })
  @Header('content-type', 'text/html; charset=utf-8') @Header('cache-control', 'no-store') @Get('inbox')
  async inbox(@ZQuery(to) q: z.infer<typeof to>) {
    const list = (await this.mail(q)) as unknown as { id: string; at: Date; to: string; subject: string; body: string }[];
    const body = (s: string) => safe(s).replace(/https?:\/\/[^\s<]+/g, (u) => `<a href="${u}">${u}</a>`);
    return html('Test inbox', `<h1>Test inbox</h1><p>Emails are not sent anywhere. The newest 50 are listed here. Reload to see new ones.</p>${list.map((m) => `<article><h2>${safe(m.subject)}</h2><p>To ${safe(m.to)}, ${m.at.toLocaleTimeString('en-GB')}. <a href="inbox/${m.id}">See the designed email</a></p><pre>${body(m.body)}</pre></article>`).join('') || '<p>Nothing yet.</p>'}`);
  }
  @ApiOperation({ summary: 'One email as the customer would see it' })
  @Header('content-type', 'text/html; charset=utf-8') @Header('cache-control', 'no-store') @Get('inbox/:id')
  async email(@Param('id') id: string) {
    const row = await this.db.mockState.findUnique({ where: { key: `mail:${id}` } });
    if (!row) throw notFound('Email');
    return (row.value as { html: string }).html.replace(`cid:${LOGO_CID}`, `data:image/png;base64,${LOGO.toString('base64')}`);
  }
  private save(key: string, value: object) { return this.db.mockState.upsert({ where: { key }, create: { key, value }, update: { value } }); }
}
