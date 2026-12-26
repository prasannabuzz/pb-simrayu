import type { NextConfig } from 'next';
import path from 'node:path';

const config: NextConfig = {
  transpilePackages: ['@simrayu/ui', '@simrayu/mock-data', '@simrayu/storefront'],
  basePath: '/concept-a',
  env: { NEXT_PUBLIC_BASE: '/concept-a' },
  turbopack: { root: path.join(import.meta.dirname, '../../..') },
  devIndicators: false,
  poweredByHeader: false,
};
export default config;
