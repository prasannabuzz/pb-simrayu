import type { Metadata } from 'next';
import { Page as Wrap } from '@/components/chrome';
import { NoPlans } from '@/components/places';
import { firstStop } from '@/lib/plans';
import { getPlace, getPlaces } from '@/lib/server';
import { Sizes } from './sizes';
export const metadata: Metadata = { title: 'All sizes' };
export default async function Page({ searchParams }: { searchParams: Promise<{ place?: string }> }) {
  const asked = (await searchParams).place, places = await getPlaces(), slug = places.find((p) => p.slug === asked)?.slug ?? firstStop(places), found = slug ? await getPlace(slug) : null;
  return found ? <Sizes key={slug} start={{ slug, plans: found.plans }} /> : <Wrap><h1 className="text-4xl sm:text-5xl">All sizes</h1><NoPlans /></Wrap>;
}
