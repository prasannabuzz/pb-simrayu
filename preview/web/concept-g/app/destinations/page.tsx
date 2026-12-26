import type { Metadata } from 'next';
import { Crumbs } from '@/components/chrome';
import { PlacePanel } from '@/components/places';
export const metadata: Metadata = { title: 'eSIM store' };
export default async function Page({ searchParams }: { searchParams: Promise<{ type?: string }> }) { const { type } = await searchParams, k = type ?? 'popular'; return <div className="mx-auto max-w-[1320px] px-3 pt-8 pb-24 sm:px-6 sm:pt-10"><div className="mb-6 px-1 sm:px-4"><h1 className="text-4xl sm:text-6xl">eSIM store</h1><Crumbs items={[['Home', '/'], ['eSIM store']]} /></div><PlacePanel key={k} start={k} /></div>; }
