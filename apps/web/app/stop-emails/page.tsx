import type { Metadata } from 'next';
import { StopEmails } from './stop';
export const metadata: Metadata = { title: 'Stop offers by email', robots: { index: false } };
export default function Page() { return <StopEmails />; }
