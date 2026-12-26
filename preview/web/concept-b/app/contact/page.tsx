import type { Metadata } from 'next';
import { ContactForm } from './form';
export const metadata: Metadata = { title: 'Contact us' };
export default async function Contact({ searchParams }: { searchParams: Promise<{ order?: string }> }) { return <ContactForm order={(await searchParams).order ?? ''} />; }
