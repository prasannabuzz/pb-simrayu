import type { NextConfig } from 'next';
import path from 'node:path';

const config: NextConfig = {
  transpilePackages: ['@simrayu/ui', '@simrayu/mock-data'],
  basePath: '/cms',
  env: { NEXT_PUBLIC_BASE: '/cms' },
  turbopack: { root: path.join(import.meta.dirname, '../..') },
  devIndicators: false,
  poweredByHeader: false,
};
export default config;
