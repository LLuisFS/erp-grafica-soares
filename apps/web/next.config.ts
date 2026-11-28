import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@soares/shared', '@soares/pricing-engine'],
};

export default nextConfig;
