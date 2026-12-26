import Constants from 'expo-constants';
import * as Phone from 'expo-device';
import { Platform } from 'react-native';

/** While developing: the computer that runs the app, as this phone sees it. */
const computer = () => (Phone.isDevice ? Constants.expoConfig?.hostUri?.split(':')[0] : Platform.OS === 'android' ? '10.0.2.2' : null) || 'localhost';
const at = (set: string | undefined, port: number) => (set || (__DEV__ ? `http://${computer()}:${port}` : '')).replace(/\/+$/, '');
const extra = (Constants.expoConfig?.extra ?? {}) as { apiUrl?: string; webUrl?: string };
/** Set when the app came through the emulator's link to this computer. The app server passes requests for the API on (metro.config.js), because Android 17 blocks the direct way. */
const link = __DEV__ && Platform.OS === 'android' ? /^(localhost|127\.0\.0\.1):\d+$/.exec(Constants.expoConfig?.hostUri ?? '')?.[0] : undefined;
/** On the Wi-Fi, a real phone goes through `npm run phone` (scripts/phone.mjs), which has the website and the API at one address. */
const gate = Phone.isDevice && !link ? 3080 : undefined;
export const apiUrl = at(extra.apiUrl || (link && `http://${link}`), gate ?? 4000), webUrl = at(extra.webUrl, gate ?? 3000);
if (!__DEV__ && !apiUrl.startsWith('https://')) throw new Error('Build the app with SIMRAYU_API_URL set to an https address');
export const appVersion = Constants.expoConfig?.version;
/** A shop on somebody's computer. Its plans are samples and nothing is really sold. */
export const testShop = !apiUrl.startsWith('https://');
/** The local API calls itself "localhost", which on a phone means the phone. Its pages are at the address the app already uses for it. */
export const reachable = (url: string) => (__DEV__ && testShop ? url.replace(/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(?=\/v1\/)/, apiUrl) : url);
