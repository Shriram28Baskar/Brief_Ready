import type { MetadataRoute } from 'next';

/**
 * Installable app + Android share target (Round 3, I3.c). The share is a POST so the text is never
 * in a URL; public/sw.js answers it on the device (see src/ui/share-receive.ts).
 */
export default function manifest(): MetadataRoute.Manifest {
  const share = process.env.NEXT_PUBLIC_SHARE_TARGET !== 'off';
  return {
    name: 'BriefReady',
    short_name: 'BriefReady',
    description: 'Check a client’s request before you quote: what is confirmed, unclear or missing.',
    start_url: '/',
    display: 'standalone',
    background_color: '#fcf9f2',
    theme_color: '#22304a',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    ...(share && {
      share_target: {
        action: '/share-target',
        method: 'POST',
        enctype: 'multipart/form-data',
        params: {
          title: 'title',
          text: 'text',
          url: 'url',
          files: [{ name: 'file', accept: ['text/plain', '.txt'] }],
        },
      },
    }),
  };
}
