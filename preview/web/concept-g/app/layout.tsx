import type { Metadata, Viewport } from 'next';
import { Backdrop, Footer, Header } from '@/components/chrome';
import { ToastProvider } from '@/components/kit';
import { StoreProvider } from '@/lib/store';
import './globals.css';

export const metadata: Metadata = { title: { default: 'SIMrayu: travel eSIMs from Nepal', template: '%s | SIMrayu' }, description: 'Travel eSIMs for one country, a region or the world, paid in rupees.', icons: { icon: '/concept-g/brand/simrayu-app-icon-light.svg' }, robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: '#eef8f2' };
export default function Layout({ children }: { children: React.ReactNode }) {
  // Browser extensions add attributes to these two tags before React loads; ignore those, not the content inside.
  return <html lang="en" suppressHydrationWarning><body suppressHydrationWarning><a href="#main" className="sr-only z-50 bg-white p-3 focus:not-sr-only focus:absolute">Skip to content</a><StoreProvider><ToastProvider><Backdrop><Header /><main id="main">{children}</main></Backdrop><Footer /></ToastProvider></StoreProvider></body></html>;
}
