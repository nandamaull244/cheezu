import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: 'standalone',
  transpilePackages: ['@cheezu/ui-kit', '@cheezu/image-engine', '@cheezu/webrtc-sync'],
  allowedDevOrigins: ['192.168.102.73', '*.192.168.*', 'localhost', '127.0.0.1'],
  async rewrites() {
    const apiTarget = (
      process.env.INTERNAL_API_URL ??
      process.env.NEXT_PUBLIC_API_URL ??
      'http://127.0.0.1:4000'
    ).replace(/\/+$/, '');
    return [
      {
        source: '/api/v1/:path*',
        destination: `${apiTarget}/api/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;
