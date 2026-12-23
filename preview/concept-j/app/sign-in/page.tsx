import type { Metadata } from 'next';
import { SignIn } from './form';
export const metadata: Metadata = { title: 'Sign in or sign up' };
/** /sign-in opens on Sign in, /sign-in?new=1 on Sign up, /sign-in?reset=1 on Forgot password. */
export default async function Page({ searchParams }: { searchParams: Promise<{ new?: string; reset?: string }> }) { const q = await searchParams, start = q.new ? 'new' : q.reset ? 'reset' : 'in'; return <SignIn key={start} start={start} />; }
