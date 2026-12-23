import type { NextConfig } from 'next';
import path from 'node:path';

// Each concept is its own app. This one lists them and passes their paths through, so there is one address.
const concepts = [...'abcdefghij'].map((c, i) => [`/concept-${c}`, process.env[`CONCEPT_${c.toUpperCase()}_URL`] ?? `http://localhost:${3201 + i}`]);
const config: NextConfig = {
  transpilePackages: ['@simrayu/ui'],
  turbopack: { root: path.join(import.meta.dirname, '../..') },
  devIndicators: false,
  poweredByHeader: false,
  rewrites: async () => concepts.flatMap(([p, url]) => [{ source: p, destination: url + p }, { source: `${p}/:path*`, destination: `${url}${p}/:path*` }]),
};
export default config;
