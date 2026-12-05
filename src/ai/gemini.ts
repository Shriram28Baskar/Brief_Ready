/**
 * Gemini proposer and verifier (spec §7.2–7.3) behind the core's Proposer/Verifier ports.
 * - thinkingLevel 'minimal'; temperature NOT set (Gemini 3 guidance).
 * - Flat model-facing schemas; limits are enforced in core after parsing.
 * - SDK retries once on 429/5xx; we add one repair retry on NoObjectGeneratedError.
 * Never logs prompts or outputs (they contain the client's words).
 */
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { generateText, NoObjectGeneratedError, Output, type LanguageModel } from 'ai';
import type { z } from 'zod';
import type { Proposer, ProposerRequest, Verifier, VerifierRequest } from '@/core/ports';
import { ProposerModelSchema, VerifierModelSchema, type ProposerModelOutput, type VerifierModelOutput } from '@/core/schemas';
import { PROPOSER_SYSTEM_V1, renderProposerPrompt, renderVerifierPrompt, VERIFIER_SYSTEM_V1 } from './prompts';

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

async function structured<S extends z.ZodType>(
  model: LanguageModel, schema: S, system: string, prompt: string, timeout: number,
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
      providerOptions: { google: { thinkingConfig: { thinkingLevel: 'minimal' } } },
    });
  try {
    return (await call(prompt)).output as z.infer<S>;
  } catch (e) {
    if (!NoObjectGeneratedError.isInstance(e)) throw e;
    return (await call(prompt + REPAIR_NOTE)).output as z.infer<S>;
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
      return structured(model, VerifierModelSchema, VERIFIER_SYSTEM_V1, renderVerifierPrompt(req), VERIFIER_TIMEOUT_MS);
    },
  };
}
