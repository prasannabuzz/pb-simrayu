import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQueries, useQuery } from '@tanstack/react-query';
import type { EsimLine } from '@simrayu/shop';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { api } from '@/lib/api';
import { stateOf, type State } from './status';

/** Answers to "Did it install?". Only the eSIM's own reference is kept, never a code. */
export const useSaid = create<{ ids: string[]; say: (id: string, yes: boolean) => void; clear: () => void }>()(persist((set) => ({ ids: [], say: (id, yes) => set((s) => ({ ids: [...s.ids.filter((x) => x !== id), ...(yes ? [id] : [])] })), clear: () => set({ ids: [] }) }), { name: 'simrayu-installed', storage: createJSONStorage(() => AsyncStorage) }));

/** `ref` is what a screen is opened with: the eSIM's own reference, or its order number while it has none we may see. */
export type EsimView = EsimLine & { ref: string; state: State };
const FRESH = 10 * 60_000, MOST = 10;
/** The list holds only the last figure our server had. The supplier is asked about the eSIMs that can still change, and never about more than ten. */
export function useEsims() {
  const said = useSaid((s) => s.ids), q = useQuery({ queryKey: ['esims'], queryFn: api.esims, staleTime: 30_000, refetchInterval: ({ state }) => (state.data?.some((e) => e.stage === 'preparing') ? 5000 : false) });
  const live = (q.data ?? []).filter((e) => e.id && e.stage === 'ready' && stateOf(e, false) !== 'expired').slice(0, MOST);
  const asked = useQueries({ queries: live.map((e) => ({ queryKey: ['usage', e.order, e.id], queryFn: () => api.usage(e.order, e.id!), staleTime: FRESH, retry: 1 })) });
  const list = q.data?.map((e): EsimView => {
    const mine = asked[live.indexOf(e)], usage = mine?.data ?? e.usage;
    return { ...e, usage, ref: e.id ?? e.order, state: !e.id && e.stage === 'ready' ? 'locked' : !usage && mine?.isPending ? 'checking' : stateOf({ stage: e.stage, usage }, !!e.id && said.includes(e.id)) };
  });
  const refetch = () => { void q.refetch(); asked.forEach((a) => void a.refetch()); };
  return { list, data: q.data, isError: q.isError, isPending: q.isPending, isRefetching: q.isRefetching, refetch };
}
/** Opened with an order number too, which may have got its own reference since. */
export const findEsim = (list: EsimView[] | undefined, ref: string) => list?.find((e) => e.ref === ref) ?? list?.find((e) => e.order === ref);
/** The private codes: asked for only by the install screen, and forgotten as soon as it closes. */
export const useCodes = (order: string, id: string) => useQuery({ queryKey: ['codes', order, id], queryFn: () => api.codes(order, id), gcTime: 0, staleTime: Infinity });
