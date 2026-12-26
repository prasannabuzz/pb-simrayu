import AsyncStorage from '@react-native-async-storage/async-storage';
import type { QueryClient } from '@tanstack/react-query';
import { useKeys } from './keys';

const DAY = 86_400_000;
/** Lists kept for reading without a connection, and for how long. Never a code, a key, a name or an email. */
const SHARED = { places: 7 * DAY, featured: 7 * DAY, offers: DAY, faqs: 30 * DAY, devices: 30 * DAY }, PRIVATE = { orders: 90 * DAY, esims: 90 * DAY };
const LIFE: Record<string, number> = { ...SHARED, ...PRIVATE }, name = (k: string) => `simrayu-saved-${k}`;
/** Everything that belongs to one person. */
const OWNED = new Set(['orders', 'order', 'esims', 'usage', 'codes', 'top-ups', 'friends', 'quote']);
export const isPrivate = (q: { queryKey: readonly unknown[] }) => OWNED.has(String(q.queryKey[0]));

export async function restore(client: QueryClient) {
  const { session, orders } = useKeys.getState(), someone = !!session || Object.keys(orders).length > 0;
  try {
    for (const [k, text] of await AsyncStorage.multiGet(Object.keys(LIFE).map(name))) {
      const key = k.slice(name('').length); if (!text || (key in PRIVATE && !someone)) continue;
      const { at, data } = JSON.parse(text) as { at: number; data: unknown };
      if (Date.now() - at < LIFE[key]!) client.setQueryData([key], data, { updatedAt: at });
    }
  } catch { /* nothing saved, or it can't be read: the server is asked */ }
}
export const keepSaving = (client: QueryClient) => client.getQueryCache().subscribe((e) => {
  const key = String(e.query.queryKey[0]);
  if (e.type === 'updated' && e.action.type === 'success' && !e.action.manual && key in LIFE) void AsyncStorage.setItem(name(key), JSON.stringify({ at: Date.now(), data: e.query.state.data })).catch(() => {});
});
export const forgetSaved = () => AsyncStorage.multiRemove(Object.keys(PRIVATE).map(name)).catch(() => {});
