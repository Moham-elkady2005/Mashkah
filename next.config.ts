import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // /api/ayah reads the tafsir files from disk at request time; make sure the
  // deployment bundle carries them (public/ alone is served statically).
  outputFileTracingIncludes: {
    '/api/ayah': ['./public/tafsir/**/*'],
  },
  experimental: {
    // Keep prerendering within the memory available on small machines.
    cpus: 2,
  },
  turbopack: {
    root: process.cwd(),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
