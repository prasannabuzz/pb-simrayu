import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { api } from '@/lib/api';
import { useKeys } from '@/lib/keys';
import { usePrefs } from '@/lib/prefs';
import { E1, called, me, order, world } from './fake';
import { ALL, PLAN, browser, open, press, saved, secure, see, signIn, type, until } from './help';

test('the first visit can be skipped', async () => {
  usePrefs.setState({ seenIntro: false }); await renderRouter('./app', { initialUrl: '/onboarding' });
  await see('Find your plan'); await press('Skip'); expect(usePrefs.getState().seenIntro).toBe(true);
});
test('a test shop says so on every screen', async () => { await open('/plans/thailand-5gb-30d'); await see('5 GB'); await see(/Nothing is really sold/); });
test('checkout asks for what is missing and places nothing', async () => {
  await open(PLAN); await see('Pay with a test payment'); await press('Pay with a test payment'); await see('Check your contact details above.');
  expect(called('POST', /^\/orders$/)).toHaveLength(0);
});
test('a way to pay that the app can’t open yet is not offered', async () => { await open(PLAN); await see('Test payment'); expect(screen.queryByText('eSewa')).toBeNull(); });
test('a guest buys: the keys go to secure storage, and the payment opens in the browser', async () => {
  await open(PLAN); await see('Pay with a test payment');
  await type('Name', me.name); await type('Email', me.email); await type('Phone', me.phone);
  for (const box of screen.getAllByRole('checkbox')) await fireEvent.press(box);
  await press('Pay with a test payment'); await waitFor(() => expect(browser).toHaveBeenCalledWith('http://localhost:3000/pay/r'), ALL);
  const [placed] = called('POST', /^\/orders$/); expect(placed!.headers['idempotency-key']).toMatch(/^[0-9a-f-]{36}$/); expect(placed!.headers['x-client']).toBe('app');
  expect(useKeys.getState().orders['SR-APP1']).toEqual({ full: 'F1', follow: 'W1' });
  expect(secure.get('simrayu.order.SR-APP1')).toContain('F1');
  expect(await saved()).not.toMatch(/"F1"|"W1"/);
  await see('This order is waiting for payment');
});
test('someone without a key can’t open an order', async () => { world.mine = [order()]; await open('/orders/SR-WEB1'); await see('We can’t open that order here'); });
test('an order made on the website appears in the app after signing in', async () => {
  world.mine = [order()]; await open('/sign-in'); await see('Email');
  await type('Email', me.email); await type('Password', 'wrong-password'); await fireEvent.press(screen.getByRole('button', { name: 'Sign in' })); await see('That email and password don’t match.');
  await type('Password', 'right-password'); await fireEvent.press(screen.getByRole('button', { name: 'Sign in' })); await waitFor(() => expect(useKeys.getState().session?.token).toBe('T1'), ALL);
  expect((await api.orders()).map((o) => o.number)).toEqual(['SR-WEB1']); expect((await api.esims()).map((e) => e.id)).toEqual([E1]);
});
test('the lists mark test orders, and never ask for a code', async () => { world.mine = [order()]; await signIn(); await open('/orders'); await see(/SR-WEB1/); await see('Test'); expect(called('GET', /\/esims$/).filter((c) => c.path !== '/esims')).toHaveLength(0); });
test('a session the server has ended signs this phone out and says why', async () => {
  world.mine = [order()]; await signIn(); world.token = 'T2'; await open('/orders'); await see('You’ve been signed out'); expect(useKeys.getState().session).toBeNull();
});
test('signing out leaves nothing private on the phone', async () => {
  world.mine = [order()]; await signIn(); await open('/orders'); await see(/SR-WEB1/); await until(async () => (await saved()).includes('SR-WEB1'));
  await act(async () => { await api.signOut(); }); await until(async () => !(await saved()).includes('SR-WEB1'));
  expect(secure.size).toBe(0); expect(called('POST', /logout/)).toHaveLength(1); await see('Sign in to see your orders');
});
test('the lists open without a connection, from what was saved', async () => {
  const { stage, package: p, ...rest } = order(); await signIn();
  await AsyncStorage.setItem('simrayu-saved-orders', JSON.stringify({ at: Date.now() - 60_000, data: [{ ...rest, stage, package: p }] })); world.offline = true;
  await open('/orders'); await see(/SR-WEB1/); await waitFor(() => screen.getByText('Showing what we had last'), { timeout: 12_000 });
}, 20_000);
test('no connection says so and can be tried again', async () => {
  world.offline = true; await open(PLAN); await waitFor(() => screen.getByText('Try again'), { timeout: 12_000 });
  world.offline = false; await press('Try again'); await see('You will be charged');
}, 20_000);
