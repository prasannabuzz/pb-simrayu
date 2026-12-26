import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { destinationBySlug, destinations } from '@simrayu/mock-data';
import { DestinationView } from './view';
type P = { params: Promise<{ slug: string }> };
export const generateStaticParams = () => destinations.map(({ slug }) => ({ slug }));
export async function generateMetadata({ params }: P): Promise<Metadata> { const d = destinationBySlug((await params).slug); return d ? { title: `${d.name} eSIM plans`, description: d.note } : {}; }
export default async function Page({ params }: P) { const { slug } = await params; if (!destinationBySlug(slug)) notFound(); return <DestinationView slug={slug} />; }
