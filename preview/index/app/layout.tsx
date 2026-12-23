import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = { title: 'SIMrayu website designs', description: 'The ten website designs made for SIMrayu.', icons: { icon: '/brand/simrayu-app-icon-pine.svg' }, robots: { index: false, follow: false } };
export default function Layout({ children }: { children: React.ReactNode }) { return <html lang="en"><body>{children}</body></html>; }
