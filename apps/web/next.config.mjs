/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@atlascall/types", "@atlascall/billing", "@atlascall/numbers"],
};

export default nextConfig;
