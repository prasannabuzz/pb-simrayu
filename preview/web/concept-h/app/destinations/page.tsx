import type { Metadata } from 'next';
import { Places } from '@/components/places';
export const metadata: Metadata = { title: 'Destinations' };
export default async function Page({ searchParams }: { searchParams: Promise<{ type?: string }> }) { const { type } = await searchParams, s = type === 'region' || type === 'global' ? 'several' : type ?? 'all'; return <Places key={s} start={s} />; }
