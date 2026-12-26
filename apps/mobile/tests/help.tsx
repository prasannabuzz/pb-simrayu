import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { Linking } from 'react-native';
import { forgetKeys, keepSession } from '@/lib/keys';
import { usePrefs } from '@/lib/prefs';
import { me, reset, world } from './fake';

export const PLAN = '/checkout/thailand-5gb-30d', ALL = { timeout: 20_000 }; // GitHub's computers can be many times slower than ours. Waiting ends as soon as the text appears.
export const see = (text: string | RegExp) => waitFor(() => expect(screen.getAllByText(text).length).toBeGreaterThan(0), ALL);
export const press = async (text: string) => { await fireEvent.press(screen.getAllByText(text).at(-1)!); };
export const type = async (label: string, text: string) => { await fireEvent.changeText(screen.getByLabelText(label), text); };
export const signIn = () => keepSession({ token: world.token, since: Date.now(), customer: me });
export const open = async (url: string) => { await act(async () => { usePrefs.setState({ seenIntro: true, currency: 'NPR', closed: [] }); }); await renderRouter('./app', { initialUrl: url }); };
export const saved = async () => JSON.stringify(await AsyncStorage.multiGet([...(await AsyncStorage.getAllKeys())]));
/** Waits for something outside the screen, such as storage. */
export const until = async (yes: () => Promise<boolean>) => { for (let i = 0; i < 50; i++) { if (await yes()) return; await act(async () => { await new Promise((r) => setTimeout(r, 100)); }); } throw new Error('It never happened'); };
export const secure = (jest.requireMock('expo-secure-store') as { kept: Map<string, string> }).kept;
/** The phone’s browser. No test may open a real one. */
export let browser: jest.SpyInstance;
beforeEach(async () => { reset(); await AsyncStorage.clear(); await AsyncStorage.setItem('simrayu-installed-here', '1'); await act(async () => { await forgetKeys(); }); browser = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined as never); });
afterEach(() => browser.mockRestore());
