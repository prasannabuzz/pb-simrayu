import { randomUUID } from 'node:crypto';
import { Decimal } from 'decimal.js';
import { z } from 'zod';
import { log } from '../common/context.ts';
import { hmac, safeEqual } from '../common/crypto.ts';
import type { Credit, Installation, LowData, NormalizedPackage, RefundReason, RejectReason, SupplierAdapter, SupplierEsim, SupplierEvent, SupplierOrderInfo, SupplierOrderRequest, SupplierOrderResult, SupplierRefundResult, Usage } from './adapter.ts';
import { type AiraloAccount, AiraloClient, type Answer, NotSent, type TokenCache } from './airalo.client.ts';

// Field names follow https://developers.partners.airalo.com, read on 24 December 2026. They stay in this file.
// Everything here is lenient: a new or missing optional field must not stop the sync or an order.
const amount = z.union([z.number(), z.string()]).transform(String).pipe(z.string().regex(/^\d+(\.\d+)?$/)).nullish().catch(null);
const count = z.coerce.number().int().positive().nullish().catch(null);
const usd = z.object({ USD: amount }).nullish().catch(null);
const planSchema = z.object({
  id: z.string().min(1), type: z.enum(['sim', 'topup']), day: z.coerce.number().int().positive(), amount: count, is_unlimited: z.boolean().nullish(), voice: count, text: count,
  price: amount, net_price: amount, prices: z.object({ net_price: usd, recommended_retail_price: usd }).nullish().catch(null), is_fair_usage_policy: z.unknown().optional(), fair_usage_policy: z.string().nullish().catch(null),
});
const operatorSchema = z.object({
  title: z.string().catch(''), type: z.string().catch(''), activation_policy: z.string().nullish().catch(null), rechargeability: z.boolean().nullish().catch(null), is_kyc_verify: z.boolean().nullish().catch(null),
  coverages: z.array(z.object({ code: z.string().nullish(), networks: z.array(z.object({ name: z.string(), types: z.array(z.string()).nullish() })).nullish() })).nullish().catch(null),
  packages: z.array(z.unknown()).catch([]),
});
const placeSchema = z.object({ slug: z.string().min(1), country_code: z.string().nullish(), title: z.string().min(1), operators: z.array(z.unknown()) });
const pageSchema = z.object({ pricing: z.object({ model: z.string(), discount_percentage: z.coerce.number() }).nullish().catch(null), data: z.union([z.array(z.unknown()), z.record(z.string(), z.unknown())]), meta: z.object({ last_page: z.coerce.number().int().optional() }).nullish() });
const simSchema = z.object({ iccid: z.coerce.string().min(5), qrcode: z.string().nullish(), lpa: z.string().nullish(), confirmation_code: z.coerce.string().nullish(), direct_apple_installation_url: z.string().nullish(), direct_android_installation_url: z.string().nullish() });
const orderSchema = z.object({ id: z.union([z.number(), z.string()]), type: z.string().nullish(), description: z.string().nullish(), sims: z.array(simSchema).nullish(), status: z.object({ slug: z.string() }).nullish().catch(null) });
type Operator = z.output<typeof operatorSchema>;

const ORDER_TIMEOUT_MS = 45_000; // Airalo gives up after 30 seconds. Waiting longer gets its answer.
const SANDBOX_CHECK_LASTS_MS = 3_600_000;
const USAGE_STATUS: Record<string, Usage['status']> = { NOT_ACTIVE: 'not_active', ACTIVE: 'active', FINISHED: 'finished', EXPIRED: 'expired', RECYCLED: 'expired' };
const REASONS: Record<RefundReason, string> = { installation_failed: 'INSTALLATION_FAILURE', no_coverage: 'NO_COVERAGE', unstable_connection: 'INTERMITTENT_CONNECTION', phone_not_compatible: 'INCOMPATIBLE_DEVICE', phone_locked: 'LOCKED_DEVICE', trip_cancelled: 'TRIP_CANCELLATION', wrong_purchase: 'WRONG_PURCHASE', other: 'OTHERS' };
const LEVELS: Record<string, LowData> = { '75%': 'data_75', '90%': 'data_90', '3days': 'expires_3', '1days': 'expires_1' };

