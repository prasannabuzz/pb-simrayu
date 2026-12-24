import type { Metadata } from 'next';
import { Pay } from './pay';
export const metadata: Metadata = { title: 'Pay' };
/** Two jobs: paying for an order that is still open, and the place payment pages send people back to. */
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { problem, ...rest } = await searchParams;
  return <Pay id={(await params).id} problem={!!problem} back={Object.fromEntries(Object.entries(rest).filter((e): e is [string, string] => typeof e[1] === 'string'))} />;
}
