import type { Metadata, Viewport } from 'next';
import { Footer, Header } from '@/components/chrome';
import { ToastProvider } from '@/components/kit';
import { StoreProvider } from '@/lib/store';
import './globals.css';

export const metadata: Metadata = { title: { default: 'SIMrayu: travel eSIMs from Nepal', template: '%s | SIMrayu' }, description: 'Buy a travel eSIM by answering a few messages, and pay in rupees.', icons: { icon: '/concept-e/brand/simrayu-app-icon-light.svg' }, robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: '#003522' };
export default function Layout({ children }: { children: React.ReactNode }) {
  // Browser extensions add attributes to these two tags before React loads; ignore those, not the content inside.
  return <html lang="en" suppressHydrationWarning><body suppressHydrationWarning><a href="#main" className="sr-only z-50 bg-white p-3 focus:not-sr-only focus:absolute">Skip to content</a><StoreProvider><ToastProvider><Header /><main id="main">{children}</main><Footer /></ToastProvider></StoreProvider></body></html>;
}
