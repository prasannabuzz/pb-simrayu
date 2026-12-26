import { destinations } from '@simrayu/mock-data';

export type XY = [x: number, y: number];
/** Mercator, 10 units per degree, centred on 45° east so that Nepal sits near the middle. land.ts uses the same numbers. */
export const project = (lon: number, lat: number): XY => [((lon + 495) % 360) * 10, 1200 - (180 / Math.PI) * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) * 10];
export const HOME = project(85.32, 27.7);

type Side = 'l' | 'r' | 't' | 'b';
// Where most travellers land: usually the main airport city. The side is where the label goes, so that neighbours do not overlap.
const cities: Record<string, [lon: number, lat: number, side: Side]> = {
  in: [77.2, 28.6, 'l'], th: [100.5, 13.7, 'l'], ae: [55.3, 25.2, 'b'], my: [101.7, 3.1, 'l'], jp: [139.7, 35.7, 'r'], qa: [51.5, 25.3, 't'], sa: [46.7, 24.7, 'l'], sg: [103.8, 1.35, 'r'], kr: [127, 37.5, 't'], au: [151.2, -33.9, 'l'],
  gb: [-0.1, 51.5, 't'], us: [-77, 38.9, 'b'], cn: [116.4, 39.9, 'l'], hk: [114.2, 22.3, 'r'], id: [106.8, -6.2, 'r'], vn: [106.7, 10.8, 'r'], lk: [79.9, 6.9, 'r'], bd: [90.4, 23.8, 'b'], bt: [89.6, 27.5, 'r'], mv: [73.5, 4.2, 'b'],
  tr: [28.9, 41, 'b'], fr: [2.3, 48.9, 'l'], de: [13.4, 52.5, 'r'], ch: [8.5, 47.4, 'r'], ca: [-79.4, 43.7, 't'], kw: [48, 29.4, 't'],
};
export const spot = (code: string) => { const [lon, lat, side] = cities[code]; return { at: project(lon, lat), side }; };

export const areas = [
  { id: 'south-asia', name: 'South Asia', codes: ['in', 'bd', 'bt', 'lk', 'mv'], at: project(74, 16) },
  { id: 'gulf', name: 'Gulf', codes: ['ae', 'qa', 'sa', 'kw'], at: project(44, 27) },
  { id: 'southeast-asia', name: 'Southeast Asia', codes: ['th', 'my', 'sg', 'id', 'vn'], at: project(108, -5) },
  { id: 'east-asia', name: 'East Asia', codes: ['jp', 'kr', 'cn', 'hk'], at: project(130, 36) },
  { id: 'europe', name: 'Europe', codes: ['gb', 'fr', 'de', 'ch', 'tr'], at: project(12, 49) },
  { id: 'australia', name: 'Australia', codes: ['au'], at: project(135, -25) },
  { id: 'north-america', name: 'North America', codes: ['us', 'ca'], at: project(-90, 2) },
] as const;
export type AreaId = (typeof areas)[number]['id'];
export const placesIn = (id: AreaId) => areas.find((a) => a.id === id)!.codes.map((c) => destinations.find((d) => d.code === c)!);

export interface View { k: number; x: number; y: number }
export interface Box { w: number; h: number; left: number; top: number; mx: number; my: number }
/** Scale and offset that bring every point into the part of the map the panel leaves free. */
export function fit(points: XY[], b: Box, maxK: number): View {
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const w = b.w - b.left, k = Math.min(maxK, (w - b.mx * 2) / Math.max(1, x1 - x0), (b.h - b.top - b.my * 2) / Math.max(1, y1 - y0));
  // The outline stops in the far north, so never show above it.
  return { k, x: b.left + w / 2 - ((x0 + x1) / 2) * k, y: Math.min(200 * k, b.top + (b.h - b.top) / 2 - ((y0 + y1) / 2) * k) };
}
/** A curved leg between two points. `top` is its highest point, so that it can be kept in view. */
export function leg(a: XY, b: XY): { d: string; top: XY } {
  const dx = b[0] - a[0], dy = b[1] - a[1], s = dx < 0 ? 1 : -1, n = 0.22;
  const c: XY = [(a[0] + b[0]) / 2 - dy * n * s, (a[1] + b[1]) / 2 + dx * n * s];
  return { d: `M${a} Q${c} ${b}`, top: [(a[0] + b[0]) / 4 + c[0] / 2, (a[1] + b[1]) / 4 + c[1] / 2] };
}
