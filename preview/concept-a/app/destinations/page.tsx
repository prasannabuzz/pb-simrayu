import type { Metadata } from 'next';
import { Browse } from './browse';
export const metadata: Metadata = { title: 'Destinations' };
export default async function Page({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const { type } = await searchParams;
  const t = type === 'region' || type === 'global' ? type : 'country';
  return <Browse key={t} type={t} />;
}
