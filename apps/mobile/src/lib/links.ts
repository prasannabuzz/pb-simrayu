import type { Href } from 'expo-router';
import { Linking } from 'react-native';
import { webUrl } from './config';

const screens: [RegExp, (part: string) => Href][] = [
  [/^\/$/, () => '/'], [/^\/destinations$/, () => '/explore'], [/^\/destinations\/([a-z0-9-]+)$/, (slug) => ({ pathname: '/destinations/[slug]', params: { slug } })], [/^\/plans\/([a-z0-9-]+)$/, (id) => ({ pathname: '/plans/[id]', params: { id } })],
  [/^\/devices$/, () => '/devices'], [/^\/help$/, () => '/support'], [/^\/contact$/, () => '/support/contact'], [/^\/track$/, () => '/track'], [/^\/account\/invite$/, () => '/account/invite'], [/^\/policies\/([a-z-]+)$/, (slug) => ({ pathname: '/policies/[slug]', params: { slug } })],
];
/** The app's own screen for a page of the website, if it has one. Only screens that show something are listed: a link never pays, deletes or opens a code. */
export function screenFor(path: string): Href | null {
  for (const [shape, to] of screens) { const m = shape.exec(path); if (m) return to(m[1] ?? ''); }
  return null;
}
/** Another page of our website, in the phone's browser. */
export const openSite = (path: string) => { if (/^\/(?!\/)/.test(path)) void Linking.openURL(`${webUrl}${path}`).catch(() => {}); };
