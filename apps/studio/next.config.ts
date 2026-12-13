import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@cheezu/ui-kit', '@cheezu/image-engine', '@cheezu/webrtc-sync'],
};

export default nextConfig;