/** Airalo Partner API v2. The design is in docs/05-suppliers-and-airalo.md. */
export class AiraloSupplier implements SupplierAdapter {
  readonly code = 'airalo';
  readonly name: string;
  readonly environment: 'sandbox' | 'production';
  readonly refundRules = { days: 30, maxEsims: 5 };
  private readonly client: AiraloClient;
  private readonly secret: string;
  private sandboxProvedAt = 0;
  constructor(account: AiraloAccount, tokens: TokenCache) {
    this.environment = account.environment;
    this.name = account.environment === 'sandbox' ? 'Airalo (sandbox)' : 'Airalo';
    this.secret = account.clientSecret;
    this.client = new AiraloClient(account, tokens);
  }

  // ── Catalogue ──

  async *syncCatalogue(): AsyncIterable<NormalizedPackage> {
    let skipped = 0;
    for (let page = 1, last = 1; page <= last; page++) {
      const a = await this.client.call('GET', '/v2/packages', { query: { include: 'topup', limit: '100', page: String(page) }, timeoutMs: 60_000 });
      const body = pageSchema.safeParse(a.body);
      // Half a catalogue would look like packages being withdrawn, so any bad page stops the run.
      if (a.status !== 200 || !body.success) throw new Error(`Airalo answered ${a.status} for page ${page} of the catalogue`);
      last = Math.min(body.data.meta?.last_page ?? 1, 500);
      const discount = body.data.pricing?.model === 'discount_pricing' ? body.data.pricing.discount_percentage : null;
      // From page 2 the list can arrive as an object with numbered keys.
      for (const raw of Object.values(body.data.data)) {
        const place = placeSchema.safeParse(raw);
        if (!place.success) { skipped++; continue; }
        for (const rawOperator of place.data.operators) {
          const operator = operatorSchema.safeParse(rawOperator);
          // Customers of this shop cannot complete a supplier's own identity check.
          if (!operator.success || operator.data.is_kyc_verify) { skipped++; continue; }
          const plans = operator.data.packages.map((p) => ({ raw: p, plan: planSchema.safeParse(p) }));
          const sims = plans.flatMap(({ plan }) => (plan.success && plan.data.type === 'sim' ? [plan.data.id] : []));
          for (const { raw: rawPlan, plan } of plans) {
            const p = plan.success ? normalize(place.data, operator.data, plan.data, rawPlan, sims, discount) : null;
            if (p) yield p; else skipped++;
          }
        }
      }
    }
    if (skipped) log.warn({ supplier: this.code, skipped }, 'some catalogue entries could not be used');
  }

  // ── Orders ──

  async createOrder(r: SupplierOrderRequest): Promise<SupplierOrderResult> {
    try {
      if (this.environment === 'sandbox' && !(await this.isReallySandbox())) return { state: 'rejected', reason: 'blocked', retryable: false, detail: 'These Airalo credentials are labelled sandbox but did not behave like it, so no order was sent' };
      const form: Record<string, string> = r.topUpIccid ? { package_id: r.externalPackageId, iccid: r.topUpIccid, description: r.ourReference } : { package_id: r.externalPackageId, quantity: String(r.quantity), type: 'sim', description: r.ourReference };
      const a = await this.client.call('POST', r.topUpIccid ? '/v2/orders/topups' : '/v2/orders', { form, timeoutMs: ORDER_TIMEOUT_MS });
      if (a.status === 200 || a.status === 201) {
        const order = orderSchema.safeParse(a.body?.data);
        return order.success ? { state: 'fulfilled', order: toOrder(order.data, r.ourReference, !!r.topUpIccid) } : { state: 'unknown', detail: 'Airalo accepted the order but its answer could not be read' };
      }
      const refused = readRefusal(a);
      // "Something unexpected happened" could mean anything, so make sure no order exists before trying again.
      if (refused.state !== 'rejected' || Number(a.body?.code) !== 53) return refused;
      try { const made = await this.findOrderByReference(r.ourReference); return made ? { state: 'fulfilled', order: made } : refused; }
      catch { return { state: 'unknown', detail: 'Airalo reported an unexpected problem and could not be searched' }; }
    } catch (e) {
      if (e instanceof NotSent) return { state: 'rejected', reason: e.why, retryable: e.why !== 'blocked', retryAfterMs: e.retryAfterMs, detail: e.message };
      return { state: 'unknown', detail: 'Airalo did not give a clear answer' };
    }
  }

