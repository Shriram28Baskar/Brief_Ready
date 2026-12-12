/// <reference lib="webworker" />
/**
 * Whisper speech recognition in a Web Worker (Round 3 improvement 1). Receives 16 kHz mono samples
 * and returns text. The ONNX runtime is served from our own /asr folder; the model weights are
 * fetched once from Hugging Face and cached by the browser. Audio never leaves this worker.
 */
import { env, pipeline, type AutomaticSpeechRecognitionPipeline } from '@huggingface/transformers';
import { speechThreads } from './audio';

export const SPEECH_MODEL = 'onnx-community/whisper-base';
/** Whisper in transformers.js does not detect the language (it falls back to English), so the user picks. */
export type SpeechLanguage = 'hindi' | 'english';
export type SpeechIn = { type: 'run'; audio: Float32Array; language: SpeechLanguage };
export type SpeechOut =
  | { type: 'progress'; phase: 'download' | 'transcribe'; progress: number | null }
  | { type: 'done'; text: string }
  | { type: 'error'; message: string };

env.allowLocalModels = false;
const onnx = env.backends.onnx as { wasm?: { wasmPaths?: string | Record<string, string>; numThreads?: number } };
if (onnx.wasm) {
  // Keep transformers.js's choice of build, but serve it from our origin instead of jsDelivr.
  const p = onnx.wasm.wasmPaths;
  const local = (u: string) => u.replace(/^https:\/\/cdn\.jsdelivr\.net\/npm\/onnxruntime-web@[^/]+\/dist\//u, '/asr/');
  onnx.wasm.wasmPaths = typeof p === 'object' && p ? Object.fromEntries(Object.entries(p).map(([k, v]) => [k, local(v)])) : '/asr/';
  // Threads need shared memory, which needs cross-origin isolation (COOP/COEP headers in next.config.ts).
  // Browsers that ignore COEP credentialless (older Safari) stay single-threaded.
  onnx.wasm.numThreads = speechThreads(self.crossOriginIsolated, self.navigator.hardwareConcurrency);
}

const post = (m: SpeechOut) => (self as DedicatedWorkerGlobalScope).postMessage(m);
let asr: Promise<AutomaticSpeechRecognitionPipeline> | null = null;

self.onmessage = async (e: MessageEvent<SpeechIn>) => {
  if (e.data?.type !== 'run') return;
  try {
    asr ??= pipeline('automatic-speech-recognition', SPEECH_MODEL, {
      device: 'wasm',
      dtype: 'q8',
      progress_callback: (p) => {
        if (p.status === 'progress_total') post({ type: 'progress', phase: 'download', progress: p.progress / 100 });
      },
    }) as Promise<AutomaticSpeechRecognitionPipeline>;
    const run = await asr;
    post({ type: 'progress', phase: 'transcribe', progress: null });
    const { language } = e.data;
    const out = await run(e.data.audio, {
      language,
      task: 'transcribe',
      chunk_length_s: 30,
      stride_length_s: 5,
    });
    const text = (Array.isArray(out) ? out.map((o) => o.text).join(' ') : out.text).trim();
    post({ type: 'done', text });
  } catch (err) {
    asr = null;
    post({ type: 'error', message: err instanceof Error ? err.message : String(err) });
  }
};
