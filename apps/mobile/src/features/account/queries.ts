import { useQuery, type QueryClient } from '@tanstack/react-query';
import { useSaid } from '@/features/esims/queries';
import { api } from '@/lib/api';
import { useKeys } from '@/lib/keys';
import { usePrefs } from '@/lib/prefs';
import { forgetSaved, isPrivate } from '@/lib/saved';

export const useCustomer = () => useKeys((s) => s.session?.customer ?? null);
export const useConfig = () => useQuery({ queryKey: ['config'], queryFn: api.config, staleTime: 60 * 60_000 });
const adopt = () => { const c = useKeys.getState().session?.customer.currency; if (c) usePrefs.getState().setCurrency(c); };
/** Whoever signs in or out, and however it happens, the last person's answers go. The currency follows the account. */
export const watchSession = (client: QueryClient) => useKeys.subscribe((s, was) => {
  if (!was.ready) return;
  if (s.session?.customer.currency !== was.session?.customer.currency) adopt();
  if (!!s.session === !!was.session) return;
  if (!s.session) { useSaid.getState().clear(); void forgetSaved(); }
  void client.resetQueries({ predicate: isPrivate });
});
