import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { planById, plans } from '@simrayu/mock-data';
import { PlanView } from './view';
type P = { params: Promise<{ id: string }> };
export const generateStaticParams = () => plans.map(({ id }) => ({ id }));
export async function generateMetadata({ params }: P): Promise<Metadata> { const p = planById((await params).id); return p ? { title: `${p.name}, ${p.days} days` } : {}; }
export default async function Page({ params }: P) { const { id } = await params; if (!planById(id)) notFound(); return <PlanView id={id} />; }
