/*
 * BriefReady service worker (Round 3, I3.c). It does one thing: answer an Android share
 * (POST /share-target) on the device, so the shared text never reaches the server. It caches no
 * pages and handles no other request, so it can never serve an old build.
 * Kill switch: the page unregisters it when NEXT_PUBLIC_SHARE_TARGET=off.
 */
const VERSION = 'share-v1';
const STORE = 'briefready-share';
const KEY = '/__shared';
const MAX_FILE_BYTES = 5 * 1024 * 1024;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'POST' || url.origin !== self.location.origin || url.pathname !== '/share-target') return;
  // A share from Android has no referrer; a form on another site has that site's. Sec-Fetch-Site
  // would be better but is added after the worker runs. A site with referrerpolicy=no-referrer can
  // still post here: the text only lands in the paste box, unsent, with "check it" in the notice.
  const from = event.request.referrer;
  if (from && new URL(from).origin !== self.location.origin) {
    event.respondWith(Response.redirect('/?shared=failed', 303));
    return;
  }
  event.respondWith(receive(event.request));
});

async function receive(request) {
  try {
    const form = await request.formData();
    const part = (k) => (typeof form.get(k) === 'string' ? form.get(k) : '');
    const file = form.get('file');
    let fileText = null;
    let fileError = null;
    if (file && typeof file !== 'string') {
      if (file.size > MAX_FILE_BYTES) fileError = 'too_big';
      else if (/\.zip$/iu.test(file.name) || file.type === 'application/zip') fileError = 'zip';
      else fileText = await file.text();
    }
    const shared = { version: VERSION, title: part('title'), text: part('text'), url: part('url'), fileName: file && typeof file !== 'string' ? file.name : null, fileText, fileError };
    const cache = await caches.open(STORE);
    await cache.put(KEY, new Response(JSON.stringify(shared), { headers: { 'content-type': 'application/json' } }));
    return Response.redirect('/?shared=1', 303);
  } catch {
    return Response.redirect('/?shared=failed', 303);
  }
}
