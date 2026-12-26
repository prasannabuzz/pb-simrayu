import { type CanActivate, createParamDecorator, type ExecutionContext, Inject, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import { hmac, randomToken, safeEqual, sha256 } from '../common/crypto.ts';
import { AppError } from '../common/errors.ts';
import { CONFIG, type Config } from '../config.ts';
import { Db } from '../db/db.service.ts';
import type { Permission } from './permissions.ts';

export interface StaffMember { id: string; name: string; email: string; mfa: boolean; mfaEnabled: boolean; permissions: Set<string>; sessionId: string }
export interface SignedInCustomer { id: string; name: string; email: string; sessionId: string }
export type Req = Request & { staff?: StaffMember; customer?: SignedInCustomer };

type Access = { kind: 'public' } | { kind: 'staff-sign-in' } | { kind: 'customer' } | { kind: 'staff'; permission?: Permission; beforeMfa?: boolean };
const ACCESS = 'access';
/** Open to everyone. A signed-in customer is still recognised. */
export const Public = () => SetMetadata(ACCESS, { kind: 'public' } satisfies Access);
/** The staff sign-in page: open to visitors, but only from the staff websites. */
export const StaffSignIn = () => SetMetadata(ACCESS, { kind: 'staff-sign-in' } satisfies Access);
export const CustomerOnly = () => SetMetadata(ACCESS, { kind: 'customer' } satisfies Access);
export const Staff = (permission?: Permission) => SetMetadata(ACCESS, { kind: 'staff', permission } satisfies Access);
/** Staff who gave their password but have not set up two-factor sign-in yet. */
export const StaffBeforeMfa = () => SetMetadata(ACCESS, { kind: 'staff', beforeMfa: true } satisfies Access);

export const CurrentStaff = createParamDecorator((_: unknown, c: ExecutionContext) => c.switchToHttp().getRequest<Req>().staff);
export const CurrentCustomer = createParamDecorator((_: unknown, c: ExecutionContext) => c.switchToHttp().getRequest<Req>().customer);

/** The app says who it is. Browsers always send an Origin on a change, so a page can never ask for a token this way. */
export const fromApp = (req: Request) => req.headers['x-client'] === 'app' && !req.headers.origin;
/** The app's token, when it sent one. */
export const bearer = (req: Request) => /^Bearer (\S+)$/i.exec(req.headers.authorization ?? '')?.[1];

const HOURS = 3_600_000, GRACE = 5 * 60_000;
const TTL = { customer: 30 * 24 * HOURS, staff: 10 * HOURS };
type Who = keyof typeof TTL;

@Injectable()
export class Sessions {
  constructor(@Inject(CONFIG) private readonly config: Config, @Inject(Db) private readonly db: Db) {}

  // The __Host- prefix makes browsers refuse the cookie unless it is secure and tied to this exact host.
  private name(who: Who) { return `${this.config.local ? '' : '__Host-'}simrayu_${who}`; }
  csrf(token: string) { return hmac(this.config.sessionSecret, `csrf:${token}`); }

  /** Starts a session and returns the CSRF token the browser must send with every change. */
  async start(res: Response, who: Who, userId: string, mfa = false): Promise<string> {
    const token = randomToken(), tokenHash = sha256(token), expiresAt = new Date(Date.now() + TTL[who]);
    if (who === 'staff') await this.db.staffSession.create({ data: { tokenHash, staffId: userId, mfa, expiresAt } });
    else await this.db.customerSession.create({ data: { tokenHash, customerId: userId, expiresAt } });
    res.cookie(this.name(who), token, { httpOnly: true, sameSite: 'lax', secure: !this.config.local, path: '/', maxAge: TTL[who] });
    return this.csrf(token);
  }
  /** For the app: the same kind of session, but the token goes in the answer, and no cookie is set. */
  async startForApp(customerId: string, replaces?: string): Promise<{ token: string; expiresAt: Date }> {
    const token = randomToken(), expiresAt = new Date(Date.now() + TTL.customer);
    await this.db.customerSession.create({ data: { tokenHash: sha256(token), customerId, expiresAt, replaces } });
    return { token, expiresAt };
  }
  /** Swaps the app's token. The old one keeps working until the new one is used, so an answer that got lost signs nobody out. */
  refresh(c: SignedInCustomer) { return this.startForApp(c.id, c.sessionId); }
  /** The new token arrived. Requests already on their way with the old one get five more minutes. */
  private async arrived(id: string, replaces: string) {
    const soon = new Date(Date.now() + GRACE);
    await this.db.$transaction([
      this.db.customerSession.updateMany({ where: { id: replaces, expiresAt: { gt: soon } }, data: { expiresAt: soon } }),
      this.db.customerSession.updateMany({ where: { id }, data: { replaces: null } }),
    ]);
  }
  clear(res: Response, who: Who) { res.clearCookie(this.name(who), { httpOnly: true, sameSite: 'lax', secure: !this.config.local, path: '/' }); }
  token(req: Request, who: Who): string | undefined { const t = req.cookies?.[this.name(who)]; return typeof t === 'string' ? t : undefined; }

  async staff(token: string): Promise<StaffMember | undefined> {
    const s = await this.db.staffSession.findUnique({ where: { tokenHash: sha256(token) }, include: { staff: { include: { roles: true } } } });
    if (!s || s.expiresAt < new Date() || !s.staff.active) return;
    return { id: s.staff.id, name: s.staff.name, email: s.staff.email, mfa: s.mfa, mfaEnabled: !!s.staff.totpEnabledAt, permissions: new Set(s.staff.roles.flatMap((r) => r.permissions)), sessionId: s.id };
  }
  async customer(token: string): Promise<SignedInCustomer | undefined> {
    const s = await this.db.customerSession.findUnique({ where: { tokenHash: sha256(token) }, include: { customer: true } });
    if (!s || s.expiresAt < new Date() || s.customer.status !== 'active') return;
    if (s.replaces) await this.arrived(s.id, s.replaces);
    return { id: s.customer.id, name: s.customer.name, email: s.customer.email, sessionId: s.id };
  }
}

/** Checks every request. A route without an access rule is refused, so forgetting one fails closed. */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector, @Inject(Sessions) private readonly sessions: Sessions, @Inject(CONFIG) private readonly config: Config) {}

  async canActivate(c: ExecutionContext): Promise<boolean> {
    const req = c.switchToHttp().getRequest<Req>();
    const access = this.reflector.getAllAndOverride<Access | undefined>(ACCESS, [c.getHandler(), c.getClass()]);
    if (!access) throw new AppError(403, 'forbidden', 'This address has no access rule');

    const who: Who = access.kind === 'staff' || access.kind === 'staff-sign-in' ? 'staff' : 'customer';
    // The app sends its token itself. Staff sign in only with cookies.
    const own = who === 'customer' ? bearer(req) : undefined, token = own || access.kind === 'staff-sign-in' ? undefined : this.sessions.token(req, who);
    if (own) {
      req.customer = await this.sessions.customer(own);
      // Said at once, even on open routes. Otherwise an order could quietly become a guest's.
      if (!req.customer) throw new AppError(401, 'signed_out', 'Sign in to continue');
    }
    if (token) {
      if (who === 'staff') req.staff = await this.sessions.staff(token);
      else req.customer = await this.sessions.customer(token);
    }
    this.checkForgery(req, who, token);

    if (access.kind === 'customer' && !req.customer) throw new AppError(401, 'signed_out', 'Sign in to continue');
    if (access.kind === 'staff') {
      if (!req.staff) throw new AppError(401, 'signed_out', 'Sign in to continue');
      if (!access.beforeMfa && !req.staff.mfa) throw new AppError(403, 'mfa_required', 'Set up two-factor sign-in first');
      if (access.permission && !req.staff.permissions.has(access.permission)) throw new AppError(403, 'forbidden', 'Your role does not allow this');
    }
    return true;
  }

  /** Stops another website from using a visitor's session. The app's token needs no second one, because nothing sends it by itself. */
  private checkForgery(req: Req, who: Who, token?: string) {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return;
    const { web, ops, cms } = this.config.origins, origin = req.headers.origin;
    if (origin && !(who === 'staff' ? [ops, cms] : [web]).includes(origin)) throw new AppError(403, 'bad_origin', 'This request came from the wrong website');
    if (token && (req.staff || req.customer) && !safeEqual(String(req.headers['x-csrf-token'] ?? ''), this.sessions.csrf(token))) throw new AppError(403, 'bad_csrf', 'Refresh the page and try again');
  }
}
