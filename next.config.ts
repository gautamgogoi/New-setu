import type { NextConfig } from "next";

/**
 * The production build runs on shared hosting with a small memory budget,
 * so the production configuration does the minimum amount of work needed
 * to serve the site.
 */
const isProduction = process.env.NODE_ENV === "production";

const nextConfig: NextConfig = {
  reactCompiler: true,
  cacheComponents: false,
  experimental: {
    // Cap build parallelism. The shared hosting build box has a small RAM
    // budget and the default worker count scales with the host CPU count.
    cpus: 2,
  },
  // "standalone" emits a self-contained server bundle (server.js) that runs
  // on the production host without a node_modules directory.
  ...(process.env.NEXT_OUTPUT === "standalone" ? { output: "standalone" } : {}),
  // Pin the workspace root to this directory. Without it Next.js infers the
  // root from the nearest lockfile, and a host that keeps another
  // package-lock.json in a parent directory makes it pick the wrong one.
  outputFileTracingRoot: __dirname,
  images: {
    unoptimized: process.env.NODE_ENV === "development",
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**",
      },
      {
        protocol: "http",
        hostname: "**",
      },
    ],
  },
  // Allow every host/origin so the dev server also works behind the preview
  // proxy and on plain localhost / LAN addresses.
  allowedDevOrigins: ["**.*"],
  // API and installer traffic is proxied at request time by the route handlers in
  // src/app/api and src/app/setup. A runtime proxy keeps a single production
  // bundle usable behind Nginx (Laravel on 127.0.0.1) and on Hostinger shared
  // hosting (Laravel on api.setuserve.com) without rebuilding the frontend.
  async rewrites() {
    return [];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      // The Ideavo tagger is a development helper that annotates the
      // components for the preview tooling. It parses and rewrites every
      // single source file through Babel, so it is only attached to the
      // development server and never to the production build.
      ...(isProduction
        ? {}
        : {
            "*.{jsx,tsx}": {
              condition: { not: "foreign" },
              loaders: [require.resolve("@ideavo/webpack-tagger")],
            },
          }),
    },
  },
} as NextConfig;

export default nextConfig;
