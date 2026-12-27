/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  webpack: (config) => {
    config.resolve.alias.canvas = false;
    return config;
  },
  experimental: {
    cpus: 1,
    serverActions: {
      bodySizeLimit: '20mb',
    },
  }
};

export default nextConfig;
