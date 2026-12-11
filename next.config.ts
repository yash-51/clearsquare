import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return ['/dashboard/:path*', '/preview/:path*'].map((source) => ({
      source,
      headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
    }));
  },
  async redirects() {
    // Keep plot selections shared from the original homepage viewer accessible.
    return [
      {
        source: '/',
        has: [{ type: 'query', key: 'plot' }],
        destination: '/crystal-city',
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
