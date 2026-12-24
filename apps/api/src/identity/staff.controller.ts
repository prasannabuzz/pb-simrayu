import { Controller, Get, HttpCode, Inject, Patch, Post, Put, Req as Request, Res } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { Secret, TOTP } from 'otpauth';
import { z } from 'zod';
import { decrypt, encrypt } from '../common/crypto.ts';
import { AppError, badRequest, conflict, isUniqueViolation } from '../common/errors.ts';
import { RateLimit, RateLimiter } from '../common/rate-limit.ts';
import { email, Id, page, paged, password, text, ZBody, ZQuery } from '../common/zod.ts';
import { CONFIG, type Config } from '../config.ts';
import { Db, type Tx } from '../db/db.service.ts';
import type { StaffUser } from '../generated/prisma/client.ts';
import { Audit } from './audit.service.ts';
import { CurrentStaff, type Req, Sessions, Staff, StaffBeforeMfa, StaffSignIn, type StaffMember } from './auth.ts';
import { hashPassword, passwordMatches } from './passwords.ts';
import { PERMISSIONS } from './permissions.ts';

const totpCode = z.string().trim().regex(/^\d{6}$/, 'Enter the 6 digits from your app');
const login = z.object({ email, password: z.string().min(1).max(200), code: totpCode.optional() });
const confirm = z.object({ code: totpCode });
const roleIds = z.array(z.uuid()).min(1, 'Choose at least one role').max(10);
const create = z.object({ email, name: text(100), password, roleIds });
const edit = z.object({ name: text(100).optional(), active: z.boolean().optional(), roleIds: roleIds.optional() });
const newPassword = z.object({ current: z.string().min(1, 'Enter your current password').max(200), password });
const givenPassword = z.object({ password });
const roleBody = z.object({ name: text(60), permissions: z.array(z.enum(PERMISSIONS)) });
const auditQuery = page.extend({ entity: z.string().max(50).optional(), entityId: z.string().max(100).optional(), search: z.string().trim().max(100).optional() });

const view = (s: StaffUser & { roles: { id: string; name: string }[] }) => ({ id: s.id, name: s.name, email: s.email, active: s.active, twoFactor: !!s.totpEnabledAt, roles: s.roles.map(({ id, name }) => ({ id, name })) });

@ApiTags('Staff')
@Controller('staff')
export class StaffController {
  constructor(@Inject(Db) private readonly db: Db, @Inject(Sessions) private readonly sessions: Sessions, @Inject(Audit) private readonly audit: Audit, @Inject(CONFIG) private readonly config: Config, @Inject(RateLimiter) private readonly limiter: RateLimiter) {}

  private totp(secret: string, label: string) { return new TOTP({ issuer: 'SIMrayu', label, secret: Secret.fromBase32(secret) }); }

  /** Accepts each code once, even if two requests arrive together. */
  private async useCode(s: StaffUser, code: string) {
    await this.limiter.check('totp', s.id, 10, 900);
    const totp = this.totp(decrypt(this.config.encryptionKey, s.totpSecret!, s.id), s.email);
    const delta = totp.validate({ token: code, window: 1 });
    const step = Math.floor(Date.now() / 30_000) + (delta ?? 0);
    const ok = delta !== null && (await this.db.staffUser.updateMany({ where: { id: s.id, OR: [{ totpLastStep: null }, { totpLastStep: { lt: step } }] }, data: { totpLastStep: step } })).count === 1;
    if (!ok) throw new AppError(401, 'bad_code', 'That code is wrong or already used. Wait for the next one.');
  }

  @ApiOperation({ summary: 'Sign in. Without two-factor set up, the session can only set it up' })
  @StaffSignIn() @RateLimit(20, 900) @HttpCode(200) @Post('login')
  async login(@ZBody(login) b: z.infer<typeof login>, @Res({ passthrough: true }) res: Response) {
    await this.limiter.check('staff-login', b.email, 10, 900);
    const s = await this.db.staffUser.findUnique({ where: { email: b.email } });
    if (!(await passwordMatches(s?.passwordHash, b.password)) || !s?.active) throw new AppError(401, 'bad_login', 'That email and password do not match');
    if (s.totpEnabledAt) {
      if (!b.code) throw new AppError(401, 'code_required', 'Enter the code from your authenticator app');
      await this.useCode(s, b.code);
    }
    const csrfToken = await this.sessions.start(res, 'staff', s.id, !!s.totpEnabledAt);
    return { name: s.name, twoFactor: !!s.totpEnabledAt, csrfToken };
  }
  @StaffBeforeMfa() @HttpCode(204) @Post('logout')
  async logout(@CurrentStaff() s: StaffMember, @Res({ passthrough: true }) res: Response) {
    await this.db.staffSession.deleteMany({ where: { id: s.sessionId } });
    this.sessions.clear(res, 'staff');
  }
  @StaffBeforeMfa() @Get('me')
  me(@CurrentStaff() s: StaffMember, @Request() req: Req) {
    return { id: s.id, name: s.name, email: s.email, environment: this.config.env, twoFactor: s.mfaEnabled, permissions: s.mfa ? [...s.permissions].sort() : [], csrfToken: this.sessions.csrf(this.sessions.token(req, 'staff')!) };
  }

