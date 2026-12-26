import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { renderRouter } from 'expo-router/testing-library';
import { usePrefs } from '@/lib/prefs';
import { customer, useSample } from '@/sample/server';

const open = async (url: string, signedIn = false) => { await act(async () => { usePrefs.setState({ seenIntro: true, currency: 'NPR' }); useSample.getState().set({ customer: signedIn ? customer : null }); }); await renderRouter('./app', { initialUrl: url }); };
const see = (text: string | RegExp) => waitFor(() => expect(screen.getAllByText(text).length).toBeGreaterThan(0), { timeout: 4000 });
beforeEach(() => act(async () => useSample.getState().reset()));

test('the first visit can be skipped', async () => {
  usePrefs.setState({ seenIntro: false }); await renderRouter('./app', { initialUrl: '/onboarding' });
  await see('Find your plan'); await fireEvent.press(screen.getByText('Skip')); expect(usePrefs.getState().seenIntro).toBe(true);
});
test('every screen says the data is not real', async () => { await open('/plans/thailand-5gb-30d'); await see('5 GB'); expect(screen.getAllByLabelText(/Nothing here is real/).length).toBeGreaterThan(0); });
test('checkout asks for what is missing and places nothing', async () => {
  await open('/checkout/thailand-5gb-30d'); await see('Pay with Khalti'); const before = useSample.getState().orders.length;
  await fireEvent.press(screen.getByText('Pay with Khalti')); await see('Check your contact details above.'); expect(useSample.getState().orders).toHaveLength(before);
});
test('a guest is asked to sign in', async () => { await open('/orders/SR-DEMO1001'); await see('We can’t open that order here'); });
test('no connection says so and can be tried again', async () => {
  useSample.getState().set({ offline: true }); await open('/checkout/thailand-5gb-30d'); await waitFor(() => screen.getByText('Try again'), { timeout: 9000 });
  await act(async () => useSample.getState().set({ offline: false })); await fireEvent.press(screen.getByText('Try again')); await see('You will be charged');
}, 15_000);
test('the eSIM page never shows the code', async () => { await open('/esims/SR-DEMO1002-1', true); await see('Ready to install'); expect(screen.queryByText(/SAMPLE-CODE/)).toBeNull(); });
test('the code appears only at the install step, when asked for', async () => {
  await open('/esims/SR-DEMO1002-1/install', true); await see('Is this the phone you’ll travel with?');
  for (let i = 0; i < 3; i++) await fireEvent.press(screen.getAllByText('Continue').at(-1)!);
  await see('It will not install anything.'); expect(screen.queryByText(/SAMPLE-CODE/)).toBeNull();
  await fireEvent.press(screen.getByText('Enter it by hand')); await see(/SAMPLE-CODE/);
});
test('an eSIM that can’t be topped up has no Add data button', async () => { await open('/esims/SR-DEMO1006-1', true); await see('Expired'); expect(screen.queryByText('Add data')).toBeNull(); });
test('fields never set an empty line height, which hides typed text on Android', async () => {
  await open('/checkout/thailand-5gb-30d'); await see('Pay with Khalti');
  for (const name of ['Name', 'Email', 'Phone']) { const style = StyleSheet.flatten(screen.getByLabelText(name).props.style); expect(style.fontSize).toBe(16); expect('lineHeight' in style).toBe(false); }
});
