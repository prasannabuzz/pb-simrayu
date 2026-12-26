import type { NextConfig } from 'next';
import path from 'node:path';

const config: NextConfig = {
  transpilePackages: ['@simrayu/ui', '@simrayu/mock-data', '@simrayu/storefront'],
  basePath: '/concept-e',
  env: { NEXT_PUBLIC_BASE: '/concept-e' },
  turbopack: { root: path.join(import.meta.dirname, '../../..') },
  devIndicators: false,
  poweredByHeader: false,
};
export default config;
