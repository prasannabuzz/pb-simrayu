import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PlaceView } from '@/components/place';
import { getPlace } from '@/lib/server';
type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { return (await getPlace((await params).slug))?.seo ?? {}; }
export default async function Page({ params }: P) { const found = await getPlace((await params).slug); if (!found) notFound(); return <PlaceView key={found.place.slug} {...found} />; }
