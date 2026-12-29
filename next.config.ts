import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  distDir: process.env.NODE_ENV === 'production' ? '.next-build' : '.next',
  outputFileTracingIncludes: {
    '/studio/publishing': ['./node_modules/ffmpeg-static/ffmpeg*'],
  },
};
export default nextConfig;
