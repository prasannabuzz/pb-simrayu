import { z } from 'zod';

const LOCAL_KEY = Buffer.from('simrayu-local-development-only!!').toString('base64');
const origin = z.url().transform((u) => new URL(u).origin);
const AIRALO = 'https://partners-api.airalo.com';
const KHALTI = { sandbox: 'https://dev.khalti.com', production: 'https://khalti.com' };
const ESEWA = { sandbox: { formBase: 'https://rc-epay.esewa.com.np', statusBase: 'https://rc-epay.esewa.com.np' }, production: { formBase: 'https://epay.esewa.com.np', statusBase: 'https://epay.esewa.com.np' } };
const STRIPE = 'https://api.stripe.com';
const label = z.enum(['sandbox', 'production']).optional();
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
  KHALTI_SECRET_KEY: z.string().optional(),
  KHALTI_ENVIRONMENT: label,
  KHALTI_BASE_URL: origin.optional(),
  ESEWA_PRODUCT_CODE: z.string().optional(),
  ESEWA_SECRET_KEY: z.string().optional(),
  ESEWA_ENVIRONMENT: label,
  ESEWA_BASE_URL: origin.optional(),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().startsWith('whsec_').optional(),
  STRIPE_BASE_URL: origin.optional(),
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
    env: v.APP_ENV, local, airalo: airalo(v, local), ...gateways(v, local), email: email(v), port: v.PORT, databaseUrl: v.DATABASE_URL, redisUrl: v.REDIS_URL, encryptionKey, sessionSecret: v.SESSION_SECRET ?? 'local-session-secret',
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
/** Each payment company joins when its settings exist. Staff still have to switch it on. */
function gateways(v: Values, local: boolean) {
  if (!local && (v.KHALTI_BASE_URL || v.ESEWA_BASE_URL || v.STRIPE_BASE_URL)) throw new Error('Payment addresses can only be changed in local development');
  if (!v.KHALTI_SECRET_KEY !== !v.KHALTI_ENVIRONMENT) throw new Error('Set KHALTI_SECRET_KEY and KHALTI_ENVIRONMENT together');
  if (!v.ESEWA_PRODUCT_CODE !== !v.ESEWA_SECRET_KEY || !v.ESEWA_SECRET_KEY !== !v.ESEWA_ENVIRONMENT) throw new Error('Set ESEWA_PRODUCT_CODE, ESEWA_SECRET_KEY and ESEWA_ENVIRONMENT together');
  if (v.ESEWA_ENVIRONMENT === 'production' && v.ESEWA_PRODUCT_CODE === 'EPAYTEST') throw new Error('EPAYTEST is eSewa’s public test account and cannot be used in production');
  // Stripe uses one address for both. The key itself says which it is.
  const stripeKind = v.STRIPE_SECRET_KEY && /^(?:sk|rk)_(test|live)_/.exec(v.STRIPE_SECRET_KEY)?.[1];
  if (v.STRIPE_SECRET_KEY && !stripeKind) throw new Error('STRIPE_SECRET_KEY must start with sk_test_, sk_live_, rk_test_ or rk_live_');
  if (!local && v.STRIPE_SECRET_KEY && !v.STRIPE_WEBHOOK_SECRET) throw new Error('STRIPE_WEBHOOK_SECRET is required with STRIPE_SECRET_KEY');
  return {
    khalti: v.KHALTI_SECRET_KEY && v.KHALTI_ENVIRONMENT ? { secretKey: v.KHALTI_SECRET_KEY, environment: v.KHALTI_ENVIRONMENT, baseUrl: v.KHALTI_BASE_URL ?? KHALTI[v.KHALTI_ENVIRONMENT] } : null,
    esewa: v.ESEWA_PRODUCT_CODE && v.ESEWA_SECRET_KEY && v.ESEWA_ENVIRONMENT ? { productCode: v.ESEWA_PRODUCT_CODE, secretKey: v.ESEWA_SECRET_KEY, environment: v.ESEWA_ENVIRONMENT, ...(v.ESEWA_BASE_URL ? { formBase: v.ESEWA_BASE_URL, statusBase: v.ESEWA_BASE_URL } : ESEWA[v.ESEWA_ENVIRONMENT]) } : null,
    stripe: v.STRIPE_SECRET_KEY ? { secretKey: v.STRIPE_SECRET_KEY, webhookSecret: v.STRIPE_WEBHOOK_SECRET, environment: stripeKind === 'live' ? 'production' as const : 'sandbox' as const, baseUrl: v.STRIPE_BASE_URL ?? STRIPE } : null,
  };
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
