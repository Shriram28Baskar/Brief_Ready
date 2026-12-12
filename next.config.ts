import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Dev-only badge: keep it off the footer's “Simulate AI down” switch (bottom-left).
  devIndicators: { position: 'bottom-right' },
  // Cross-origin isolation lets on-device voice transcription use threads (shared memory).
  // `credentialless` keeps cross-origin fetches (the Hugging Face model download) working without
  // CORP headers; the app embeds nothing cross-origin and opens no popups.
  headers: async () => [
    {
      source: '/:path*',
      headers: [
        { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
        { key: 'Cross-Origin-Embedder-Policy', value: 'credentialless' },
      ],
    },
  ],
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
