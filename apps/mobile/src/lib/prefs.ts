import AsyncStorage from '@react-native-async-storage/async-storage';
import { formatMoney, type Currency, type Price, type Trip } from '@simrayu/shop';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

interface Prefs {
  currency: Currency; seenIntro: boolean; recent: string[]; trip: Trip;
  setCurrency: (c: Currency) => void; setSeenIntro: (v: boolean) => void; visited: (slug: string) => void; setTrip: (t: Partial<Trip>) => void;
}
/** Choices kept on this phone. Nothing private, and never a copy of what the API holds. */
export const usePrefs = create<Prefs>()(persist((set) => ({
  currency: 'NPR', seenIntro: false, recent: [], trip: { slug: 'thailand', days: 7, use: 'light' },
  setCurrency: (currency) => set({ currency }), setSeenIntro: (seenIntro) => set({ seenIntro }),
  visited: (slug) => set((p) => ({ recent: [slug, ...p.recent.filter((x) => x !== slug)].slice(0, 6) })), setTrip: (t) => set((p) => ({ trip: { ...p.trip, ...t } })),
}), { name: 'simrayu-prefs', version: 1, storage: createJSONStorage(() => AsyncStorage) }));
export const useMoney = () => { const c = usePrefs((p) => p.currency); return (p: Price) => formatMoney(p[c], c); };
