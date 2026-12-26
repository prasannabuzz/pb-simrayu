import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { keepOrder, useKeys } from '@/lib/keys';
import { usePrefs } from '@/lib/prefs';
import { E1, called, me, order, world } from './fake';
import { ALL, PLAN, browser, open, press, saved, see, signIn, type } from './help';

test('the eSIM page never asks for the code', async () => { world.mine = [order()]; await signIn(); await open(`/esims/${E1}`); await see('Ready to install'); expect(screen.queryByText(/SECRET-CODE/)).toBeNull(); expect(called('GET', /SR-WEB1\/esims$/)).toHaveLength(0); });
test('the code is asked for only at the install step, and is never saved', async () => {
  world.mine = [order()]; await signIn(); await open(`/esims/${E1}/install`); await see('Is this the phone you’ll travel with?');
  for (let i = 0; i < 3; i++) { expect(called('GET', /SR-WEB1\/esims$/)).toHaveLength(0); await press('Continue'); }
  await see('It will not install anything.'); expect(screen.queryByText(/SECRET-CODE/)).toBeNull();
  await press('Install on this phone'); expect(browser).not.toHaveBeenCalled();
  await press('Enter it by hand'); await see(/SECRET-CODE/); expect(await saved()).not.toContain('SECRET-CODE');
});
test('a supplier that doesn’t answer is not shown as a figure', async () => { world.mine = [order()]; world.usage = 503; await signIn(); await open(`/esims/${E1}`); await waitFor(() => screen.getByText('The supplier didn’t answer. Your phone’s settings show the data used too.'), { timeout: 8000 }); }, 15_000);
test('a guest’s order more than a day old needs the emailed code before the install page', async () => {
  world.guests = [{ order: order({ number: 'SR-OLD1' }), full: [], follow: ['W1'] }]; await keepOrder('SR-OLD1', { full: 'LAPSED', follow: 'W1' });
  await open('/esims/SR-OLD1/install'); await see('Check that it’s you'); await press('Email me a code'); await see('6-digit code');
  await type('6-digit code', '123456'); await press('Continue'); await see('Is this the phone you’ll travel with?'); expect(useKeys.getState().orders['SR-OLD1']?.full).toBe('F2');
});
test('an old version of the app asks for an update and does nothing else', async () => { world.oldest = '99.0.0'; await open('/'); await see('Please update SIMrayu'); expect(screen.queryByText('Popular from Nepal')).toBeNull(); });
test('a notice can be closed for good', async () => {
  world.notices = [{ id: 'n1', title: 'Payments are slow today', body: 'We’re on it.' }]; await open('/'); await see('Payments are slow today');
  await fireEvent.press(screen.getByLabelText('Close: Payments are slow today')); await waitFor(() => expect(screen.queryByText('Payments are slow today')).toBeNull(), ALL); expect(usePrefs.getState().closed).toContain('n1');
});
test('fields never set an empty line height, which hides typed text on Android', async () => {
  await open(PLAN); await see('Pay with a test payment');
  for (const name of ['Name', 'Email', 'Phone']) { const style = StyleSheet.flatten(screen.getByLabelText(name).props.style); expect(style.fontSize).toBe(16); expect('lineHeight' in style).toBe(false); }
});
