/**
 * Gemini proposer and verifier (spec §7.2–7.3) behind the core's Proposer/Verifier ports.
 * - thinkingLevel 'minimal'; temperature NOT set (Gemini 3 guidance).
 * - Flat model-facing schemas; limits are enforced in core after parsing.
 * - SDK retries once on 429/5xx; we add one repair retry on NoObjectGeneratedError.
 * Never logs prompts or outputs (they contain the client's words).
 */
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { APICallError, generateText, NoObjectGeneratedError, Output, RetryError, type LanguageModel } from 'ai';
import type { z } from 'zod';
import { AiBusyError, AiTimeoutError, type Proposer, type ProposerRequest, type Verifier, type VerifierRequest } from '@/core/ports';
import { ProposerModelSchema, VerifierModelSchema, type ProposerModelOutput, type VerifierModelOutput } from '@/core/schemas';
import { PROPOSER_SYSTEM_V1, renderProposerPrompt, renderVerifierPrompt, VERIFIER_SYSTEM } from './prompts';

export const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
export const PROPOSER_TIMEOUT_MS = 20_000;
export const VERIFIER_TIMEOUT_MS = 10_000;

const REPAIR_NOTE = '\n\nYour previous answer did not match the required JSON schema. Answer again with only valid JSON for the schema.';

export interface GeminiOptions {
  /** Injected in tests (ai/test MockLanguageModelV4); otherwise built from apiKey + modelId. */
  model?: LanguageModel;
  apiKey?: string;
  modelId?: string;
}

function resolveModel(opts: GeminiOptions): { model: LanguageModel; modelId: string } {
  const modelId = opts.modelId ?? DEFAULT_MODEL;
  if (opts.model) return { model: opts.model, modelId };
  if (!opts.apiKey) throw new Error('GEMINI_API_KEY is not set');
  return { model: createGoogleGenerativeAI({ apiKey: opts.apiKey })(modelId), modelId };
}

/**
 * A provider 429 (direct, or the last error after the SDK's own retry) → AiBusyError with the
 * provider's retry-after; a timeout abort → AiTimeoutError; anything else is returned unchanged.
 * Uses the SDK's error classes (APICallError.statusCode, RetryError.lastError), not message text.
 */
export function classifyAiError(e: unknown): unknown {
  const last = RetryError.isInstance(e) ? e.lastError : e;
  if (APICallError.isInstance(last) && last.statusCode === 429) {
    const header = Object.entries(last.responseHeaders ?? {}).find(([k]) => k.toLowerCase() === 'retry-after')?.[1];
    const seconds = header !== undefined && /^\d+$/u.test(header.trim()) ? Number(header.trim()) : undefined;
    return new AiBusyError(seconds);
  }
  if (last instanceof Error && (last.name === 'TimeoutError' || last.name === 'AbortError')) return new AiTimeoutError();
  return e;
}

/** Provider options sent with every call; the gateway adapter adds zero-retention routing. */
export type CallOptions = NonNullable<Parameters<typeof generateText>[0]['providerOptions']>;
const GOOGLE_OPTIONS: CallOptions = { google: { thinkingConfig: { thinkingLevel: 'minimal' } } };

/** One schema-checked call with one repair retry; errors are classified (busy / timeout). */
export async function structured<S extends z.ZodType>(
  model: LanguageModel, schema: S, system: string, prompt: string, timeout: number, providerOptions: CallOptions = GOOGLE_OPTIONS,
): Promise<z.infer<S>> {
  const call = (p: string) =>
    generateText({
      model,
      output: Output.object({ schema }),
      system,
      prompt: p,
      maxOutputTokens: 4096,
      maxRetries: 1,
      timeout,
      providerOptions,
    });
  try {
    try {
      return (await call(prompt)).output as z.infer<S>;
    } catch (e) {
      if (!NoObjectGeneratedError.isInstance(e)) throw e;
      return (await call(prompt + REPAIR_NOTE)).output as z.infer<S>;
    }
  } catch (e) {
    throw classifyAiError(e);
  }
}

export function createGeminiProposer(opts: GeminiOptions): Proposer {
  // Resolve lazily so a missing key fails the call (→ rules-only notice), not construction.
  const modelId = opts.modelId ?? DEFAULT_MODEL;
  return {
    engine: 'gemini',
    model: modelId,
    async propose(req: ProposerRequest): Promise<ProposerModelOutput> {
      const { model } = resolveModel(opts);
      return structured(model, ProposerModelSchema, PROPOSER_SYSTEM_V1, renderProposerPrompt(req), PROPOSER_TIMEOUT_MS);
    },
  };
}

export function createGeminiVerifier(opts: GeminiOptions): Verifier {
  return {
    async verify(req: VerifierRequest): Promise<VerifierModelOutput> {
      const { model } = resolveModel(opts);
      return structured(model, VerifierModelSchema, VERIFIER_SYSTEM, renderVerifierPrompt(req), VERIFIER_TIMEOUT_MS);
    },
  };
}
