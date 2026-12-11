/**
 * Reached only if the service worker did not answer a share (not installed yet, or switched off).
 * The body is never read, parsed or logged: the user is sent back to paste instead.
 */
export function POST(): Response {
  return new Response(null, { status: 303, headers: { location: '/?shared=unavailable', 'cache-control': 'no-store' } });
}

export function GET(): Response {
  return new Response(null, { status: 303, headers: { location: '/' } });
}