  /**
   * Sandbox and production share one address, so a wrong label would spend real money.
   * Only a sandbox knows this test package, and it always answers "maintenance". A production account refuses it as unknown. Neither makes an order.
   */
  async isReallySandbox(): Promise<boolean> {
    if (Date.now() - this.sandboxProvedAt < SANDBOX_CHECK_LASTS_MS) return true;
    let a: Answer;
    try { a = await this.client.call('POST', '/v2/orders', { form: { package_id: 'test-maintenance-mode-7days-1gb', quantity: '1', type: 'sim', description: `sandbox-check-${randomUUID()}` } }); }
    catch (e) { throw e instanceof NotSent ? e : new NotSent('maintenance', 'Airalo did not answer the sandbox check'); }
    if (a.status === 429 || a.status >= 500) throw new NotSent('maintenance', 'Airalo did not answer the sandbox check', a.retryAfterMs);
    if (a.body?.code !== 13) return false;
    this.sandboxProvedAt = Date.now();
    return true;
  }

  async findOrderByReference(ourReference: string): Promise<SupplierOrderInfo | null> {
    // Airalo matches part of the text, so "…-F1" also finds "…-F10".
    const list = await this.ok('GET', '/v2/orders', { 'filter[description]': ourReference, include: 'sims,status', limit: '50' });
    const orders = z.array(orderSchema).parse(list);
    const o = orders.find((x) => x.description === ourReference && x.status?.slug !== 'failed');
    return o ? toOrder(o, ourReference, o.type === 'topup') : null;
  }

  // ── eSIMs ──

  async getInstallation(iccid: string): Promise<Installation | null> { return toInstallation(simSchema.parse(await this.ok('GET', `/v2/sims/${encodeURIComponent(iccid)}`))); }

  async getUsage(iccid: string): Promise<Usage> {
    const u = z.object({ remaining: z.number().nullish(), total: z.number().nullish(), expired_at: z.string().nullish(), is_unlimited: z.boolean().nullish(), status: z.string() }).parse(await this.ok('GET', `/v2/sims/${encodeURIComponent(iccid)}/usage`, {}, 10_000));
    const status = USAGE_STATUS[u.status] ?? 'unavailable', unlimited = !!u.is_unlimited;
    // A total of 0 is Airalo's way of saying it has no figure. Showing "0 GB left" would be wrong.
    const known = !unlimited && status !== 'unavailable' && !!u.total && u.remaining != null;
    const expires = u.expired_at ? new Date(`${u.expired_at.replace(' ', 'T')}Z`) : null;
    return { status, unlimited, totalMb: known ? Math.round(u.total!) : null, remainingMb: known ? Math.max(0, Math.round(u.remaining!)) : null, expiresAt: expires && !Number.isNaN(expires.getTime()) ? expires : null };
  }

  async listTopUps(iccid: string): Promise<string[]> {
    const a = await this.client.call('GET', `/v2/sims/${encodeURIComponent(iccid)}/topups`, { timeoutMs: 10_000 });
    if (a.body?.code === 73) return []; // Recycled: nothing can be added any more.
    if (a.status !== 200) throw new Error(`Airalo answered ${a.status} for top-ups`);
    return z.array(z.object({ id: z.string() })).parse(a.body?.data).map((p) => p.id);
  }

  // ── Money ──

  async getCredit(): Promise<Credit | null> {
    const { balances } = z.object({ balances: z.unknown().optional() }).parse(await this.ok('GET', '/v2/balance'));
    const first = z.object({ availableBalance: z.object({ amount: z.union([z.number(), z.string()]).transform(String), currency: z.string() }) }).safeParse([balances].flat()[0]);
    return first.success ? first.data.availableBalance : null;
  }

  async requestRefund(iccids: string[], reason: RefundReason, notes: string): Promise<SupplierRefundResult> {
    try {
      const a = await this.client.call('POST', '/v2/refund', { form: { 'iccids[]': iccids, reason: REASONS[reason], ...(notes && { notes: notes.slice(0, 255) }) } });
      const id = a.body?.data?.refund_id;
      if (a.status >= 200 && a.status < 300) return id ? { state: 'requested', externalRefundId: String(id) } : { state: 'unknown' };
      return a.status >= 500 ? { state: 'unknown' } : { state: 'refused', detail: explain(a) };
    } catch (e) { return e instanceof NotSent ? { state: 'refused', detail: e.message } : { state: 'unknown' }; }
  }

