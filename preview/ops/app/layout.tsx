import type { Metadata } from 'next';
import { Shell } from '@/components/shell';
import './globals.css';
export const metadata: Metadata = { title: 'Earlier Operations design, SIMrayu', icons: { icon: '/ops/brand/simrayu-app-icon-light.svg' }, robots: { index: false, follow: false } };
// Browser extensions add attributes to html and body before React loads; ignore those, not the content inside.
export default function Layout({ children }: { children: React.ReactNode }) { return <html lang="en" suppressHydrationWarning><body suppressHydrationWarning><Shell>{children}</Shell></body></html>; }
