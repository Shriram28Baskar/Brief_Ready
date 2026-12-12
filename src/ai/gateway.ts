/**
 * Zero-retention AI through Vercel AI Gateway with a schema-verified backup (Round 3 improvement 3,
 * Round 2 PDF §12 / spec S7). Every call asks the gateway to route only to providers with a
 * zero-data-retention agreement. If the primary model fails for any reason (busy, timeout, error,
 * or output that still fails the Zod schema after the repair retry), the backup model is asked the
 * same question with the same schema. The result reports which one answered. Never logs prompts
 * or outputs.
 */
import type { LanguageModel } from 'ai';
import type { Proposer, ProposerRequest, Verifier, VerifierRequest } from '@/core/ports';
import { ProposerModelSchema, VerifierModelSchema, type ProposerModelOutput, type VerifierModelOutput } from '@/core/schemas';
import { structured, type CallOptions } from './gemini';
import { PROPOSER_SYSTEM_V1, renderProposerPrompt, renderVerifierPrompt, VERIFIER_SYSTEM } from './prompts';

export const DEFAULT_PRIMARY = 'google/gemini-3.5-flash-lite';
export const DEFAULT_BACKUP = 'anthropic/claude-haiku-5.5';
// Primary + backup must fit the route's 60 s limit with the verifier: 15 + 15 + 8 + 8 = 46 s.
export const GATEWAY_PROPOSER_TIMEOUT_MS = 15_000;
export const GATEWAY_VERIFIER_TIMEOUT_MS = 8_000;

export interface GatewayModel {
  /** Gateway model id, e.g. "google/gemini-3.5-flash-lite"; a plain string routes through the gateway. */
  id: string;
  /** Injected in tests; defaults to the id string. */
  model?: LanguageModel;
}

export interface GatewayOptions { primary: GatewayModel; backup: GatewayModel | null }

/** Zero retention on every call; Gemini also keeps thinkingLevel minimal and no temperature. */
export function gatewayCallOptions(id: string): CallOptions {
  return {
    gateway: { zeroDataRetention: true },
    ...(id.startsWith('google/') ? { google: { thinkingConfig: { thinkingLevel: 'minimal' } } } : {}),
  };
}

export const engineOf = (id: string): Proposer['engine'] => (id.startsWith('anthropic/') ? 'claude' : 'gemini');

async function withBackup<T>(o: GatewayOptions, call: (m: GatewayModel) => Promise<T>): Promise<{ out: T; by: GatewayModel }> {
  try {
    return { out: await call(o.primary), by: o.primary };
  } catch (primaryError) {
    if (!o.backup) throw primaryError;
    // The backup's own failure is the one reported; the pipeline then falls back to rules.
    return { out: await call(o.backup), by: o.backup };
  }
}

/** One proposer per request: `engine`/`model` name whichever model answered the last call. */
export function createGatewayProposer(o: GatewayOptions): Proposer {
  const p = {
    engine: engineOf(o.primary.id),
    model: o.primary.id as string | null,
    async propose(req: ProposerRequest): Promise<ProposerModelOutput> {
      const prompt = renderProposerPrompt(req);
      const { out, by } = await withBackup(o, (m) =>
        structured(m.model ?? m.id, ProposerModelSchema, PROPOSER_SYSTEM_V1, prompt, GATEWAY_PROPOSER_TIMEOUT_MS, gatewayCallOptions(m.id)));
      p.engine = engineOf(by.id);
      p.model = by.id;
      return out;
    },
  };
  return p;
}

export function createGatewayVerifier(o: GatewayOptions): Verifier {
  return {
    async verify(req: VerifierRequest): Promise<VerifierModelOutput> {
      const prompt = renderVerifierPrompt(req);
      return (await withBackup(o, (m) =>
        structured(m.model ?? m.id, VerifierModelSchema, VERIFIER_SYSTEM, prompt, GATEWAY_VERIFIER_TIMEOUT_MS, gatewayCallOptions(m.id)))).out;
    },
  };
}
