import type { Device, EsimLine, Plan, Usage } from '@simrayu/shop';
import { barsFor } from '@/components/bars';
import { answerFor, findPhone } from '@/features/device/check';
import { canInstall, canTopUp, current, dataText, stateOf, timeText } from '@/features/esims/status';
import { pause } from '@/features/orders/queries';
import { activeFilters, filterPlans, noFilters } from '@/features/shop/filter';
import { ago, daysLeft } from '@/lib/dates';
import { screenFor } from '@/lib/links';
import { again } from '@/lib/query';
import { tooOld } from '@/lib/version';
import { ApiError } from '@/lib/api';

const now = Date.parse('2026-12-26T00:00:00Z'), inDays = (n: number) => new Date(now + n * 86_400_000).toISOString();
const usage = (status: Usage['status'], x = {}): Usage => ({ status, unlimited: false, totalMb: 5120, remainingMb: 1024, expiresAt: inDays(3), checkedAt: inDays(0), ...x });
const line = (x: Partial<EsimLine> = {}) => ({ stage: 'ready', usage: usage('active'), package: { dataMb: 5120, unlimited: false, days: 30, rechargeable: true }, ...x }) as EsimLine;

describe('what an eSIM says about itself', () => {
  test('only the supplier can make it Active', () => {
    expect(stateOf(line(), false, now)).toBe('active');
    expect(stateOf(line({ usage: usage('not_active') }), true, now)).toBe('said');
    expect(stateOf(line({ usage: null }), true, now)).toBe('said');
    expect(stateOf(line({ usage: null }), false, now)).toBe('unknown');
  });
  test('ended, refunded and not delivered yet', () => {
    expect(stateOf(line({ usage: usage('active', { expiresAt: inDays(-1) }) }), true, now)).toBe('expired');
    expect(stateOf(line({ usage: usage('finished') }), false, now)).toBe('used_up');
    expect(stateOf(line({ stage: 'refunded' }), true, now)).toBe('refunded');
    expect(stateOf(line({ stage: 'preparing' }), true, now)).toBe('preparing');
  });
  test('data can be added only when the supplier said so', () => {
    expect(canTopUp(line(), 'used_up')).toBe(true);
    expect(canTopUp(line(), 'expired')).toBe(false);
    for (const rechargeable of [false, null]) expect(canTopUp({ package: { ...line().package, rechargeable } }, 'active')).toBe(false);
  });
  test('an eSIM in use or ended is not installed again', () => { expect(canInstall('active')).toBe(false); expect(canInstall('expired')).toBe(false); expect(canInstall('ready')).toBe(true); });
  test('words for data and time', () => {
    expect(dataText(line())).toEqual({ title: '1 GB left', left: 1, total: 5 });
    expect(dataText(line({ usage: usage('active', { unlimited: true }) })).title).toBe('Unlimited data');
    expect(timeText(line(), now)).toBe('3 days left');
    expect(timeText(line({ usage: usage('active', { expiresAt: inDays(0.4) }) }), now)).toBe('Last day');
  });
  test('Home opens with the one in use', () => { expect(current([{ state: 'ready' }, { state: 'active' }, { state: 'expired' }])?.state).toBe('active'); expect(current([{ state: 'expired' }])).toBeUndefined(); });
  test('a little data left still shows one bar', () => { expect(barsFor(0.01, 5)).toBe(1); expect(barsFor(0, 5)).toBe(0); expect(barsFor(5, 5)).toBe(10); });
});

describe('phones', () => {
  const d = (model: string, support: Device['support'] = 'yes', brand = 'Apple') => ({ model, support, brand, note: null }) as Device, list = [d('iPhone X', 'no'), d('iPhone XS'), d('iPhone 15')];
  test('matches the right phone', () => {
    expect(findPhone(list, 'iPhone XS')?.model).toBe('iPhone XS'); expect(findPhone(list, 'iPhone 15 Pro')?.model).toBe('iPhone 15');
    expect(findPhone(list, 'iPhone 1')).toBeUndefined(); expect(findPhone(list, null)).toBeUndefined();
  });
  test('an iPhone sold in China is never a plain yes', () => { expect(answerFor(d('iPhone 15'), 'cn')).toBe('check'); expect(answerFor(d('iPhone 15'), 'np')).toBe('yes'); });
});

describe('filters', () => {
  const p = (id: string, x: Partial<Plan>) => ({ id, dataGb: 5, days: 30, price: { NPR: 100, USD: 100 }, voiceMin: null, topUp: true, has5g: true, hotspot: true, ...x }) as Plan;
  const list = [p('a', { price: { NPR: 300, USD: 300 } }), p('b', { hotspot: null, days: 7 }), p('c', { dataGb: null, price: { NPR: 200, USD: 200 } })], ids = (f = {}) => filterPlans(list, { ...noFilters, ...f }).map((x) => x.id).join('');
  test('cheapest first', () => expect(ids()).toBe('bca'));
  test('"not confirmed" never counts as yes', () => expect(ids({ hotspot: true })).toBe('ca'));
  test('size, days and order', () => { expect(ids({ data: 'unlimited' })).toBe('c'); expect(ids({ days: '15' })).toBe('ca'); expect(ids({ sort: 'data' })[0]).toBe('c'); expect(activeFilters({ ...noFilters, calls: true, days: '7' })).toBe(2); });
});

describe('time and trying again', () => {
  test('dates', () => { expect(ago(inDays(-1), now)).toBe('1 day ago'); expect(ago(inDays(0), now)).toBe('just now'); expect(daysLeft(inDays(-2), now)).toBe(0); });
  test('an answer that would be the same is not asked for again', () => { expect(again(0, new ApiError(404, 'not_found', ''))).toBe(false); expect(again(0, new ApiError(0, 'offline', ''))).toBe(true); expect(again(2, new Error())).toBe(false); });
  test('asks less often as time passes', () => { expect(pause(0)).toBeLessThan(pause(20)); expect(pause(20)).toBeLessThan(pause(100)); });
});

describe('links and versions', () => {
  test('a banner opens only a known screen', () => { expect(screenFor('/destinations/japan')).toEqual({ pathname: '/destinations/[slug]', params: { slug: 'japan' } }); for (const bad of ['https://elsewhere.example', '//elsewhere.example', '/account/delete', '/checkout/x', '/destinations/../x', '']) expect(screenFor(bad)).toBeNull(); });
  test('only a version older than the oldest supported one is stopped', () => { expect(tooOld('1.2.9', '1.10.0')).toBe(true); expect(tooOld('1.10.0', '1.10.0')).toBe(false); expect(tooOld('2.0.0', '1.10.0')).toBe(false); expect(tooOld(undefined, '1.0.0')).toBe(false); });
});