  @ApiOperation({ summary: 'Start two-factor setup. Show the address as a QR code' })
  @StaffBeforeMfa() @HttpCode(200) @Post('two-factor')
  async enrol(@CurrentStaff() s: StaffMember) {
    if (s.mfaEnabled) throw conflict('already_enabled', 'Two-factor sign-in is already on');
    const secret = new Secret({ size: 20 }).base32;
    await this.db.staffUser.updateMany({ where: { id: s.id, totpEnabledAt: null }, data: { totpSecret: encrypt(this.config.encryptionKey, secret, s.id) } });
    return { secret, uri: this.totp(secret, s.email).toString() };
  }
  @ApiOperation({ summary: 'Finish two-factor setup with a code from the app' })
  @StaffBeforeMfa() @HttpCode(200) @Post('two-factor/confirm')
  async confirm(@CurrentStaff() s: StaffMember, @ZBody(confirm) b: z.infer<typeof confirm>, @Res({ passthrough: true }) res: Response) {
    const user = await this.db.staffUser.findUniqueOrThrow({ where: { id: s.id } });
    if (user.totpEnabledAt || !user.totpSecret) throw conflict('not_started', 'Start two-factor setup first');
    await this.useCode(user, b.code);
    await this.db.$transaction(async (tx) => {
      await tx.staffUser.update({ where: { id: s.id }, data: { totpEnabledAt: new Date() } });
      await tx.staffSession.deleteMany({ where: { staffId: s.id } });
      await this.audit.write(tx, s, 'two_factor.enabled', 'staff', s.id);
    });
    return { csrfToken: await this.sessions.start(res, 'staff', s.id, true) };
  }

  @ApiOperation({ summary: 'Change your own password. Signs you out everywhere else' })
  @StaffBeforeMfa() @RateLimit(10, 900) @HttpCode(204) @Post('password')
  async changePassword(@CurrentStaff() s: StaffMember, @ZBody(newPassword) b: z.infer<typeof newPassword>) {
    const { passwordHash } = await this.db.staffUser.findUniqueOrThrow({ where: { id: s.id } });
    if (!(await passwordMatches(passwordHash, b.current))) throw badRequest('bad_password', 'That is not your current password', { current: 'That is not your current password' });
    const next = await hashPassword(b.password);
    await this.db.$transaction(async (tx) => {
      await tx.staffUser.update({ where: { id: s.id }, data: { passwordHash: next } });
      await tx.staffSession.deleteMany({ where: { staffId: s.id, id: { not: s.sessionId } } });
      await this.audit.write(tx, s, 'password.changed', 'staff', s.id);
    });
  }

  // ── Managing staff ──
  @Staff('users.manage') @Get('users')
  async list() { return (await this.db.staffUser.findMany({ include: { roles: true }, orderBy: { name: 'asc' } })).map(view); }

  @Staff('users.manage') @Post('users')
  async create(@CurrentStaff() by: StaffMember, @ZBody(create) b: z.infer<typeof create>) {
    const passwordHash = await hashPassword(b.password);
    try {
      return await this.db.$transaction(async (tx) => {
        const s = await tx.staffUser.create({ data: { email: b.email, name: b.name, passwordHash, roles: { connect: b.roleIds.map((id) => ({ id })) } }, include: { roles: true } });
        await this.audit.write(tx, by, 'staff.created', 'staff', s.id, null, view(s));
        return view(s);
      });
    } catch (e) { throw isUniqueViolation(e) ? conflict('email_taken', 'Someone already uses that address') : e; }
  }

