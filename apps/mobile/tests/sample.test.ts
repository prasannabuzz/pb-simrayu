import { api } from '@/lib/api';
import { stageOf, useSample } from '@/sample/server';

const form = { name: 'Sample', email: 'sample@example.com', phone: '9800000000' };
beforeEach(() => useSample.getState().reset());
describe('the pretend server keeps the API’s rules', () => {
  test('one key gives one order', async () => {
    const q = await api.quote('thailand-5gb-30d', 'USD'), a = await api.order(q.id, form, 'k1'), b = await api.order(q.id, form, 'k1');
    expect(a.number).toBe(b.number); expect(q.currency).toBe('NPR'); expect(q.display.currency).toBe('USD');
    expect((await api.orders()).filter((o) => o.number === a.number)).toHaveLength(1);
  });
  test('an old price is refused', async () => {
    const q = await api.quote('thailand-5gb-30d', 'NPR'), s = useSample.getState();
    s.set({ quotes: { [q.id]: { ...s.quotes[q.id]!, quote: { ...q, expiresAt: new Date(0).toISOString() } } } });
    await expect(api.order(q.id, form, 'k2')).rejects.toMatchObject({ code: 'quote_expired' });
  });
  test('a wrong code is refused and a right one lowers the price', async () => {
    await expect(api.quote('thailand-5gb-30d', 'NPR', 'NOPE')).rejects.toMatchObject({ code: 'bad_coupon' });
    const q = await api.quote('thailand-5gb-30d', 'NPR', 'firsttrip'); expect(q.totalMinor).toBe(q.subtotalMinor - q.discountMinor); expect(q.discountMinor).toBeGreaterThan(0);
  });
  test('coming back from the payment page is not proof of payment', () => {
    expect(stageOf({ pay: 'open', paidAt: 0 })).toBe('awaiting_payment'); expect(stageOf({ pay: 'checking', paidAt: 0 })).toBe('checking_payment');
    expect(stageOf({ pay: 'submitted', paidAt: 0 })).toBe('checking_payment'); expect(stageOf({ pay: 'cancelled', paidAt: 0 })).toBe('payment_not_completed');
    expect(stageOf({ pay: 'paid', paidAt: 1000 }, 1000)).toBe('checking_payment'); expect(stageOf({ pay: 'paid', paidAt: 0 }, 99_999)).toBe('ready');
  });
  test('a guest never sees the customer’s orders', async () => {
    expect(await api.orders()).toHaveLength(0); await expect(api.oneOrder('SR-DEMO1001')).rejects.toMatchObject({ status: 404 }); await expect(api.codes('SR-DEMO1002-1')).rejects.toMatchObject({ status: 404 });
    await api.signIn(); expect((await api.orders()).length).toBeGreaterThan(5); api.signOut(); expect(await api.orders()).toHaveLength(0);
  });
  test('lists never carry a code, and every sample is marked as a sample', async () => {
    await api.signIn(); const lists = JSON.stringify([await api.esims(), await api.orders(), await api.oneOrder('SR-DEMO1002')]);
    expect(lists).not.toMatch(/LPA:|activationCode|iccid/i);
    for (const e of await api.esims()) expect(e.environment).toBe('mock');
    expect((await api.codes('SR-DEMO1002-1')).installation?.activationCode).toMatch(/sample\.invalid.*DOES-NOT-INSTALL/);
  });
  test('added data goes to the same eSIM', async () => {
    await api.signIn(); const q = await api.quote('india-3gb-15d', 'NPR', '', 'SR-DEMO1004'), { number } = await api.order(q.id, form, 'k3'), n = (await api.esims()).length;
    api.pretend(number, 'paid'); useSample.getState().set({ orders: useSample.getState().orders.map((o) => (o.number === number ? { ...o, paidAt: 0 } : o)) });
    const list = await api.esims(); expect(list).toHaveLength(n); expect(list.find((e) => e.order === 'SR-DEMO1004')?.usage).toMatchObject({ status: 'active', remainingMb: 3072 });
  });
});
