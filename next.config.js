/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',
  basePath: process.env.NODE_ENV === 'production' ? '/enmusubi_for_pwa' : '',
};

module.exports = nextConfig;