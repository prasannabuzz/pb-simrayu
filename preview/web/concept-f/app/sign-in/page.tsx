import type { Metadata } from 'next';
import { SignIn } from './form';
export const metadata: Metadata = { title: 'Sign in or sign up' };
/** /sign-in opens on Sign in, /sign-in?new=1 on Sign up. */
export default async function Page({ searchParams }: { searchParams: Promise<{ new?: string }> }) { const start = (await searchParams).new ? 'new' : 'in'; return <SignIn key={start} start={start} />; }
