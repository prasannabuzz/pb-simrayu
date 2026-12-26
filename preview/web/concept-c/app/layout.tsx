import type { Metadata, Viewport } from 'next';
import { Footer, Header } from '@/components/chrome';
import { ToastProvider } from '@/components/kit';
import { TripProvider } from '@/components/trip';
import { StoreProvider } from '@/lib/store';
import './globals.css';

export const metadata: Metadata = { title: { default: 'SIMrayu: travel eSIMs from Nepal', template: '%s | SIMrayu' }, description: 'Put your stops on the map and get one eSIM for the whole trip, paid in rupees.', icons: { icon: '/concept-c/brand/simrayu-app-icon-light.svg' }, robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: '#cbecdc' };
export default function Layout({ children }: { children: React.ReactNode }) {
  // Browser extensions add attributes to these two tags before React loads; ignore those, not the content inside.
  return <html lang="en" suppressHydrationWarning><body suppressHydrationWarning><a href="#main" className="sr-only z-50 bg-white p-3 focus:not-sr-only focus:absolute">Skip to content</a><StoreProvider><ToastProvider><TripProvider><Header /><main id="main">{children}</main><Footer /></TripProvider></ToastProvider></StoreProvider></body></html>;
}
