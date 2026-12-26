import 'server-only';
import { connection } from 'next/server';
import { builtIn, type Faq, type Listed, type Words } from './content';
import type { Testimonial } from '@simrayu/shop';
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
  return ((await tryRead<ApiPlace[]>('/destinations')) ?? []).map(toPlace);
}
/** For pages that must open even when the API is down. Undefined means "could not ask"; null still means "not found". */
async function tryRead<T>(path: string): Promise<T | null | undefined> {
  try { return await read<T>(path); }
  catch (e) { if ((e as { digest?: string }).digest) throw e; console.error(`Could not load ${path}:`, (e as Error).message); return undefined; } // Next's own signals carry a digest.
}
// ── Text written in the CMS ──
export const getPosts = async (): Promise<Listed[]> => (await tryRead<Listed[]>('/content/blog')) ?? builtIn.posts;
export async function getPost(slug: string): Promise<Words | null> { const p = await tryRead<Words>(`/content/blog/${encodeURIComponent(slug)}`); return p === undefined ? builtIn.posts.find((x) => x.slug === slug) ?? null : p; }
export const getFaqs = async (): Promise<Faq[]> => (await tryRead<Words[]>('/content/faq'))?.map((f) => ({ q: f.title, a: f.body })) ?? builtIn.faqs;
/** A policy no lawyer has approved yet is only a draft, and its page says so. */
export async function getPolicy(slug: string): Promise<(Words & { state: 'approved' | 'draft' | 'unknown' }) | null> {
  const draft = builtIn.policies.find((p) => p.slug === slug);
  if (!draft) return null;
  const live = await tryRead<Words>(`/content/policy/${slug}`);
  // During an outage we don't know if a lawyer's text exists, so the draft must not stand in for it.
  if (live === undefined) return { ...draft, body: '', state: 'unknown' };
  return live ? { ...live, state: 'approved' } : { ...draft, state: 'draft' };
}
/** Empty until enough are published. Then the homepage leaves the section out. */
export const getTestimonials = async () => (await tryRead<Testimonial[]>('/testimonials')) ?? [];
export const getHome = async () => (await tryRead<Words>('/content/banner/home')) ?? builtIn.home;
export const getAbout = async () => (await tryRead<Words>('/content/page/about')) ?? builtIn.about;
export const getInstall = async () => (await tryRead<Words>('/content/guide/install')) ?? builtIn.install;
/** The search title and description, when staff wrote any. */
export const listing = (w: Listed | null) => (w ? { title: w.seoTitle, description: w.seoText || undefined } : {});
export async function getPlace(slug: string): Promise<{ place: Place; plans: Plan[]; seo: { title: string; description: string } } | null> {
  const d = await read<ApiPlace & { packages: ApiPlan[]; seoTitle: string | null; seoText: string | null }>(`/destinations/${encodeURIComponent(slug)}`);
  return d && { place: toPlace(d), plans: d.packages.map(toPlan), seo: { title: d.seoTitle ?? `${d.name} eSIM plans`, description: d.seoText ?? d.note } };
}
export async function getPlan(id: string): Promise<Plan | null> { const p = await read<ApiPlan>(`/packages/${encodeURIComponent(id)}`); return p && toPlan(p); }
export const getDevices = async () => (await read<Device[]>('/devices', 3600)) ?? [];
