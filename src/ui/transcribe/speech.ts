/**
 * Reads a voice note on this device: decode + resample here, recognise in a worker. Cancelling
 * stops the worker. Nothing is posted anywhere except the model download on first use.
 */
import { cleanTranscript } from '@/core/transcripts';
import { decodeTo16kMono } from './audio';
import type { SpeechIn, SpeechLanguage, SpeechOut } from './speech-worker';

export type { SpeechLanguage };
export const SPEECH_DOWNLOAD_MB = 80;

let worker: Worker | null = null;
const getWorker = () => (worker ??= new Worker(new URL('./speech-worker.ts', import.meta.url), { type: 'module' }));

export async function readVoiceNote(
  file: Blob,
  language: SpeechLanguage,
  progress: (p: number, phase?: string) => void,
  signal?: AbortSignal,
): Promise<{ text: string }> {
  progress(0, 'Decoding the audio…');
  const audio = await decodeTo16kMono(file);
  if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
  const w = getWorker();
  return new Promise((resolve, reject) => {
    const stop = () => {
      w.terminate();
      worker = null;
      reject(new DOMException('Cancelled', 'AbortError'));
    };
    signal?.addEventListener('abort', stop, { once: true });
    w.onmessage = (e: MessageEvent<SpeechOut>) => {
      const m = e.data;
      if (m.type === 'progress') {
        if (m.phase === 'download') progress(m.progress ?? 0, `Downloading the speech model (about ${SPEECH_DOWNLOAD_MB} MB, once)…`);
        else progress(0.99, 'Listening…');
        return;
      }
      signal?.removeEventListener('abort', stop);
      if (m.type === 'done') resolve({ text: cleanTranscript(m.text) });
      else reject(new Error(m.message));
    };
    w.onerror = (e) => {
      signal?.removeEventListener('abort', stop);
      worker = null;
      reject(new Error(e.message || 'speech worker failed'));
    };
    const msg: SpeechIn = { type: 'run', audio, language };
    w.postMessage(msg, [audio.buffer]);
  });
}
