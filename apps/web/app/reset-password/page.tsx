import type { Metadata } from 'next';
import { NewPassword } from './form';
export const metadata: Metadata = { title: 'Choose a new password' };
/** The page behind the link in the reset email. */
export default function Page() { return <NewPassword />; }