  // ── Webhooks ──

  /** Tells Airalo where to send low-data and low-credit news. It checks the address with HEAD first. */
  async subscribe(webhookUrl: string) {
    for (const json of [{ type: 'webhook_low_data', webhook_url: webhookUrl }, { type: 'webhook_credit_limit', webhook_url: webhookUrl, levels: [70, 90] }]) {
      const a = await this.client.call('POST', '/v2/notifications/opt-in', { json });
      if (a.status !== 200) throw new Error(`Airalo refused ${json.type}: ${explain(a)}`);
    }
  }
  verifyWebhook(rawBody: Buffer, headers: Record<string, string | string[] | undefined>) { return safeEqual(String(headers['airalo-signature'] ?? ''), hmac(this.secret, rawBody, 'sha512')); }
  /** No event ID is documented, so the same news on the same day counts as one event. Airalo repeats a delivery for up to five hours. */
  parseWebhook(rawBody: Buffer): SupplierEvent {
    const b = z.object({ level: z.string().nullish(), iccid: z.union([z.string(), z.number()]).transform(String).nullish(), package_name: z.string().nullish(), message: z.string().nullish(), remaining: z.unknown().optional(), request_id: z.string().nullish(), description: z.string().nullish(), data: z.object({ description: z.string().nullish() }).nullish().catch(null) }).parse(JSON.parse(rawBody.toString('utf8')));
    const day = new Date().toISOString().slice(0, 10);
    if (b.level && b.iccid) return { dedupeKey: `low:${b.iccid}:${b.level}:${b.package_name ?? ''}:${day}`, kind: LEVELS[b.level] ? 'low_data' : 'other', iccid: b.iccid, level: LEVELS[b.level] };
    if (b.request_id) return { dedupeKey: `order:${b.request_id}`, kind: 'order', ourReference: b.description ?? b.data?.description ?? undefined };
    if (b.message && b.remaining !== undefined) return { dedupeKey: `credit:${b.message}:${day}`, kind: 'low_credit' };
    return { dedupeKey: `other:${hmac('event', rawBody)}`, kind: 'other' };
  }

  private async ok(method: 'GET', path: string, query: Record<string, string> = {}, timeoutMs?: number): Promise<unknown> {
    const a = await this.client.call(method, path, { query, timeoutMs });
    if (a.status !== 200) throw new Error(`Airalo answered ${a.status} for ${path.replace(/\d{8,}/, '…')}`);
    return a.body?.data;
  }
}

function normalize(place: z.output<typeof placeSchema>, op: Operator, p: z.output<typeof planSchema>, raw: unknown, sims: string[], discount: number | null): NormalizedPackage | null {
  // `price` can be in the account's display currency, so the dollar figure is preferred.
  const retail = p.prices?.recommended_retail_price?.USD ?? p.price;
  const net = p.prices?.net_price?.USD ?? p.net_price ?? (discount !== null && retail ? new Decimal(retail).times(100 - discount).div(100).toDecimalPlaces(4).toString() : null);
  const unlimited = !!p.is_unlimited;
  if (!retail || !net || !(Number(net) > 0) || (!unlimited && !p.amount)) return null;
  const iso2 = op.type !== 'global' && place.country_code ? place.country_code.toUpperCase() : null;
  const networks = (op.coverages ?? []).flatMap((c) => c.networks ?? []), names = [...new Set(networks.map((n) => n.name))];
  // 5G is only claimed when every covered country has it.
  const has5g = op.coverages?.length && networks.length ? op.coverages.every((c) => c.networks?.some((n) => n.types?.includes('5G'))) || (networks.some((n) => n.types?.includes('5G')) ? null : false) : null;
  const size = unlimited ? 'Unlimited' : p.amount! % 1024 === 0 ? `${p.amount! / 1024} GB` : p.amount! > 1024 ? `${+(p.amount! / 1024).toFixed(1)} GB` : `${p.amount} MB`;
  const extras = [p.voice && 'calls', p.text && 'texts'].filter(Boolean).join(' and ');
  const { packages: _, coverages, ...operator } = op;
  return {
    externalId: p.id, kind: p.type, parentExternalIds: p.type === 'topup' ? sims : [],
    location: { externalId: place.slug, name: place.title, kind: iso2 ? 'country' : place.slug === 'world' ? 'global' : 'region', iso2 },
    title: `${place.title} ${size}${extras && ` with ${extras}`}`, operator: iso2 && names.length ? names.slice(0, 3).join(', ') : op.title || 'Not stated',
    attributes: {
      dataMb: unlimited ? null : p.amount!, unlimited, days: p.day, voiceMinutes: p.voice ?? null, sms: p.text ?? null, has5g, hotspot: null, rechargeable: op.rechargeability ?? null,
      activation: op.activation_policy === 'first-usage' ? 'first-use' : op.activation_policy === 'installation' ? 'installation' : null, fairUse: p.is_fair_usage_policy ? (p.fair_usage_policy ?? null) : null,
    },
    netCost: net, recommendedRetail: retail, minimumPrice: retail, currency: 'USD', raw: { package: withoutHtml(raw), operator, countries: coverages?.map((c) => c.code) },
  };
}
/** Long HTML guides repeat for every package and are never used. */
const withoutHtml = (p: unknown) => { const { qr_installation: _, manual_installation: __, ...rest } = p as Record<string, unknown>; return rest; };

