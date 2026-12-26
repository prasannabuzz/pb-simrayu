import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { api } from '@/lib/api';
import { stateOf } from './status';

/** Answers to "Did it install?". Only the eSIM's own reference is kept, never a code. */
export const useSaid = create<{ ids: string[]; say: (id: string, yes: boolean) => void; clear: () => void }>()(persist((set) => ({ ids: [], say: (id, yes) => set((s) => ({ ids: [...s.ids.filter((x) => x !== id), ...(yes ? [id] : [])] })), clear: () => set({ ids: [] }) }), { name: 'simrayu-installed', storage: createJSONStorage(() => AsyncStorage) }));
export function useEsims() {
  const ids = useSaid((s) => s.ids), q = useQuery({ queryKey: ['esims'], queryFn: api.esims, staleTime: 30_000, refetchInterval: ({ state }) => (state.data?.some((e) => e.stage === 'preparing') ? 2000 : false) });
  const list = useMemo(() => q.data?.map((e) => ({ ...e, state: stateOf(e, ids.includes(e.id)) })), [q.data, ids]);
  return { ...q, list };
}
export type EsimView = NonNullable<ReturnType<typeof useEsims>['list']>[number];
/** The private codes: asked for only by the install screen, and forgotten as soon as it closes. */
export const useCodes = (id: string, on: boolean) => useQuery({ queryKey: ['codes', id], queryFn: () => api.codes(id), enabled: on, gcTime: 0, staleTime: Infinity });
