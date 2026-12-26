import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Customer } from '@simrayu/shop';
import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';

/** `since` is when the token was made. `customer` is only what the server last told us. */
export interface SessionKey { token: string; since: number; customer: Customer }
/** `full` opens everything for a day, or for 30 minutes after an emailed code. `follow` shows progress for 90 days. */
export interface OrderKeys { full?: string; follow?: string }
interface Keys { ready: boolean; session: SessionKey | null; orders: Record<string, OrderKeys>; /** The server ended the session, so the next screen says why. */ ended: boolean }
/** The keys that open someone's account and orders. They live in the phone's secure storage, never leave this device, and are never logged. */
export const useKeys = create<Keys>(() => ({ ready: false, session: null, orders: {}, ended: false }));

const here = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
const SESSION = 'simrayu.session', LIST = 'simrayu.orders', one = (number: string) => `simrayu.order.${number}`, INSTALLED = 'simrayu-installed-here', MOST = 30;
let last: Promise<unknown> = Promise.resolve();
/** One at a time and in order. If the phone refuses to store a key, it still works until the app closes. */
const store = (job: () => Promise<unknown>) => { last = last.then(job).catch(() => {}); return last; };
const put = (name: string, value: unknown) => SecureStore.setItemAsync(name, JSON.stringify(value), here);
const get = async <T,>(name: string): Promise<T | null> => { try { return JSON.parse((await SecureStore.getItemAsync(name, here)) ?? 'null') as T | null; } catch { return null; } };
const wipe = async () => { const list = (await get<string[]>(LIST)) ?? []; await Promise.all([SESSION, LIST, ...list.map(one)].map((n) => SecureStore.deleteItemAsync(n, here))); };

export async function loadKeys() {
  let session: SessionKey | null = null; const orders: Record<string, OrderKeys> = {};
  try {
    // An iPhone keeps its keychain when an app is removed. A new install must not find the last owner signed in.
    if (!(await AsyncStorage.getItem(INSTALLED))) { await wipe(); await AsyncStorage.setItem(INSTALLED, '1'); }
    session = await get<SessionKey>(SESSION);
    for (const n of (await get<string[]>(LIST)) ?? []) { const k = await get<OrderKeys>(one(n)); if (k) orders[n] = k; }
  } catch { /* storage is locked or broken: start signed out */ }
  useKeys.setState({ ready: true, session, orders });
}
export function keepSession(session: SessionKey) { useKeys.setState({ session, ended: false }); return store(() => put(SESSION, session)); }
export function keepOrder(number: string, keys: OrderKeys) {
  const now = useKeys.getState().orders, mine = { ...now[number], ...keys }, { [number]: _, ...rest } = now, all = [...Object.entries(rest), [number, mine] as const], old = all.slice(0, -MOST).map(([n]) => n), orders = Object.fromEntries(all.slice(-MOST));
  useKeys.setState({ orders });
  return store(async () => { await put(one(number), mine); await put(LIST, Object.keys(orders)); for (const n of old) await SecureStore.deleteItemAsync(one(n), here); });
}
export function dropOrder(number: string) {
  const { [number]: gone, ...orders } = useKeys.getState().orders; if (!gone) return;
  useKeys.setState({ orders }); void store(async () => { await SecureStore.deleteItemAsync(one(number), here); await put(LIST, Object.keys(orders)); });
}
/** Signing out: the next person with this phone finds nothing. */
export function forgetKeys(ended = false) { useKeys.setState({ session: null, orders: {}, ended }); return store(wipe); }
