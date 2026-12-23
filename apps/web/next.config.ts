import type { NextConfig } from 'next';
import path from 'node:path';

const config: NextConfig = {
  transpilePackages: ['@simrayu/ui', '@simrayu/kit', '@simrayu/mock-data', '@simrayu/storefront'],
  turbopack: { root: path.join(import.meta.dirname, '../..') },
  devIndicators: false,
  poweredByHeader: false,
};
export default config;
