import type { NextConfig } from 'next';

const dev = process.env.NODE_ENV !== 'production';

// Production is a Node server (server-side rendering) behind nginx, which proxies /v1 to Django and /agent to the voice agent.
// In `next dev` the same proxying is done here so the browser stays same-origin.
const config: NextConfig = {
  output: 'standalone',
  images: { unoptimized: true },
  reactStrictMode: true,
  ...(dev && {
    async rewrites() {
      return [
        { source: '/v1/:path*', destination: 'http://localhost:8000/v1/:path*' },
        { source: '/agent/:path*', destination: 'http://localhost:8100/:path*' },
      ];
    },
  }),
};

export default config;
