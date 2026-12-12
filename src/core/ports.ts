/**
 * AI is injected through these ports so src/core never imports an AI SDK (spec §5).
 * Adapters live in src/ai; tests and the browser run with none (rules-only).
 */
import type { ProposerModelOutput, VerifierModelOutput } from './schemas';
import type { DocId, FieldKey, Segment } from './types';

export interface ProposerRequest {
  doc: DocId;
  segments: readonly Segment[];
  /** Reply mode: open questions as targeting context (spec §7.5). */
  openQuestions?: readonly { field: FieldKey; text: string }[];
}

export interface Proposer {
  readonly engine: 'gemini' | 'claude' | 'groq' | 'replay';
  readonly model: string | null;
  propose(req: ProposerRequest): Promise<ProposerModelOutput>;
}

export interface VerifierRequest {
  items: readonly { id: string; field: FieldKey; value: string; quote: string }[];
}

export interface Verifier {
  verify(req: VerifierRequest): Promise<VerifierModelOutput>;
}

/**
 * The AI provider refused for quota (HTTP 429 on the free tier). Adapters throw it so the core
 * can say "busy" and offer a retry without knowing any SDK (Round 3, I3.e).
 */
export class AiBusyError extends Error {
  readonly retryAfterS?: number;
  constructor(retryAfterS?: number) {
    super('The AI provider is rate-limited');
    this.name = 'AiBusyError';
    if (retryAfterS !== undefined) this.retryAfterS = retryAfterS;
  }
}

/** The AI call ran past its time budget. */
export class AiTimeoutError extends Error {
  constructor() {
    super('The AI call timed out');
    this.name = 'AiTimeoutError';
  }
}
