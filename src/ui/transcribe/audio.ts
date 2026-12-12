/** Audio helpers for voice-note intake: decode in the browser, mix to mono, resample to 16 kHz. */
import { MAX_AUDIO_SECONDS } from '@/core/transcripts';

export const SPEECH_RATE = 16_000;

/** Averages channels into one; channels of unequal length are padded with silence. */
export function mixToMono(channels: readonly Float32Array[]): Float32Array {
  if (channels.length === 0) return new Float32Array(0);
  if (channels.length === 1) return channels[0];
  const n = Math.max(...channels.map((c) => c.length));
  const out = new Float32Array(n);
  for (const c of channels) for (let i = 0; i < c.length; i++) out[i] += c[i];
  for (let i = 0; i < n; i++) out[i] /= channels.length;
  return out;
}

export class AudioTooLong extends Error {}

/** Decodes any format the browser can play and returns 16 kHz mono samples. */
export async function decodeTo16kMono(file: Blob): Promise<Float32Array> {
  const bytes = await file.arrayBuffer();
  const ctx = new AudioContext();
  let decoded: AudioBuffer;
  try {
    decoded = await ctx.decodeAudioData(bytes);
  } finally {
    void ctx.close();
  }
  if (decoded.duration > MAX_AUDIO_SECONDS) throw new AudioTooLong(`longer than ${MAX_AUDIO_SECONDS / 60} minutes`);
  const length = Math.max(1, Math.ceil(decoded.duration * SPEECH_RATE));
  const off = new OfflineAudioContext(1, length, SPEECH_RATE);
  const src = off.createBufferSource();
  // Mix down first so the offline context only resamples.
  const mono = off.createBuffer(1, decoded.length, decoded.sampleRate);
  mono.copyToChannel(mixToMono(Array.from({ length: decoded.numberOfChannels }, (_, k) => decoded.getChannelData(k))) as Float32Array<ArrayBuffer>, 0);
  src.buffer = mono;
  src.connect(off.destination);
  src.start();
  return (await off.startRendering()).getChannelData(0);
}

/** Threads for Whisper: when the page is cross-origin isolated, one per core but one spare, at most 4; else 1. */
export function speechThreads(isolated: boolean, cores: number | undefined): number {
  return isolated ? Math.max(1, Math.min(4, (cores ?? 2) - 1)) : 1;
}
