import type { Metadata } from 'next';
import { NewPassword } from './form';
export const metadata: Metadata = { title: 'Choose a new password' };
/** The page behind the link in the reset email. ?expired=1 shows what an old or used link looks like. The live site decides that itself, from the link. */
export default async function Page({ searchParams }: { searchParams: Promise<{ expired?: string }> }) { return <NewPassword expired={!!(await searchParams).expired} />; }
