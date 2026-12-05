import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Dev-only badge: keep it off the footer's “Simulate AI down” switch (bottom-left).
  devIndicators: { position: 'bottom-right' },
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
