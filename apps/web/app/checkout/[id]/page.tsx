import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getPlan } from '@/lib/server';
import { Checkout } from './checkout';
export const metadata: Metadata = { title: 'Checkout' };
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ topup?: string }> }) {
  const { id } = await params, { topup } = await searchParams;
  // Top-ups are sold only for one eSIM, so they have no public page. Their details come with the quote.
  const plan = topup ? null : await getPlan(id);
  if (!topup && !plan) notFound();
  return <Checkout id={id} plan={plan} topUpFor={topup} />;
}
