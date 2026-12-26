import type { AppConfig } from '@simrayu/shop';
/** True when this version is older than the oldest one we still support. A version we can't read is never blocked. */
export function tooOld(mine: string | undefined, oldest: string) {
  const [a, b] = [mine ?? '', oldest].map((v) => (/^\d+\.\d+\.\d+$/.test(v) ? v.split('.').map(Number) : null));
  if (!a || !b) return false;
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i]! < b[i]!;
  return false;
}
export const oldestFor = (c: AppConfig, system: string) => (system === 'ios' ? c.oldest.ios : c.oldest.android);
