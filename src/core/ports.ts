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
  readonly engine: 'gemini' | 'groq' | 'replay';
  readonly model: string | null;
  propose(req: ProposerRequest): Promise<ProposerModelOutput>;
}

export interface VerifierRequest {
  items: readonly { id: string; field: FieldKey; value: string; quote: string }[];
}

export interface Verifier {
  verify(req: VerifierRequest): Promise<VerifierModelOutput>;
}
