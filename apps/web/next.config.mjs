/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@atlascall/types", "@atlascall/billing", "@atlascall/numbers", "@atlascall/rbac"],
  poweredByHeader: false,
  compress: true,
  experimental: {
    optimizePackageImports: ["@atlascall/rbac", "@atlascall/billing", "@atlascall/numbers"],
  },
};

export default nextConfig;
