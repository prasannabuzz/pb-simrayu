import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PlaceView } from '@/components/place';
import { getPlace } from '@/lib/server';
type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { const d = (await getPlace((await params).slug))?.place; return d ? { title: `${d.name} eSIM plans`, description: d.note } : {}; }
export default async function Page({ params }: P) { const found = await getPlace((await params).slug); if (!found) notFound(); return <PlaceView key={found.place.slug} {...found} />; }
