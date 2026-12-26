import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useSample } from '@/sample/server';
import { useSaid } from '@/features/esims/queries';

/** Who is signed in. In M3 this reads the session kept in secure storage. */
export const useCustomer = () => useSample((s) => s.customer);
export const useMessages = () => useQuery({ queryKey: ['messages'], queryFn: api.messages });
/** Signing out removes everything private from the phone's memory. */
export function useSession() {
  const cache = useQueryClient(), forget = useSaid((s) => s.clear);
  return { signIn: async () => { await api.signIn(); await cache.resetQueries(); }, signOut: () => { api.signOut(); forget(); cache.clear(); } };
}
