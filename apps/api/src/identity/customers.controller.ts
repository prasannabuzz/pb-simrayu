import { randomUUID } from 'node:crypto';
import { Controller, Delete, Get, Header, HttpCode, Inject, Patch, Post, Req as Request, Res } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { z } from 'zod';
import { email, password, text, ZBody } from '../common/zod.ts';
import { AppError, conflict, isUniqueViolation } from '../common/errors.ts';
import { RateLimit, RateLimiter } from '../common/rate-limit.ts';
import { CONFIG, type Config } from '../config.ts';
import { Db } from '../db/db.service.ts';
import { agree, readStopToken } from '../marketing/consent.ts';
import { Notify } from '../notify/notify.service.ts';
import { CurrentCustomer, CustomerOnly, Public, type Req, Sessions, type SignedInCustomer } from './auth.ts';
import { hashPassword, passwordMatches } from './passwords.ts';
import { Tokens } from './tokens.service.ts';

const code = z.string().trim().regex(/^\d{6}$/, 'Enter the 6 digits from the email');
const register = z.object({ name: text(100), email, password, phone: z.string().trim().max(30).optional(), marketing: z.boolean().default(false).describe('Agreed to offers by email. Never tick this for them') });
const signIn = z.object({ email, password: z.string().min(1, 'Enter your password').max(200) });
const verify = z.object({ signUpId: z.uuid(), email, code });
const forgot = z.object({ email });
const reset = z.object({ token: z.string().min(1).max(200), password });
const change = z.object({ current: z.string().max(200), password });
const profile = z.object({ name: text(100).optional(), phone: z.string().trim().max(30).nullable().optional(), marketing: z.boolean().optional() });
const stop = z.object({ token: z.string().max(200) });

interface Pending { name: string; phone?: string; passwordHash: string; marketing?: boolean }
const me = (c: { name: string; email: string; phone: string | null; marketing: boolean }) => ({ name: c.name, email: c.email, phone: c.phone, marketing: c.marketing });

@ApiTags('Customer account')
@Controller('auth')
export class CustomersController {
  constructor(
    @Inject(Db) private readonly db: Db, @Inject(Sessions) private readonly sessions: Sessions, @Inject(Tokens) private readonly tokens: Tokens,
    @Inject(Notify) private readonly notify: Notify, @Inject(RateLimiter) private readonly limiter: RateLimiter, @Inject(CONFIG) private readonly config: Config,
  ) {}

  @ApiOperation({ summary: 'Create an account. The answer is the same whether or not the address is already registered' })
  @Public() @RateLimit(10, 3600) @HttpCode(202) @Post('register')
  async register(@ZBody(register) b: z.infer<typeof register>) {
    await this.limiter.check('mail', b.email, 5, 3600);
    // The account is made only when the code is entered, with the details from this same sign-up.
    // Otherwise someone could sign up with your address and have you confirm their password.
    const signUpId = randomUUID(), pending: Pending = { name: b.name, phone: b.phone, passwordHash: await hashPassword(b.password), marketing: b.marketing };
    const existing = await this.db.customer.findUnique({ where: { email: b.email } });
    await this.db.$transaction(async (tx) => {
      if (existing) await this.notify.queue(tx, 'account_exists', b.email, { name: existing.name });
      else await this.notify.queue(tx, 'sign_up', b.email, { name: b.name, code: await this.tokens.newCode(tx, 'sign_up', `${signUpId}:${b.email}`, 15, pending) });
    });
    return { next: 'check_email', signUpId };
  }

  @ApiOperation({ summary: 'Enter the emailed code to finish creating the account, and sign in' })
  @Public() @RateLimit(20, 900) @HttpCode(200) @Post('verify-email')
  async verifyEmail(@ZBody(verify) b: z.infer<typeof verify>, @Res({ passthrough: true }) res: Response) {
    const pending = await this.tokens.useCode<Pending>('sign_up', `${b.signUpId}:${b.email}`, b.code);
    try {
      const c = await this.db.$transaction(async (tx) => {
        const c = await tx.customer.create({ data: { email: b.email, ...pending } });
        if (c.marketing) await tx.marketingConsent.create({ data: { customerId: c.id, agreed: true, source: 'sign_up' } });
        // Guest orders join the account now that the address is proved.
        await tx.customerOrder.updateMany({ where: { email: c.email, customerId: null }, data: { customerId: c.id } });
        return c;
      });
      return { customer: me(c), csrfToken: await this.sessions.start(res, 'customer', c.id) };
    } catch (e) { throw isUniqueViolation(e) ? conflict('account_exists', 'You already have an account. Sign in instead.') : e; }
  }

