/**
 * Reads a screenshot on this device with tesseract.js (Round 3 improvement 1). Every file it needs
 * is served from our own /ocr folder (scripts/copy-ocr-assets.mjs); the picture never leaves the
 * browser. Loaded only when the user picks a screenshot.
 */
import type { Worker } from 'tesseract.js';
import { chatFromOcrLines, cleanTranscript, type OcrLine } from '@/core/transcripts';

export interface OcrResult { text: string; confidence: number; chat: boolean }

let workerP: Promise<Worker> | null = null;
let onProgress: ((p: number) => void) | null = null;

function getWorker(): Promise<Worker> {
  workerP ??= import('tesseract.js').then(({ createWorker, OEM }) =>
    createWorker(['eng', 'hin'], OEM.LSTM_ONLY, {
      workerPath: '/ocr/worker.min.js',
      corePath: '/ocr/core',
      langPath: '/ocr/lang',
      logger: (m: { status: string; progress: number }) => {
        if (m.status === 'recognizing text') onProgress?.(m.progress);
      },
      errorHandler: (e: unknown) => console.warn('BriefReady: OCR worker error', e),
    }),
  ).catch((e: unknown) => {
    workerP = null; // let the next attempt retry the download
    throw e;
  });
  return workerP;
}

/** Upscales small screenshots (tesseract reads small text badly) and returns the canvas size used. */
async function prepare(file: Blob): Promise<{ image: HTMLCanvasElement | Blob; width: number }> {
  const bmp = await createImageBitmap(file);
  const scale = bmp.width < 1000 ? Math.min(2, 1400 / bmp.width) : 1;
  if (scale === 1) {
    const width = bmp.width;
    bmp.close();
    return { image: file, width };
  }
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext('2d')?.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return { image: c, width: c.width };
}

export async function readScreenshot(file: Blob, progress: (p: number) => void): Promise<OcrResult> {
  const worker = await getWorker();
  const { image, width } = await prepare(file);
  onProgress = progress;
  try {
    const { data } = await worker.recognize(image, {}, { text: true, blocks: true });
    const lines: OcrLine[] = (data.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines.map((l) => ({
      text: l.text, x0: l.bbox.x0, x1: l.bbox.x1, y0: l.bbox.y0, y1: l.bbox.y1,
    }))));
    const chat = chatFromOcrLines(lines, width);
    return { text: chat ?? cleanTranscript(data.text), confidence: Math.round(data.confidence), chat: chat !== null };
  } finally {
    onProgress = null;
  }
}
