import type { Metadata } from 'next';
import { Invite } from './invite';
export const metadata: Metadata = { title: 'Invite friends' };
export default function Page() { return <Invite />; }
