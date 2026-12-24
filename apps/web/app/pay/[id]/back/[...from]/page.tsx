import type { Metadata } from 'next';
import { Pay } from '../../pay';
export const metadata: Metadata = { title: 'Checking your payment' };
/** Where payment companies send people back to: /pay/<order>/back/<method>/<reference>, with a key at the end when they pressed cancel. Whatever the company adds to the address is ignored. */
export default async function Page({ params }: { params: Promise<{ id: string; from: string[] }> }) {
  const { id, from: [method = '', reference = '', cancel] } = await params;
  return <Pay id={id} problem={false} back={{ method, reference, ...(cancel && { cancel }) }} />;
}
