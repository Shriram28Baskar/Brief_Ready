import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Dev-only badge: keep it off the footer's “Simulate AI down” switch (bottom-left).
  devIndicators: { position: 'bottom-right' },
  // The share-target service worker must never be served stale (Next.js PWA guide).
  async headers() {
    return [{ source: '/sw.js', headers: [
      { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
      { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
    ] }];
  },
  // Recorded AI responses are read with fs at runtime (src/ai/replay.ts); ship them with the route.
  outputFileTracingIncludes: { '/api/analyze': ['./fixtures/ai/**/*.json'] },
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
