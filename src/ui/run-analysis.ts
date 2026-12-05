/**
 * Browser side of an analysis (spec §7.1): mask → POST masked text → map back.
 * If the API is unreachable, errors, or "Simulate AI down" is on, the same core pipeline
 * runs in the browser with no AI (engine 'rules-only').
 */
import { mapBack } from '@/core/mapback';
import { analyze } from '@/core/pipeline';
import { AnalysisResultSchema, MAX_INPUT_CHARS, MIN_INPUT_CHARS, type AnalyzeRequest } from '@/core/schemas';
import { maskText } from '@/core/text/masking';
import type { AnalysisResult, ProjectType } from '@/core/types';

export interface RunInput {
  text: string;
  projectType: ProjectType | 'auto';
  chat: boolean;
  clientSpeaker?: string;
  simulateAiDown: boolean;
}

export interface RunOutput {
  result: AnalysisResult;
  ranOn: 'server' | 'browser';
  /** How many phone numbers, emails and links were masked before sending. */
  maskedCount: number;
}

export interface RunDeps {
  fetch: typeof fetch;
  now: () => Date;
}

export const LOCAL_NOTICES = {
  simulated: 'AI is switched off ("Simulate AI down"), so these are rules-only results from your browser.',
  unreachable: 'The server could not be reached, so these are rules-only results from your browser.',
  rateLimited: 'Too many analyses just now, so these are rules-only results from your browser.',
} as const;

export type InputCheck = { ok: true } | { ok: false; code: 'empty' | 'too_short' | 'too_long'; message: string };

export function validateInput(text: string): InputCheck {
  const trimmed = text.trim();
  if (!trimmed) return { ok: false, code: 'empty', message: 'Paste the client’s request first.' };
  if (trimmed.length < MIN_INPUT_CHARS) return { ok: false, code: 'too_short', message: `That’s very short. Paste at least ${MIN_INPUT_CHARS} characters of the request.` };
  if (text.length > MAX_INPUT_CHARS) {
    return { ok: false, code: 'too_long', message: `That’s ${text.length.toLocaleString('en-IN')} characters. The limit is ${MAX_INPUT_CHARS.toLocaleString('en-IN')} — one request at a time works best.` };
  }
  return { ok: true };
}

export async function runAnalysis(input: RunInput, deps: RunDeps): Promise<RunOutput> {
  const mask = maskText(input.text);
  const docs = { request: { original: input.text, mask } };
  const maskedCount = mask.entries.length;

  const local = async (notice: string): Promise<RunOutput> => {
    const r = await analyze({
      text: mask.masked, doc: 'request', projectType: input.projectType, chat: input.chat, clientSpeaker: input.clientSpeaker, now: deps.now(),
    });
    return { result: mapBack({ ...r, notices: [notice, ...r.notices] }, docs), ranOn: 'browser', maskedCount };
  };

  if (input.simulateAiDown) return local(LOCAL_NOTICES.simulated);

  const body: AnalyzeRequest = {
    mode: 'initial', doc: 'request', maskedText: mask.masked, projectType: input.projectType, chat: input.chat,
    ...(input.clientSpeaker ? { clientSpeaker: input.clientSpeaker } : {}),
  };
  try {
    const res = await deps.fetch('/api/analyze', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (res.status === 429) return local(LOCAL_NOTICES.rateLimited);
    if (!res.ok) return local(LOCAL_NOTICES.unreachable);
    const parsed = AnalysisResultSchema.safeParse(await res.json());
    if (!parsed.success) return local(LOCAL_NOTICES.unreachable);
    return { result: mapBack(parsed.data as AnalysisResult, docs), ranOn: 'server', maskedCount };
  } catch {
    return local(LOCAL_NOTICES.unreachable);
  }
}
