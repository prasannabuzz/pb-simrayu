import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PlaceView } from '@/components/place';
import { getPlace, getPlan } from '@/lib/server';
type P = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { const p = await getPlan((await params).id); return p ? { title: `${p.name}, ${p.days} days` } : {}; }
export default async function Page({ params }: P) {
  const plan = await getPlan((await params).id), found = plan && (await getPlace(plan.place.slug));
  if (!found) notFound();
  return <PlaceView key={plan.id} {...found} planId={plan.id} />;
}
