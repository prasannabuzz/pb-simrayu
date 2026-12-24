import { z } from 'zod';

const LOCAL_KEY = Buffer.from('simrayu-local-development-only!!').toString('base64');
const origin = z.url().transform((u) => new URL(u).origin);
const AIRALO = 'https://partners-api.airalo.com';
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
  AIRALO_CLIENT_ID: z.string().optional(),
  AIRALO_CLIENT_SECRET: z.string().optional(),
  AIRALO_ENVIRONMENT: z.enum(['sandbox', 'production']).optional(),
  AIRALO_BASE_URL: origin.default(AIRALO),
  SMTP_URL: z.url({ protocol: /^smtps?$/ }).optional(),
  EMAIL_FROM: z.string().optional(),
  EMAIL_ONLY_TO: z.string().default(''),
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
    env: v.APP_ENV, local, airalo: airalo(v, local), email: email(v), port: v.PORT, databaseUrl: v.DATABASE_URL, redisUrl: v.REDIS_URL, encryptionKey, sessionSecret: v.SESSION_SECRET ?? 'local-session-secret',
    origins: { web: v.WEB_ORIGIN, ops: v.OPS_ORIGIN, cms: v.CMS_ORIGIN }, fxSource: v.FX_SOURCE, trustProxy: v.TRUST_PROXY, logLevel: v.LOG_LEVEL,
  };
}
type Values = z.output<typeof schema>;

function airalo(v: Values, local: boolean) {
  const { AIRALO_CLIENT_ID: clientId, AIRALO_CLIENT_SECRET: clientSecret, AIRALO_ENVIRONMENT: environment, AIRALO_BASE_URL: baseUrl } = v;
  if (!clientId && !clientSecret && !environment) return null;
  if (!clientId || !clientSecret || !environment) throw new Error('Set AIRALO_CLIENT_ID, AIRALO_CLIENT_SECRET and AIRALO_ENVIRONMENT together');
  if (!local && baseUrl !== AIRALO) throw new Error('AIRALO_BASE_URL can only be changed in local development');
  return { clientId, clientSecret, environment, baseUrl };
}
/** Any email provider that offers SMTP. Until real customers exist, messages may only go to listed people. */
function email(v: Values) {
  if (!v.SMTP_URL) return null;
  if (!v.EMAIL_FROM) throw new Error('EMAIL_FROM is required with SMTP_URL');
  const onlyTo = v.EMAIL_ONLY_TO.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
  if (v.APP_ENV !== 'production' && !onlyTo.length) throw new Error('Outside production, EMAIL_ONLY_TO must list who may receive real email');
  return { smtpUrl: v.SMTP_URL, from: v.EMAIL_FROM, onlyTo };
}
export const CONFIG = Symbol('config');

/** Mock connections run only locally. Real ones must match the deployment. Airalo uses one address for both, so the label is the only guard. */
export function environmentAllowed(app: Config['env'], environment: 'mock' | 'sandbox' | 'production'): boolean {
  if (app === 'production') return environment === 'production';
  if (app === 'staging') return environment === 'sandbox';
  return environment !== 'production';
}
