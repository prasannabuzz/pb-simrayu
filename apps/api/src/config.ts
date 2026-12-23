import { z } from 'zod';

const LOCAL_KEY = Buffer.from('simrayu-local-development-only!!').toString('base64');
const origin = z.url().transform((u) => new URL(u).origin);
const schema = z.object({
  APP_ENV: z.enum(['local', 'test', 'staging', 'production']).default('local'),
  PORT: z.coerce.number().int().default(4000),
  DATABASE_URL: z.string().default('postgresql://simrayu:simrayu-local@127.0.0.1:5433/simrayu'),
  REDIS_URL: z.string().default('redis://127.0.0.1:6380'),
  ENCRYPTION_KEY: z.string().optional(),
  SESSION_SECRET: z.string().optional(),
  WEB_ORIGIN: origin.default('http://localhost:3000'),
  OPS_ORIGIN: origin.default('http://localhost:3001'),
  CMS_ORIGIN: origin.default('http://localhost:3002'),
  FX_SOURCE: z.enum(['fixed', 'nrb']).default('fixed'),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  LOG_LEVEL: z.string().default('info'),
});

export type Config = ReturnType<typeof loadConfig>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env) {
  // An empty value in a .env file means "not set".
  const v = schema.parse(Object.fromEntries(Object.entries(env).filter(([, x]) => x !== '')));
  const local = v.APP_ENV === 'local' || v.APP_ENV === 'test';
  if (!local && (!v.ENCRYPTION_KEY || !v.SESSION_SECRET)) throw new Error('ENCRYPTION_KEY and SESSION_SECRET are required outside local development');
  const encryptionKey = Buffer.from(v.ENCRYPTION_KEY ?? LOCAL_KEY, 'base64');
  if (encryptionKey.length !== 32) throw new Error('ENCRYPTION_KEY must be 32 bytes in base64');
  if (!local && encryptionKey.equals(Buffer.from(LOCAL_KEY, 'base64'))) throw new Error('The local ENCRYPTION_KEY cannot be used here');
  return {
    env: v.APP_ENV, local, port: v.PORT, databaseUrl: v.DATABASE_URL, redisUrl: v.REDIS_URL, encryptionKey, sessionSecret: v.SESSION_SECRET ?? 'local-session-secret',
    origins: { web: v.WEB_ORIGIN, ops: v.OPS_ORIGIN, cms: v.CMS_ORIGIN }, fxSource: v.FX_SOURCE, trustProxy: v.TRUST_PROXY, logLevel: v.LOG_LEVEL,
  };
}
export const CONFIG = Symbol('config');

/** Mock connections run only locally. Real ones must match the deployment. Airalo uses one address for both, so the label is the only guard. */
export function environmentAllowed(app: Config['env'], environment: 'mock' | 'sandbox' | 'production'): boolean {
  if (app === 'production') return environment === 'production';
  if (app === 'staging') return environment === 'sandbox';
  return environment !== 'production';
}
