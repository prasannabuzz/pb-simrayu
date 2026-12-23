import { Controller, Get, Inject, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { RateLimiter } from './common/rate-limit.ts';
import { CONFIG, type Config } from './config.ts';
import { Db } from './db/db.service.ts';
import { Public } from './identity/auth.ts';

@ApiTags('Health')
@Public()
@Controller('health')
export class HealthController {
  constructor(@Inject(Db) private readonly db: Db, @Inject(RateLimiter) private readonly limiter: RateLimiter, @Inject(CONFIG) private readonly config: Config) {}
  @Get() alive() { return { ok: true, environment: this.config.env }; }
  /** For the load balancer: can this process do its work? */
  @Get('ready') async ready(@Res({ passthrough: true }) res: Response) {
    const [database, redis] = await Promise.all([this.db.$queryRaw`SELECT 1`.then(() => true, () => false), this.limiter.redis.ping().then(() => true, () => false)]);
    if (!database || !redis) res.status(503);
    return { ok: database && redis, database, redis };
  }
}
