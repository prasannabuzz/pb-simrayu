import { type CanActivate, type ExecutionContext, Inject, Injectable, type OnApplicationShutdown, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import { Redis } from 'ioredis';
import { CONFIG, type Config } from '../config.ts';
import { log } from './context.ts';
import { sha256 } from './crypto.ts';
import { AppError } from './errors.ts';

interface Limit { max: number; seconds: number }
const LIMIT = 'rate-limit';
/** Requests allowed for one route, from one signed-in person. Visitors are counted by address and get SHARED times as many, because a mobile network puts many people behind one address. */
export const RateLimit = (max: number, seconds: number) => SetMetadata(LIMIT, { max, seconds } satisfies Limit);
const DEFAULT: Limit = { max: 300, seconds: 60 }, SHARED = 4;
/** For requests that claim to be signed in, before we know if that is true. It only protects the database. */
const FLOOD: Limit = { max: 6000, seconds: 60 };
const claimsSession = (req: Request) => !!req.headers.authorization || Object.keys(req.cookies ?? {}).some((k) => /simrayu_(customer|staff)$/.test(k));

@Injectable()
export class RateLimiter implements OnApplicationShutdown {
  readonly redis: Redis;
  private readonly fallback = new Map<string, { n: number; until: number }>();
  constructor(@Inject(CONFIG) config: Config) {
    this.redis = new Redis(config.redisUrl, { maxRetriesPerRequest: 1, enableOfflineQueue: false, lazyConnect: true });
    this.redis.on('error', (err) => log.error({ err }, 'redis problem'));
    this.redis.connect().catch(() => {});
  }
  onApplicationShutdown() { this.redis.disconnect(); }

  /** Counts one use and says how many seconds to wait, or 0. If Redis is down, each process counts for itself. */
  async hit(key: string, { max, seconds }: Limit): Promise<number> {
    const k = `limit:${key}`;
    try {
      const [[, n], , [, ttl]] = (await this.redis.multi().incr(k).expire(k, seconds, 'NX').ttl(k).exec()) as [[null, number], unknown, [null, number]];
      return n > max ? Math.max(ttl, 1) : 0;
    } catch {
      const now = Date.now();
      if (this.fallback.size > 10_000) this.fallback.clear();
      let e = this.fallback.get(k);
      if (!e || e.until < now) this.fallback.set(k, (e = { n: 0, until: now + seconds * 1000 }));
      return ++e.n > max ? Math.ceil((e.until - now) / 1000) : 0;
    }
  }
  /** For limits on something other than the caller's address, such as one account. */
  async check(name: string, subject: string, max: number, seconds: number) {
    const wait = await this.hit(`${name}:${sha256(subject)}`, { max, seconds });
    if (wait) throw tooMany(wait);
  }
}
const tooMany = (wait: number) => new AppError(429, 'too_many', `Too many tries. Wait ${wait < 90 ? `${wait} seconds` : `${Math.ceil(wait / 60)} minutes`} and try again.`);

type Person = { customer?: { id: string }; staff?: { id: string } };
@Injectable()
class Counter {
  constructor(@Inject(Reflector) protected readonly reflector: Reflector, @Inject(RateLimiter) protected readonly limiter: RateLimiter) {}
  protected async count(c: ExecutionContext, person?: string) {
    const http = c.switchToHttp(), req = http.getRequest<Request>(), own = this.reflector.get<Limit | undefined>(LIMIT, c.getHandler()), { max, seconds } = own ?? DEFAULT;
    return this.refuse(c, await this.limiter.hit(`${own ? `${c.getClass().name}.${c.getHandler().name}` : 'all'}:${person ?? req.ip}`, { max: person ? max : max * SHARED, seconds }));
  }
  protected refuse(c: ExecutionContext, wait: number) {
    if (wait) { c.switchToHttp().getResponse<Response>().setHeader('retry-after', wait); throw tooMany(wait); }
    return true;
  }
}
/** Runs before sign-in is checked, and counts visitors by address. */
@Injectable()
export class RateLimitGuard extends Counter implements CanActivate {
  async canActivate(c: ExecutionContext) {
    const req = c.switchToHttp().getRequest<Request>();
    return claimsSession(req) ? this.refuse(c, await this.limiter.hit(`flood:${req.ip}`, FLOOD)) : this.count(c);
  }
}
/** Runs after it, and counts signed-in people by account. An old or made-up session is counted by address, like a visitor. */
@Injectable()
export class AccountLimitGuard extends Counter implements CanActivate {
  async canActivate(c: ExecutionContext) {
    const req = c.switchToHttp().getRequest<Request & Person>(), person = req.customer?.id ?? req.staff?.id;
    return claimsSession(req) ? this.count(c, person) : true;
  }
}
