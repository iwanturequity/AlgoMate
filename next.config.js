/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async redirects() {
    return [
      { source: '/questions', destination: '/problems', permanent: true },
      { source: '/find-match', destination: '/match', permanent: true },
      { source: '/features', destination: '/#features', permanent: true },
      { source: '/how-it-works', destination: '/#how-it-works', permanent: true },
      { source: '/pricing', destination: '/', permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(self), display-capture=(self)' },
        ],
      },
      {
        source: '/problems/:path*.json',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=300, stale-while-revalidate=86400' }],
      },
    ];
  },
};

module.exports = nextConfig;
