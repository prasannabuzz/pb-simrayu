import { Controller, Get, Header, Headers, HttpCode, Inject, Param, Post, Req as Request } from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request as HttpRequest } from 'express';
import { z } from 'zod';
import { Catalogue, packageView } from '../catalogue/catalogue.service.ts';
import { badRequest } from '../common/errors.ts';
import { RateLimit, RateLimiter } from '../common/rate-limit.ts';
import { email, Id, text, ZBody, ZQuery } from '../common/zod.ts';
import { Db } from '../db/db.service.ts';
import { CurrentCustomer, CustomerOnly, Public, type SignedInCustomer } from '../identity/auth.ts';
import { Tokens } from '../identity/tokens.service.ts';
import { Notify } from '../notify/notify.service.ts';
import { Payments } from '../payments/payments.service.ts';
import { Refunds } from '../payments/refunds.service.ts';
import { OrderAccessService } from './access.service.ts';
import { Orders } from './orders.service.ts';
import { Quotes } from './quotes.service.ts';

const currency = z.enum(['NPR', 'USD']);
const quote = z.object({ packageSlug: text(120), quantity: z.number().int().min(1).max(10).default(1), currency: currency.default('NPR').describe('What the customer will be charged in'), displayCurrency: currency.default('NPR').describe('What the website shows'), coupon: z.string().trim().max(40).optional() });
const topUp = quote.omit({ quantity: true });
const place = z.object({
  quoteId: z.uuid(), name: text(100, 'Enter your name').pipe(z.string().min(2, 'Enter your name')), email,
  phone: z.string().trim().max(30).refine((v) => v.replace(/\D/g, '').length >= 7, 'Enter a phone number we can reach you on'),
  phoneSupportsEsim: z.literal(true, 'Confirm that the phone supports eSIM'), acceptsTerms: z.literal(true, 'Agree to the terms to continue'),
});
const pay = z.object({ method: text(40) });
const transfer = z.object({ transactionNumber: text(60, 'Enter the transaction number from your bank') });
const returned = z.object({ method: text(40), query: z.record(z.string().max(100), z.string().max(4000)) });
const lookup = z.object({ number: text(20), email });
const code = z.object({ code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6 digits from the email') });
const reason = z.object({ reason: text(500, 'Tell us why') });
const methods = z.object({ currency: currency.default('NPR') });

const withToken = ApiHeader({ name: 'x-order-token', required: false, description: 'Needed unless the order belongs to the signed-in customer' });

@ApiTags('Orders')
@Public()
@Controller()
export class OrdersController {
  constructor(
    @Inject(Db) private readonly db: Db, @Inject(Quotes) private readonly quotes: Quotes, @Inject(Orders) private readonly orders: Orders, @Inject(OrderAccessService) private readonly access: OrderAccessService, @Inject(Payments) private readonly payments: Payments,
    @Inject(Refunds) private readonly refunds: Refunds, @Inject(Catalogue) private readonly catalogue: Catalogue, @Inject(Tokens) private readonly tokens: Tokens, @Inject(Notify) private readonly notify: Notify, @Inject(RateLimiter) private readonly limiter: RateLimiter,
  ) {}

  @ApiOperation({ summary: 'Hold a price for 15 minutes' })
  @RateLimit(60, 600) @Post('quotes') quote(@ZBody(quote) b: z.infer<typeof quote>, @CurrentCustomer() c?: SignedInCustomer) { return this.quotes.create(b, undefined, c?.id); }

  @ApiOperation({ summary: 'Place an order. Returns a token that lets this browser follow it and see the QR code for a day' })
  @ApiHeader({ name: 'idempotency-key', required: true, description: 'A new UUID for each checkout. Sending it again returns the same order' })
  @RateLimit(30, 600) @Post('orders')
  place(@ZBody(place) b: z.infer<typeof place>, @Headers('idempotency-key') key: string | undefined, @CurrentCustomer() c?: SignedInCustomer) {
    if (!z.uuid().safeParse(key).success) throw badRequest('no_idempotency_key', 'Send an idempotency-key header with a UUID');
    return this.orders.place(b, key!, c);
  }
  @CustomerOnly() @Get('orders') mine(@CurrentCustomer() c: SignedInCustomer) { return this.orders.listFor(c.id); }

  @ApiOperation({ summary: 'Email a link to an order. The answer never says whether the order exists' })
  @RateLimit(10, 900) @HttpCode(202) @Post('orders/lookup')
  async lookup(@ZBody(lookup) b: z.infer<typeof lookup>) {
    const o = await this.db.customerOrder.findFirst({ where: { number: b.number.toUpperCase(), email: b.email } });
    if (o) { await this.limiter.check('mail', b.email, 5, 3600); await this.db.$transaction(async (tx) => this.notify.queue(tx, 'order_link', o.email, { number: o.number, token: await this.access.grant(tx, o.id, 'link') }, o.id)); }
    return { next: 'check_email' };
  }

  @withToken @Header('cache-control', 'no-store') @Get('orders/:number')
  async view(@Request() req: HttpRequest, @Param('number') number: string) { const { order, level } = await this.access.open(req, number); return this.orders.view(order, level); }

  @ApiOperation({ summary: 'Email a 6-digit code, for someone who opened the order from its emailed link' })
  @withToken @RateLimit(10, 900) @HttpCode(202) @Post('orders/:number/code')
  async sendCode(@Request() req: HttpRequest, @Param('number') number: string) {
    const { order } = await this.access.open(req, number);
    await this.limiter.check('order-code', order.id, 5, 3600);
    await this.db.$transaction(async (tx) => this.notify.queue(tx, 'order_code', order.email, { number: order.number, code: await this.tokens.newCode(tx, 'order_code', order.id, 10) }, order.id));
    return { next: 'check_email' };
  }
  @ApiOperation({ summary: 'Swap the code for a token that can see the QR code for 30 minutes' })
  @withToken @RateLimit(20, 900) @HttpCode(200) @Post('orders/:number/code/verify')
  async useCode(@Request() req: HttpRequest, @Param('number') number: string, @ZBody(code) b: z.infer<typeof code>) {
    const { order } = await this.access.open(req, number);
    await this.tokens.useCode('order_code', order.id, b.code);
    return { accessToken: await this.access.grant(this.db, order.id, 'code') };
  }

  // ── Paying ──
  @ApiTags('Payments') @Get('payment-methods') methods(@ZQuery(methods) q: z.infer<typeof methods>) { return this.payments.methods(q.currency); }
  @ApiTags('Payments') @withToken @RateLimit(20, 900) @Post('orders/:number/payments')
  async pay(@Request() req: HttpRequest, @Param('number') number: string, @ZBody(pay) b: z.infer<typeof pay>) { return this.payments.start((await this.access.open(req, number)).order.id, b.method); }
  @ApiOperation({ summary: 'Send the bank’s transaction number. A person then checks the bank statement' })
  @ApiTags('Payments') @withToken @RateLimit(10, 900) @HttpCode(202) @Post('orders/:number/bank-transfer')
  async transfer(@Request() req: HttpRequest, @Param('number') number: string, @ZBody(transfer) b: z.infer<typeof transfer>) { await this.payments.submitTransfer((await this.access.open(req, number)).order.id, b.transactionNumber); return { next: 'wait_for_check' }; }
  @ApiOperation({ summary: 'The customer came back from the payment page. This makes the server ask the gateway. It proves nothing by itself' })
  @ApiTags('Payments') @RateLimit(60, 900) @HttpCode(200) @Post('payments/returned') returned(@ZBody(returned) b: z.infer<typeof returned>) { return this.payments.returned(b.method, b.query); }

  @ApiOperation({ summary: 'Ask for a refund. Staff decide' })
  @withToken @RateLimit(5, 3600) @HttpCode(202) @Post('orders/:number/refund-request')
  async refund(@Request() req: HttpRequest, @Param('number') number: string, @ZBody(reason) b: z.infer<typeof reason>) { await this.refunds.request((await this.access.open(req, number, 'full')).order.id, { reason: b.reason }); return { next: 'wait_for_decision' }; }

  // ── The eSIM ──
  @ApiTags('eSIMs') @withToken @Header('cache-control', 'no-store') @Get('orders/:number/esims')
  async esims(@Request() req: HttpRequest, @Param('number') number: string) { return this.orders.esims((await this.access.open(req, number, 'full')).order); }
  @ApiTags('eSIMs') @withToken @Header('cache-control', 'no-store') @Get('orders/:number/esims/:id/usage')
  async usage(@Request() req: HttpRequest, @Param('number') number: string, @Id() id: string) { return this.orders.usage((await this.access.open(req, number, 'full')).order, id); }
  @ApiOperation({ summary: 'Plans that can be added to this eSIM' })
  @ApiTags('eSIMs') @withToken @Get('orders/:number/esims/:id/top-ups')
  async topUps(@Request() req: HttpRequest, @Param('number') number: string, @Id() id: string) { const e = await this.orders.esim((await this.access.open(req, number, 'full')).order, id); return (await this.catalogue.topUpsFor(e.id)).map(packageView); }
  @ApiOperation({ summary: 'Hold a price for a top-up. Then place an order with the quote as usual' })
  @ApiTags('eSIMs') @withToken @RateLimit(60, 600) @Post('orders/:number/esims/:id/top-up-quotes')
  async topUpQuote(@Request() req: HttpRequest, @Param('number') number: string, @Id() id: string, @ZBody(topUp) b: z.infer<typeof topUp>) {
    const { order } = await this.access.open(req, number, 'full');
    await this.orders.checkTopUp(order);
    return this.quotes.create({ ...b, quantity: 1 }, (await this.orders.esim(order, id)).id);
  }
}
