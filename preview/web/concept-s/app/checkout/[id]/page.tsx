import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { planById } from '@simrayu/mock-data';
import { Checkout } from './checkout';
export const metadata: Metadata = { title: 'Checkout' };
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ topup?: string }> }) { const { id } = await params; if (!planById(id)) notFound(); return <Checkout id={id} topUpFor={(await searchParams).topup} />; }
