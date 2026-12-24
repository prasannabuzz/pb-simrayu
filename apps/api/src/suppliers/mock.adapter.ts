import { readFileSync } from 'node:fs';
import { hmac, safeEqual } from '../common/crypto.ts';
import type { Db } from '../db/db.service.ts';
import type { Credit, Installation, LowData, NormalizedPackage, SupplierAdapter, SupplierEvent, SupplierOrderInfo, SupplierOrderRequest, SupplierOrderResult, SupplierRefundResult, Usage } from './adapter.ts';

/**
 * What the pretend supplier does with the next order for a package.
 * `timeout_created` and `timeout_lost` look the same to us. Only one of them made an eSIM.
 */
export const SCENARIOS = ['ok', 'maintenance', 'no_credit', 'low_stock', 'out_of_stock', 'timeout_created', 'timeout_lost', 'no_installation', 'accepted'] as const;
export type Scenario = (typeof SCENARIOS)[number];
interface Raw { id: string; kind: 'sim' | 'topup'; location: string; title: string; operator: string; dataMb: number | null; unlimited: boolean; days: number; voiceMinutes: number | null; sms: number | null; has5g: boolean; hotspot: boolean | null; rechargeable: boolean; activation: string; fairUse: string | null; netCost: string; retail: string; minimum: string; parents: string[] }
interface Fixture { locations: { id: string; name: string; kind: 'country' | 'region' | 'global' }[]; packages: Raw[] }

const fixture: Fixture = JSON.parse(readFileSync(new URL('../../fixtures/mock-supplier.json', import.meta.url), 'utf8'));
const SECRET = 'mock-supplier-webhook-secret';
export const signMockWebhook = (body: string | Buffer) => hmac(SECRET, body, 'sha512');

/** Remembers its orders in the database, so the API and the worker see the same pretend supplier. */
export class MockSupplier implements SupplierAdapter {
  readonly code = 'mock';
  readonly name = 'Airalo (mock)';
  readonly environment = 'mock' as const;
  readonly refundRules = { days: 30, maxEsims: 5 };
  constructor(private readonly db: Db) {}

  private async read<T>(key: string): Promise<T | undefined> { return (await this.db.mockState.findUnique({ where: { key } }))?.value as T | undefined; }
  private async save(key: string, value: object) { await this.db.mockState.upsert({ where: { key }, create: { key, value }, update: { value } }); }

  async *syncCatalogue(): AsyncIterable<NormalizedPackage> {
    const changes = (await this.read<{ remove?: string[]; cost?: Record<string, string> }>('supplier:catalogue')) ?? {};
    const places = new Map(fixture.locations.map((l) => [l.id, l]));
    for (const p of fixture.packages) {
      if (changes.remove?.includes(p.id)) continue;
      const l = places.get(p.location)!;
      const { dataMb, unlimited, days, voiceMinutes, sms, has5g, hotspot, rechargeable, activation, fairUse } = p;
      yield {
        externalId: p.id, kind: p.kind, parentExternalIds: p.parents, location: { externalId: l.id, name: l.name, kind: l.kind, iso2: null }, title: p.title, operator: p.operator,
        attributes: { dataMb, unlimited, days, voiceMinutes, sms, has5g, hotspot, rechargeable, activation, fairUse },
        netCost: changes.cost?.[p.id] ?? p.netCost, recommendedRetail: p.retail, minimumPrice: p.minimum, currency: 'USD', raw: p,
      };
    }
  }

  private async nextScenario(packageId: string): Promise<Scenario> {
    const key = `supplier:scenario:${packageId}`, queue = (await this.read<Scenario[]>(key)) ?? [];
    const [now, ...rest] = queue;
    if (now) await this.save(key, rest);
    return now ?? 'ok';
  }

