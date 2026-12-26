import type { Metadata } from 'next';
import { Places } from './places';
export const metadata: Metadata = { title: 'Places' };
export default function Page() { return <Places />; }
