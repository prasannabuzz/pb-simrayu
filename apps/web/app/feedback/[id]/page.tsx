import type { Metadata } from 'next';
import { GiveFeedback } from './feedback';
export const metadata: Metadata = { title: 'How was your trip?', robots: { index: false } };
export default async function Page({ params }: { params: Promise<{ id: string }> }) { return <GiveFeedback number={(await params).id} />; }