  async createOrder(r: SupplierOrderRequest): Promise<SupplierOrderResult> {
    const scenario = await this.nextScenario(r.externalPackageId);
    switch (scenario) {
      case 'maintenance': return { state: 'rejected', reason: 'maintenance', retryable: true };
      case 'no_credit': return { state: 'rejected', reason: 'no_credit', retryable: true };
      case 'low_stock': return { state: 'rejected', reason: 'low_stock', retryable: true };
      case 'out_of_stock': return { state: 'rejected', reason: 'out_of_stock', retryable: false };
      case 'timeout_lost': return { state: 'unknown', detail: 'No answer in time' };
    }
    const order: SupplierOrderInfo = {
      externalOrderId: `MOCK-${r.ourReference}`, ourReference: r.ourReference,
      esims: r.topUpIccid ? [] : Array.from({ length: r.quantity }, (_, i) => {
        const iccid = `MOCK${r.ourReference}${i + 1}`;
        return { iccid, installation: scenario === 'no_installation' ? null : install(iccid) };
      }),
    };
    await this.save(`supplier:order:${r.ourReference}`, { ...order, packageId: r.externalPackageId });
    if (r.topUpIccid) {
      const key = `supplier:extra:${r.topUpIccid}`, extra = (await this.read<{ mb: number }>(key))?.mb ?? 0;
      await this.save(key, { mb: extra + (fixture.packages.find((p) => p.id === r.externalPackageId)?.dataMb ?? 0) });
    }
    if (scenario === 'timeout_created') return { state: 'unknown', detail: 'No answer in time' };
    if (scenario === 'accepted') return { state: 'accepted', externalRequestId: `REQ-${r.ourReference}` };
    return { state: 'fulfilled', order };
  }
  async findOrderByReference(ourReference: string) { return (await this.read<SupplierOrderInfo>(`supplier:order:${ourReference}`)) ?? null; }
  async getInstallation(iccid: string) { return install(iccid); }

  async getUsage(iccid: string): Promise<Usage> {
    const reference = iccid.replace(/^MOCK/, '').slice(0, -1);
    const order = await this.read<{ packageId: string }>(`supplier:order:${reference}`);
    const p = fixture.packages.find((x) => x.id === order?.packageId);
    const extra = (await this.read<{ mb: number }>(`supplier:extra:${iccid}`))?.mb ?? 0;
    const used = (await this.read<{ mb: number }>(`supplier:used:${iccid}`))?.mb ?? 0;
    if (!p) return { status: 'unavailable', unlimited: false, totalMb: null, remainingMb: null, expiresAt: null };
    const total = p.dataMb === null ? null : p.dataMb + extra;
    return { status: used ? 'active' : 'not_active', unlimited: p.unlimited, totalMb: total, remainingMb: total === null ? null : Math.max(0, total - used), expiresAt: null };
  }

  async getCredit(): Promise<Credit> { return (await this.read<Credit>('supplier:credit')) ?? { amount: '1000', currency: 'USD' }; }
  async requestRefund(iccids: string[]): Promise<SupplierRefundResult> { return (await this.read<SupplierRefundResult>('supplier:refund')) ?? { state: 'requested', externalRefundId: `MOCKRF-${iccids[0]}` }; }

  verifyWebhook(rawBody: Buffer, headers: Record<string, string | string[] | undefined>) { return safeEqual(String(headers['mock-signature'] ?? ''), signMockWebhook(rawBody)); }
  parseWebhook(rawBody: Buffer): SupplierEvent {
    const b = JSON.parse(rawBody.toString('utf8')) as { event_id: string; type: SupplierEvent['kind']; reference?: string; iccid?: string; level?: LowData };
    return { dedupeKey: b.event_id, kind: b.type, ourReference: b.reference, iccid: b.iccid, level: b.level };
  }
}

// ".invalid" can never be a real address, so a phone that scans this code finds nothing.
function install(iccid: string): Installation {
  const activationCode = `LPA:1$mock.simrayu.invalid$${iccid}`;
  return { activationCode, smdpAddress: 'mock.simrayu.invalid', iosUrl: `https://esimsetup.apple.com/esim_qrcode_provisioning?carddata=${encodeURIComponent(activationCode)}` };
}