function toInstallation(s: z.output<typeof simSchema>): Installation | null {
  if (!s.qrcode) return null;
  // The order list leaves out the one-tap links. Airalo documents that both are built from the QR text.
  const link = (host: string) => `https://${host}/esim_qrcode_provisioning?carddata=${encodeURIComponent(s.qrcode!)}`;
  return { activationCode: s.qrcode, smdpAddress: s.lpa ?? s.qrcode.split('$')[1] ?? '', confirmationCode: s.confirmation_code ?? undefined, iosUrl: https(s.direct_apple_installation_url) ?? link('esimsetup.apple.com'), androidUrl: https(s.direct_android_installation_url) ?? link('esimsetup.android.com') };
}
const https = (u?: string | null) => (u?.startsWith('https://') ? u : undefined);
/** A top-up belongs to an eSIM we already have, so it brings no new ones. */
const toOrder = (o: z.output<typeof orderSchema>, ourReference: string, topUp: boolean): SupplierOrderInfo => ({ externalOrderId: String(o.id), ourReference, esims: topUp ? [] : (o.sims ?? []).map((s): SupplierEsim => ({ iccid: s.iccid, installation: toInstallation(s) })) });

const CODES: Record<number, [RejectReason, retryable: boolean]> = {
  11: ['no_credit', true], 13: ['maintenance', true], 23: ['out_of_stock', false], 33: ['low_stock', true], 34: ['out_of_stock', false], 43: ['other', false], 53: ['maintenance', true], 73: ['esim_expired', false], 88: ['blocked', false], 89: ['blocked', false],
};
/** Turns an answer that is not a success into what it means for the order. */
function readRefusal(a: Answer): SupplierOrderResult {
  const no = (reason: RejectReason, retryable: boolean): SupplierOrderResult => ({ state: 'rejected', reason, retryable, retryAfterMs: a.retryAfterMs, detail: explain(a) });
  const code = Number(a.body?.code), known = CODES[code];
  if (code === 83) return { state: 'unknown', detail: 'Airalo says it already has an identical order' };
  if (known) return no(...known);
  if (a.status === 429) return no('rate_limited', true);
  if (a.status === 402) return no('no_credit', true);
  if (a.status === 403) return no('blocked', false);
  if (a.status >= 500 || a.status === 408 || a.status < 400) return { state: 'unknown', detail: `Airalo answered ${a.status}` };
  // Older-style answers name the field that was wrong.
  const fields = a.body?.data ?? {};
  if (/not available/i.test(fields.quantity ?? '')) return no('low_stock', true);
  if (a.status === 404 || /invalid/i.test(fields.package_id ?? '')) return no('invalid', false);
  return no('other', false);
}
/** Airalo's own words, for staff. */
function explain(a: Answer): string {
  const b = a.body ?? {}, fields = b.data && typeof b.data === 'object' ? Object.values(b.data).filter((x) => typeof x === 'string') : [];
  return String(b.reason ?? (fields.length ? fields.join(' ') : (b.meta?.message ?? `Airalo answered ${a.status}`))).slice(0, 300);
}
