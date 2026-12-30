import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: '/:path*', headers: [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
    ] }];
  },
  distDir: process.env.NODE_ENV === 'production' ? '.next-build' : '.next',
  outputFileTracingIncludes: {
    '/studio/publishing': ['./node_modules/ffmpeg-static/ffmpeg*'],
  },
};
export default nextConfig;
