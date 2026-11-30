import os from 'node:os';
import type { NextConfig } from 'next';

function getLocalNetworkIps(): string[] {
  const ips = new Set<string>(['localhost', '127.0.0.1', '192.168.1.4']);
  const interfaces = os.networkInterfaces();
  for (const entries of Object.values(interfaces)) {
    for (const entry of entries ?? []) {
      if (entry.family === 'IPv4' && !entry.internal) {
        ips.add(entry.address);
      }
    }
  }
  return Array.from(ips);
}

const nextConfig: NextConfig = {
  transpilePackages: ['@soares/shared', '@soares/pricing-engine'],
  allowedDevOrigins: getLocalNetworkIps(),
};

export default nextConfig;
