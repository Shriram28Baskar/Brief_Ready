/**
 * The client link's URL (Round 3 improvement 2). The payload (core/fill.ts) is compressed with the
 * browser's own CompressionStream and put after the `#`, which browsers never send to a server.
 * Format: `/fill#1z<base64url>` (deflate-raw) or `/fill#1j<base64url>` (plain JSON, for browsers
 * without CompressionStream). Decoding treats the fragment as untrusted: length and inflated size
 * are capped before the schema check.
 */
import { decodeFillPayload, encodeFillPayload, type DecodedFill, type FillPayload } from '@/core/fill';

const MAX_FRAGMENT_CHARS = 12_000;
const MAX_INFLATED_BYTES = 64 * 1024;
const BAD: DecodedFill = { ok: false, error: 'bad_link' };

const toB64Url = (bytes: Uint8Array) => {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/gu, '-').replace(/\//gu, '_').replace(/=+$/u, '');
};
const fromB64Url = (s: string): Uint8Array | null => {
  if (!/^[A-Za-z0-9_-]*$/u.test(s)) return null;
  try {
    const bin = atob(s.replace(/-/gu, '+').replace(/_/gu, '/') + '='.repeat((4 - (s.length % 4)) % 4));
    return Uint8Array.from(bin, (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
};

async function pipeThrough(bytes: Uint8Array, stream: CompressionStream | DecompressionStream, cap: number): Promise<Uint8Array | null> {
  const reader = new Blob([bytes as BlobPart]).stream().pipeThrough(stream).getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > cap) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.byteLength;
  }
  return out;
}

/** A short reference the client's reply carries back, e.g. "K7Q2XA". */
export function newFillRef(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const r = crypto.getRandomValues(new Uint8Array(6));
  return [...r].map((b) => alphabet[b % alphabet.length]).join('');
}

export async function fillFragment(p: FillPayload): Promise<string> {
  const json = new TextEncoder().encode(encodeFillPayload(p));
  if (typeof CompressionStream === 'function') {
    const z = await pipeThrough(json, new CompressionStream('deflate-raw'), MAX_INFLATED_BYTES);
    if (z) return `1z${toB64Url(z)}`;
  }
  return `1j${toB64Url(json)}`;
}

export async function fillUrl(origin: string, p: FillPayload): Promise<string> {
  return `${origin}/fill#${await fillFragment(p)}`;
}

/** Reads `location.hash` (with or without the leading #). */
export async function readFillFragment(hash: string): Promise<DecodedFill> {
  const h = hash.startsWith('#') ? hash.slice(1) : hash;
  if (h.length < 3 || h.length > MAX_FRAGMENT_CHARS) return BAD;
  const kind = h.slice(0, 2);
  const bytes = fromB64Url(h.slice(2));
  if (!bytes) return BAD;
  let json: Uint8Array | null = bytes;
  if (kind === '1z') {
    if (typeof DecompressionStream !== 'function') return BAD;
    try {
      json = await pipeThrough(bytes, new DecompressionStream('deflate-raw'), MAX_INFLATED_BYTES);
    } catch {
      return BAD;
    }
  } else if (kind !== '1j' || bytes.length > MAX_INFLATED_BYTES) return BAD;
  if (!json) return BAD;
  try {
    return decodeFillPayload(new TextDecoder('utf-8', { fatal: true }).decode(json));
  } catch {
    return BAD;
  }
}
