import type { Metadata } from 'next';
import { Page as Wrap } from '@/components/chrome';
import { Browse } from '@/components/places';
export const metadata: Metadata = { title: 'Destinations' };
export default async function Page({ searchParams }: { searchParams: Promise<{ type?: string }> }) { const k = (await searchParams).type ?? 'popular'; return <Wrap><h1 className="text-5xl leading-none sm:text-6xl">Where to?</h1><p className="mt-3 text-lg text-stone">Choose one country, or one eSIM that crosses borders with you.</p><Browse key={k} start={k} /></Wrap>; }
