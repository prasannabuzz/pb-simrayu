import type { Metadata } from 'next';
import { destinationBySlug } from '@simrayu/mock-data';
import { Sizes } from './sizes';
export const metadata: Metadata = { title: 'All sizes' };
export default async function Page({ searchParams }: { searchParams: Promise<{ place?: string }> }) { const { place } = await searchParams; return <Sizes start={place && destinationBySlug(place) ? place : 'thailand'} />; }
