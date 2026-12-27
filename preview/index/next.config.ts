import type { NextConfig } from 'next';
import path from 'node:path';

// Each concept is its own app, and so are the two earlier portals. This one lists them and passes their paths through, so there is one address.
const concepts = [...'abcdefghij'].map((c, i) => [`/concept-${c}`, process.env[`CONCEPT_${c.toUpperCase()}_URL`] ?? `http://localhost:${3201 + i}`]).concat([['/concept-k', process.env.CONCEPT_K_URL ?? 'http://localhost:3213'], ['/concept-l', process.env.CONCEPT_L_URL ?? 'http://localhost:3214'], ['/concept-m', process.env.CONCEPT_M_URL ?? 'http://localhost:3215'], ['/concept-n', process.env.CONCEPT_N_URL ?? 'http://localhost:3216'], ['/concept-o', process.env.CONCEPT_O_URL ?? 'http://localhost:3217'], ['/concept-p', process.env.CONCEPT_P_URL ?? 'http://localhost:3218'], ['/concept-q', process.env.CONCEPT_Q_URL ?? 'http://localhost:3219'], ['/concept-r', process.env.CONCEPT_R_URL ?? 'http://localhost:3220'], ['/concept-s', process.env.CONCEPT_S_URL ?? 'http://localhost:3221'], ['/ops', process.env.PREVIEW_OPS_URL ?? 'http://localhost:3211'], ['/cms', process.env.PREVIEW_CMS_URL ?? 'http://localhost:3212']]);
const config: NextConfig = {
  transpilePackages: ['@simrayu/ui'],
  turbopack: { root: path.join(import.meta.dirname, '../..') },
  devIndicators: false,
  poweredByHeader: false,
  rewrites: async () => concepts.flatMap(([p, url]) => [{ source: p, destination: url + p }, { source: `${p}/:path*`, destination: `${url}${p}/:path*` }]),
};
export default config;
