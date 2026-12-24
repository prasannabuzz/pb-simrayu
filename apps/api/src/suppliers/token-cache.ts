import { decrypt, encrypt, sha256 } from '../common/crypto.ts';
import type { RateLimiter } from '../common/rate-limit.ts';
import type { TokenCache } from './airalo.client.ts';

/** Keeps one encrypted token in Redis for all processes. If Redis is down, each process keeps its own. */
export class SharedToken implements TokenCache {
  private own: { token: string; until: number } | null = null;
  private readonly key: string;
  constructor(private readonly limiter: RateLimiter, private readonly encryptionKey: Buffer, account: { clientId: string; clientSecret: string; baseUrl: string }) { this.key = `supplier-token:${sha256(`${account.baseUrl} ${account.clientId} ${account.clientSecret}`)}`; }
  async get() {
    const shared = await this.limiter.redis.get(this.key).catch(() => null);
    if (shared) try { return decrypt(this.encryptionKey, Buffer.from(shared, 'base64'), this.key); } catch { /* Written with an older key. */ }
    return this.own && this.own.until > Date.now() ? this.own.token : null;
  }
  async set(token: string, seconds: number) {
    this.own = { token, until: Date.now() + seconds * 1000 };
    await this.limiter.redis.set(this.key, Buffer.from(encrypt(this.encryptionKey, token, this.key)).toString('base64'), 'EX', seconds).catch(() => {});
  }
}
