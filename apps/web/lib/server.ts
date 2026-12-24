import 'server-only';
import { connection } from 'next/server';
import { toPlace, toPlan, type ApiPlace, type ApiPlan, type Device, type Place, type Plan } from './plans';

/** The address browsers use. Read when a page is asked for, so one build works in every environment. */
export const apiUrl = () => (process.env.API_URL ?? 'http://localhost:4000').replace(/\/$/, '');
// The website's own server may have a shorter way to the API.
const inside = () => (process.env.API_INTERNAL_URL ?? apiUrl()).replace(/\/$/, '');

/** Reads public data, kept for a minute. Null means "not found". Anything else that goes wrong is thrown, and app/error.tsx explains it. */
async function read<T>(path: string, seconds = 60): Promise<T | null> {
  await connection(); // Never at build time: the API is not running then.
  const r = await fetch(`${inside()}/v1${path}`, { next: { revalidate: seconds } });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`The API answered ${r.status} for ${path}`);
  return r.json() as Promise<T>;
}
/** For the header, footer and menus. If the API is down, the help and policy pages must still open, so this gives an empty list. */
export async function getPlaces(): Promise<Place[]> {
  try { return ((await read<ApiPlace[]>('/destinations')) ?? []).map(toPlace); }
  catch (e) { if ((e as { digest?: string }).digest) throw e; console.error('Could not load destinations:', (e as Error).message); return []; }
}
export async function getPlace(slug: string): Promise<{ place: Place; plans: Plan[] } | null> {
  const d = await read<ApiPlace & { packages: ApiPlan[] }>(`/destinations/${encodeURIComponent(slug)}`);
  return d && { place: toPlace(d), plans: d.packages.map(toPlan) };
}
export async function getPlan(id: string): Promise<Plan | null> { const p = await read<ApiPlan>(`/packages/${encodeURIComponent(id)}`); return p && toPlan(p); }
export const getDevices = async () => (await read<Device[]>('/devices', 3600)) ?? [];
