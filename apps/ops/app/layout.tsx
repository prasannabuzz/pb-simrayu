import type { Metadata } from 'next';
import { connection } from 'next/server';
import { Shell } from '@/components/shell';
import './globals.css';
export const metadata: Metadata = { title: 'SIMrayu Operations', icons: { icon: '/brand/simrayu-app-icon-light.svg' }, robots: { index: false, follow: false } };
export default async function Layout({ children }: { children: React.ReactNode }) {
  await connection(); // The API's address is read when the page is asked for, not when it is built.
  return <html lang="en"><body><Shell apiUrl={(process.env.API_URL ?? 'http://localhost:4000').replace(/\/$/, '')}>{children}</Shell></body></html>;
}