  @Staff('users.manage') @Patch('users/:id')
  async edit(@CurrentStaff() by: StaffMember, @Id() id: string, @ZBody(edit) b: z.infer<typeof edit>) {
    if (id === by.id && (b.active === false || b.roleIds)) throw badRequest('own_account', 'Ask another administrator to change your own access');
    return this.db.$transaction(async (tx) => {
      const before = await tx.staffUser.findUniqueOrThrow({ where: { id }, include: { roles: true } });
      const after = await tx.staffUser.update({ where: { id }, data: { name: b.name, active: b.active, ...(b.roleIds && { roles: { set: b.roleIds.map((r) => ({ id: r })) } }) }, include: { roles: true } });
      if (b.active === false) await tx.staffSession.deleteMany({ where: { staffId: id } });
      await this.keepAnAdministrator(tx);
      await this.audit.write(tx, by, 'staff.changed', 'staff', id, view(before), view(after));
      return view(after);
    });
  }
  @ApiOperation({ summary: 'Give someone a new password when theirs is forgotten. Signs them out. Two-factor stays on' })
  @Staff('users.manage') @HttpCode(204) @Post('users/:id/reset-password')
  async resetPassword(@CurrentStaff() by: StaffMember, @Id() id: string, @ZBody(givenPassword) b: z.infer<typeof givenPassword>) {
    if (id === by.id) throw badRequest('own_account', 'Change your own password from your account menu');
    const passwordHash = await hashPassword(b.password);
    await this.db.$transaction(async (tx) => {
      await tx.staffUser.update({ where: { id }, data: { passwordHash } });
      await tx.staffSession.deleteMany({ where: { staffId: id } });
      await this.audit.write(tx, by, 'password.reset', 'staff', id);
    });
  }
  @ApiOperation({ summary: 'Clear a lost phone. The person sets up two-factor again at their next sign-in' })
  @Staff('users.manage') @HttpCode(204) @Post('users/:id/reset-two-factor')
  async resetTwoFactor(@CurrentStaff() by: StaffMember, @Id() id: string) {
    if (id === by.id) throw badRequest('own_account', 'Ask another administrator to do this for you');
    await this.db.$transaction(async (tx) => {
      await tx.staffUser.update({ where: { id }, data: { totpSecret: null, totpEnabledAt: null, totpLastStep: null } });
      await tx.staffSession.deleteMany({ where: { staffId: id } });
      await this.audit.write(tx, by, 'two_factor.reset', 'staff', id);
    });
  }

  @Staff('users.manage') @Get('roles')
  async roles() { return { permissions: PERMISSIONS, roles: await this.db.role.findMany({ orderBy: { name: 'asc' } }) }; }
  @Staff('users.manage') @Post('roles')
  createRole(@CurrentStaff() by: StaffMember, @ZBody(roleBody) b: z.infer<typeof roleBody>) {
    return this.db.$transaction(async (tx) => { const r = await tx.role.create({ data: b }); await this.audit.write(tx, by, 'role.created', 'role', r.id, null, b); return r; });
  }
  @Staff('users.manage') @Put('roles/:id')
  editRole(@CurrentStaff() by: StaffMember, @Id() id: string, @ZBody(roleBody) b: z.infer<typeof roleBody>) {
    return this.db.$transaction(async (tx) => {
      const before = await tx.role.findUniqueOrThrow({ where: { id } });
      const after = await tx.role.update({ where: { id }, data: b });
      await this.keepAnAdministrator(tx);
      await this.audit.write(tx, by, 'role.changed', 'role', id, before, after);
      return after;
    });
  }
  private async keepAnAdministrator(tx: Tx) {
    if (!(await tx.staffUser.count({ where: { active: true, roles: { some: { permissions: { has: 'users.manage' } } } } }))) throw conflict('last_administrator', 'Someone must still be able to manage staff');
  }

  @Staff('audit.view') @Get('audit')
  async auditLog(@ZQuery(auditQuery) q: z.infer<typeof auditQuery>) {
    const where = { entity: q.entity, entityId: q.entityId, ...(q.search && { OR: [{ actor: { contains: q.search, mode: 'insensitive' as const } }, { action: { contains: q.search.replaceAll(' ', '_'), mode: 'insensitive' as const } }] }) };
    const [items, total] = await Promise.all([this.db.auditLog.findMany({ where, orderBy: { at: 'desc' }, ...paged(q) }), this.db.auditLog.count({ where })]);
    return { items, total };
  }
}
