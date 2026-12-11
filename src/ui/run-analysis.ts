/**
 * Browser side of an analysis (spec §7.1): mask → POST masked text → map back.
 * If the API is unreachable, errors, or "Simulate AI down" is on, the same core pipeline
 * runs in the browser with no AI (engine 'rules-only').
 */
import { mapBack } from '@/core/mapback';
import { analyze } from '@/core/pipeline';
import { AnalysisResultSchema, type AnalyzeRequest } from '@/core/schemas';
import { askFor } from '@/core/questions';
import { maskText } from '@/core/text/masking';
import type { AnalysisResult, DocId, ProjectType, Question } from '@/core/types';

export interface RunInput {
  text: string;
  projectType: ProjectType | 'auto';
  chat: boolean;
  clientSpeaker?: string;
  simulateAiDown: boolean;
  /** 'request' (default) or a client reply, `reply-n` (spec §7.5). */
  doc?: DocId;
  /** Reply mode: the open questions; only their fields leave the browser (with template text). */
  openQuestions?: readonly Question[];
}

export interface RunOutput {
  result: AnalysisResult;
  ranOn: 'server' | 'browser';
  /** How many phone numbers, emails and links were masked before sending. */
  maskedCount: number;
  /**
   * Set when the AI was not used for a reason that may pass (Round 3, I3.f): the result stands,
   * and "Retry with AI" is offered after `afterS` seconds. Never set for "Simulate AI down".
   */
  retry?: { reason: 'busy' | 'limited' | 'unreachable' | 'timeout'; afterS: number };
}

export interface RunDeps {
  fetch: typeof fetch;
  now: () => Date;
  /** Aborted when the user leaves (Start over, Edit request, a new analysis): the run rejects with an AbortError. */
  signal?: AbortSignal;
}

/** The browser stops waiting after this and shows rules-only results (spec §4.4: 30 s hard budget, plus network). */
export const CLIENT_BUDGET_MS = 35_000;
/** When a 429 carries no retry-after. */
const DEFAULT_WAIT_S = 30;

export const isAbort = (e: unknown) => e instanceof DOMException && e.name === 'AbortError';
const cancelled = () => new DOMException('The analysis was cancelled', 'AbortError');

export const LOCAL_NOTICES = {
  simulated: 'AI is switched off ("Simulate AI down"), so these are rules-only results from your browser.',
  unreachable: 'The server could not be reached, so these are rules-only results from your browser.',
  rateLimited: 'Too many analyses just now, so these are rules-only results from your browser.',
  timeout: 'The server took too long to answer, so these are rules-only results from your browser.',
} as const;

export { validateInput, type InputCheck } from './input-check';

export async function runAnalysis(input: RunInput, deps: RunDeps): Promise<RunOutput> {
  const doc = input.doc ?? 'request';
  const mask = maskText(input.text);
  const docs = { [doc]: { original: input.text, mask } };
  const maskedCount = mask.entries.length;

  const local = async (notice: string): Promise<RunOutput> => {
    const r = await analyze({
      text: mask.masked, doc, projectType: input.projectType, chat: input.chat, clientSpeaker: input.clientSpeaker, now: deps.now(),
    });
    return { result: mapBack({ ...r, notices: [notice, ...r.notices] }, docs), ranOn: 'browser', maskedCount };
  };

  if (input.simulateAiDown) return local(LOCAL_NOTICES.simulated);

  // Questions quote the client's original words, so only fields and template text are sent.
  const type = input.projectType === 'auto' ? 'general' : input.projectType;
  const prior = doc === 'request' ? undefined : {
    items: [],
    questions: (input.openQuestions ?? []).map((q) => ({
      id: q.id, field: q.field, itemIds: [], priority: q.priority, score: q.score, text: askFor(q.field, type), why: q.why, selected: q.selected,
    })),
  };
  const body: AnalyzeRequest = {
    mode: doc === 'request' ? 'initial' : 'reply', doc, maskedText: mask.masked, projectType: input.projectType, chat: input.chat,
    ...(input.clientSpeaker ? { clientSpeaker: input.clientSpeaker } : {}),
    ...(prior ? { prior } : {}),
  };
  if (deps.signal?.aborted) throw cancelled();
  // One controller for both the time budget and the caller's cancel.
  const ctrl = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    ctrl.abort();
  }, CLIENT_BUDGET_MS);
  const onCancel = () => ctrl.abort();
  deps.signal?.addEventListener('abort', onCancel);
  const withRetry = (out: RunOutput, reason: NonNullable<RunOutput['retry']>['reason'], afterS: number): RunOutput => ({ ...out, retry: { reason, afterS } });
  try {
    const res = await deps.fetch('/api/analyze', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    if (res.status === 429) {
      const after = Number(res.headers.get('retry-after'));
      return withRetry(await local(LOCAL_NOTICES.rateLimited), 'limited', Number.isInteger(after) && after > 0 ? after : DEFAULT_WAIT_S);
    }
    if (!res.ok) return withRetry(await local(LOCAL_NOTICES.unreachable), 'unreachable', 0);
    const parsed = AnalysisResultSchema.safeParse(await res.json());
    if (!parsed.success) return withRetry(await local(LOCAL_NOTICES.unreachable), 'unreachable', 0);
    const out: RunOutput = { result: mapBack(parsed.data as AnalysisResult, docs), ranOn: 'server', maskedCount };
    const fb = out.result.aiFallback;
    if (fb?.reason === 'busy') return withRetry(out, 'busy', fb.retryAfterS ?? DEFAULT_WAIT_S);
    if (fb?.reason === 'timeout') return withRetry(out, 'timeout', 0);
    return out;
  } catch (e) {
    if (deps.signal?.aborted) throw cancelled();
    if (timedOut) return withRetry(await local(LOCAL_NOTICES.timeout), 'timeout', 0);
    if (!(e instanceof TypeError) && !isAbort(e) && !(e instanceof SyntaxError)) console.warn('BriefReady: analysis request failed', e);
    return withRetry(await local(LOCAL_NOTICES.unreachable), 'unreachable', 0);
  } finally {
    clearTimeout(timer);
    deps.signal?.removeEventListener('abort', onCancel);
  }
}
