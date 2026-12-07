/**
 * Synchronous, zero-network check of the pasted text. Kept out of run-analysis.ts so the paste
 * screen does not load the rules engine, masking or zod before the user has pressed Analyse.
 */
import { MAX_INPUT_CHARS, MIN_INPUT_CHARS } from '@/core/limits';

export type InputCheck = { ok: true } | { ok: false; code: 'empty' | 'too_short' | 'too_long' | 'load_failed'; message: string };

export function validateInput(text: string): InputCheck {
  const trimmed = text.trim();
  if (!trimmed) return { ok: false, code: 'empty', message: 'Paste the client’s request first.' };
  if (trimmed.length < MIN_INPUT_CHARS) return { ok: false, code: 'too_short', message: `That’s very short. Paste at least ${MIN_INPUT_CHARS} characters of the request.` };
  if (text.length > MAX_INPUT_CHARS) {
    return { ok: false, code: 'too_long', message: `That’s ${text.length.toLocaleString('en-IN')} characters. The limit is ${MAX_INPUT_CHARS.toLocaleString('en-IN')} — one request at a time works best.` };
  }
  return { ok: true };
}

export const LOAD_FAILED: Extract<InputCheck, { ok: false }> = {
  ok: false,
  code: 'load_failed',
  message: 'Could not load the analyser. Check your connection and press Analyse again.',
};
