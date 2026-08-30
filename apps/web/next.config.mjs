import path from "node:path";
import { fileURLToPath } from "node:url";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  outputFileTracingRoot: path.join(path.dirname(fileURLToPath(import.meta.url)), "../.."),
  transpilePackages: ["@atlascall/types", "@atlascall/billing", "@atlascall/numbers", "@atlascall/rbac"],
  poweredByHeader: false,
  compress: true,
  experimental: {
    optimizePackageImports: ["@atlascall/rbac", "@atlascall/billing", "@atlascall/numbers"],
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com", pathname: "/**" },
    ],
  },
};

export default nextConfig;
