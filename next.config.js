const withRemoveImports = require('next-remove-imports')();

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  swcMinify: true,
  experimental: {
    externalDir: true,
  },
  // Disable image optimization for Monaco Editor SVGs
  images: {
    unoptimized: true,
  },
  // Webpack config to ignore specific modules in SSR
  webpack: (config, { isServer }) => {
    // If on the server side, add these modules to the externals
    if (isServer) {
      // Add modules that should be treated as external during SSR
      const serverExternals = config.externals || [];
      config.externals = [
        ...serverExternals,
        'monaco-editor',
        'y-monaco',
      ];
    }
    
    return config;
  },
}

module.exports = withRemoveImports(nextConfig) 