import type { NextConfig } from "next";

const dev = process.env.NODE_ENV === "development";
const api = process.env.DASH_API ?? "http://127.0.0.1:8765";

const nextConfig: NextConfig = {
  ...(dev
    ? {
        skipTrailingSlashRedirect: true,
        rewrites: async () => [{ source: "/api/:path*", destination: `${api}/api/:path*` }],
      }
    : { output: "export" as const }),
  trailingSlash: true,
  agentRules: false,
  experimental: { agentUpgrade: false },
  images: { unoptimized: true },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
