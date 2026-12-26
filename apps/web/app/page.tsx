import type { Metadata } from 'next';
import { Home } from '@/components/home';
import { firstStop } from '@/lib/plans';
import { getDevices, getFaqs, getHome, getPlace, getPlaces, getTestimonials } from '@/lib/server';
// The headline is not a good search title, so without one of its own the page keeps the website's name.
export async function generateMetadata(): Promise<Metadata> { const w = await getHome(); return { ...(w.seoTitle !== w.title && { title: w.seoTitle }), description: w.seoText }; }
export default async function Page() {
  const slug = firstStop(await getPlaces());
  const [found, devices, words, faqs, reviews] = await Promise.all([slug ? getPlace(slug) : null, getDevices().catch(() => []), getHome(), getFaqs(), getTestimonials()]);
  return <Home start={found && { slug, plans: found.plans }} devices={devices} words={words} faqs={faqs} reviews={reviews} />;
}