  @Public() @RateLimit(30, 900) @HttpCode(200) @Post('login')
  async login(@ZBody(signIn) b: z.infer<typeof signIn>, @Res({ passthrough: true }) res: Response) {
    await this.limiter.check('login', b.email, 10, 900);
    const c = await this.db.customer.findUnique({ where: { email: b.email } });
    if (!(await passwordMatches(c?.passwordHash, b.password)) || !c) throw new AppError(401, 'bad_login', 'That email and password do not match');
    if (c.status !== 'active') throw new AppError(403, 'restricted', 'This account is restricted. Contact support.');
    return { customer: me(c), csrfToken: await this.sessions.start(res, 'customer', c.id) };
  }

  @CustomerOnly() @HttpCode(204) @Post('logout')
  async logout(@CurrentCustomer() c: SignedInCustomer, @Res({ passthrough: true }) res: Response) {
    await this.db.customerSession.deleteMany({ where: { id: c.sessionId } });
    this.sessions.clear(res, 'customer');
  }
  @ApiOperation({ summary: 'Sign out on every device' })
  @CustomerOnly() @HttpCode(204) @Delete('sessions')
  async logoutAll(@CurrentCustomer() c: SignedInCustomer, @Res({ passthrough: true }) res: Response) {
    await this.db.customerSession.deleteMany({ where: { customerId: c.id } });
    this.sessions.clear(res, 'customer');
  }

  @ApiOperation({ summary: 'Who is signed in, and the CSRF token to send as x-csrf-token with every change' })
  @CustomerOnly() @Get('me')
  async me(@CurrentCustomer() c: SignedInCustomer, @Request() req: Req) {
    return { customer: me(await this.db.customer.findUniqueOrThrow({ where: { id: c.id } })), csrfToken: this.sessions.csrf(this.sessions.token(req, 'customer')!) };
  }
  @ApiOperation({ summary: 'The same as /auth/me, but it answers visitors too, with nulls. For the website’s header' })
  @Public() @Header('cache-control', 'no-store') @Get('session')
  async session(@Request() req: Req, @CurrentCustomer() c?: SignedInCustomer) { return c ? this.me(c, req) : { customer: null, csrfToken: null }; }
  @CustomerOnly() @Patch('me')
  async update(@CurrentCustomer() c: SignedInCustomer, @ZBody(profile) b: z.infer<typeof profile>) {
    const { marketing, ...rest } = b;
    return this.db.$transaction(async (tx) => {
      if (marketing !== undefined) await agree(tx, c.id, marketing, 'account');
      return { customer: me(await tx.customer.update({ where: { id: c.id }, data: rest })) };
    });
  }
  @ApiOperation({ summary: 'Stop offers by email, with the link each exported address comes with. The answer never says whether the link was right' })
  @Public() @RateLimit(20, 900) @HttpCode(204) @Post('stop-emails')
  async stopEmails(@ZBody(stop) b: z.infer<typeof stop>) {
    const id = readStopToken(this.config.encryptionKey, b.token);
    if (id && (await this.db.customer.count({ where: { id } }))) await this.db.$transaction((tx) => agree(tx, id, false, 'email_link'));
  }

  @ApiOperation({ summary: 'Email a link to choose a new password. The answer never says whether the account exists' })
  @Public() @RateLimit(10, 3600) @HttpCode(202) @Post('forgot-password')
  async forgot(@ZBody(forgot) b: z.infer<typeof forgot>) {
    await this.limiter.check('mail', b.email, 5, 3600);
    const c = await this.db.customer.findUnique({ where: { email: b.email } });
    if (c) await this.db.$transaction(async (tx) => this.notify.queue(tx, 'reset_password', c.email, { name: c.name, token: await this.tokens.newLink(tx, 'reset_password', c.id, 60) }));
    return { next: 'check_email' };
  }
  @ApiOperation({ summary: 'Choose a new password with the emailed link. Signs out every device' })
  @Public() @RateLimit(20, 900) @HttpCode(204) @Post('reset-password')
  async reset(@ZBody(reset) b: z.infer<typeof reset>) {
    const passwordHash = await hashPassword(b.password);
    await this.db.$transaction(async (tx) => {
      const id = await this.tokens.useLink(tx, 'reset_password', b.token);
      await tx.customer.update({ where: { id }, data: { passwordHash } });
      await tx.customerSession.deleteMany({ where: { customerId: id } });
    });
  }
  @ApiOperation({ summary: 'Change password. Signs out other devices' })
  @CustomerOnly() @RateLimit(10, 900) @HttpCode(204) @Post('change-password')
  async change(@CurrentCustomer() c: SignedInCustomer, @ZBody(change) b: z.infer<typeof change>) {
    const { passwordHash } = await this.db.customer.findUniqueOrThrow({ where: { id: c.id } });
    if (!(await passwordMatches(passwordHash, b.current))) throw new AppError(400, 'bad_password', 'Your current password is wrong', { current: 'Your current password is wrong' });
    const next = await hashPassword(b.password);
    await this.db.$transaction([this.db.customer.update({ where: { id: c.id }, data: { passwordHash: next } }), this.db.customerSession.deleteMany({ where: { customerId: c.id, id: { not: c.sessionId } } })]);
  }
}
