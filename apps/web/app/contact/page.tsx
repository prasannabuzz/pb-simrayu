import type { Metadata } from 'next';
import { ContactForm } from './form';
export const metadata: Metadata = { title: 'Contact us' };
type Query = Promise<Record<'order' | 'ticket', string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v.slice(0, 40) : '');
/** `ticket` comes from the Reply button in our emails. */
export default async function Contact({ searchParams }: { searchParams: Query }) { const q = await searchParams; return <ContactForm order={one(q.order)} ticket={one(q.ticket)} />; }
