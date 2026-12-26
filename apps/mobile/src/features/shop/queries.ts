import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

const LONG = 10 * 60_000;
export const usePlaces = () => useQuery({ queryKey: ['places'], queryFn: api.places, staleTime: LONG });
export const usePlace = (slug: string | undefined) => usePlaces().data?.find((p) => p.slug === slug);
export const usePlans = (slug: string) => useQuery({ queryKey: ['plans', slug], queryFn: () => api.plans(slug), enabled: !!slug });
export const usePlan = (id: string) => useQuery({ queryKey: ['plan', id], queryFn: () => api.plan(id), enabled: !!id });
export const useFeatured = () => useQuery({ queryKey: ['featured'], queryFn: api.featured, staleTime: LONG });
export const useOffers = () => useQuery({ queryKey: ['offers'], queryFn: api.offers, staleTime: LONG });
