import type { Metadata } from 'next';
import { Friend } from './friend';
// Personal links do not belong in search results.
export const metadata: Metadata = { title: 'A discount from a friend', robots: { index: false } };
export default async function Page({ params }: { params: Promise<{ code: string }> }) { return <Friend code={(await params).code.slice(0, 40)} />; }
