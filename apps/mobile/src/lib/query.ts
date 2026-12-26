import { QueryClient } from '@tanstack/react-query';
import { ApiError } from '@simrayu/shop';

/** Reading is tried again with growing waits, but not when the answer would be the same. */
export const again = (n: number, e: unknown) => n < 2 && !(e instanceof ApiError && e.status >= 400 && e.status < 500);
export const makeClient = () => new QueryClient({ defaultOptions: { queries: { staleTime: 60_000, retry: again, networkMode: 'always' }, mutations: { retry: false, networkMode: 'always' } } });
