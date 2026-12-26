import type { Metadata, Viewport } from 'next';
import { Backdrop, Footer, Header, TabBar } from '@/components/chrome';
import { TripProvider } from '@/components/guide';
import { ToastProvider } from '@/components/kit';
import { apiUrl, getPlaces } from '@/lib/server';
import { StoreProvider } from '@/lib/store';
import { theme, pageColour } from '@/lib/theme';
import './globals.css';

export const metadata: Metadata = { title: { default: 'SIMrayu: travel eSIMs from Nepal', template: '%s | SIMrayu' }, description: 'Tell us your trip, get the right travel eSIM and pay in rupees.', icons: { icon: '/brand/simrayu-app-icon-light.svg' }, robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: pageColour, viewportFit: 'cover' };
export default async function Layout({ children }: { children: React.ReactNode }) {
  const places = await getPlaces();
  // Browser extensions add attributes to these two tags before React loads; ignore those, not the content inside.
  return <html lang="en" data-theme={theme} suppressHydrationWarning><body suppressHydrationWarning><a href="#main" className="sr-only z-50 bg-white p-3 focus:not-sr-only focus:absolute">Skip to content</a><StoreProvider apiUrl={apiUrl()} places={places}><ToastProvider><TripProvider><Backdrop><Header /><main id="main">{children}</main><Footer /></Backdrop><TabBar /></TripProvider></ToastProvider></StoreProvider></body></html>;
}
