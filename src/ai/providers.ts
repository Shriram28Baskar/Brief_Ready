/**
 * Picks the AI ports for a request from AI_MODE (spec §7.3):
 * - replay: recorded responses only (tests, e2e, offline eval); missing → rules-only notice.
 * - record: live Gemini, every response written to fixtures/ai (record script only).
 * - live (default): recorded response if one exists (samples), else live Gemini.
 * With no API key in live mode the proposer call fails and the pipeline falls back to rules.
 *
 * Provider (Round 3 improvement 3): AI_PROVIDER=gateway sends live calls through Vercel AI Gateway
 * with zero data retention and a schema-verified backup (src/ai/gateway.ts); AI_PROVIDER=google
 * (default) calls the Gemini API directly. AI_REQUIRE_ZDR=1 refuses direct calls, so a deployment
 * that must not use a retaining tier runs rules-only until the gateway is configured.
 */
import type { AnalyzeDeps } from '@/core/pipeline';
import type { Proposer, Verifier } from '@/core/ports';
import { createGatewayProposer, createGatewayVerifier, DEFAULT_BACKUP, DEFAULT_PRIMARY } from './gateway';
import { createGeminiProposer, createGeminiVerifier, DEFAULT_MODEL } from './gemini';
import {
  fsStore, recordingProposer, recordingVerifier, replayFirstProposer, replayFirstVerifier,
  replayProposer, replayVerifier, type FixtureStore,
} from './replay';

export type AiMode = 'live' | 'replay' | 'record';

export interface AiEnv {
  AI_MODE?: string;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  AI_PROVIDER?: string;
  AI_PRIMARY_MODEL?: string;
  /** A gateway model id, or "none" for no backup. */
  AI_BACKUP_MODEL?: string;
  AI_REQUIRE_ZDR?: string;
}

export class ZdrRequiredError extends Error {
  constructor() {
    super('Zero-retention AI is required (AI_REQUIRE_ZDR=1) but AI_PROVIDER is not "gateway"');
    this.name = 'ZdrRequiredError';
  }
}

/** The live AI for this deployment: gateway (zero retention + backup) or direct Gemini. */
export function liveAi(env: AiEnv): { proposer: Proposer; verifier: Verifier; replayModel: string } {
  if (env.AI_PROVIDER?.trim() === 'gateway') {
    const primary = { id: env.AI_PRIMARY_MODEL?.trim() || DEFAULT_PRIMARY };
    const backupId = env.AI_BACKUP_MODEL?.trim() || DEFAULT_BACKUP;
    const o = { primary, backup: backupId === 'none' ? null : { id: backupId } };
    // Recorded sample responses are keyed by the bare Gemini id.
    return { proposer: createGatewayProposer(o), verifier: createGatewayVerifier(o), replayModel: primary.id.replace(/^google\//u, '') };
  }
  const modelId = env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
  if (env.AI_REQUIRE_ZDR?.trim() === '1') {
    const refuse = async (): Promise<never> => { throw new ZdrRequiredError(); };
    return { proposer: { engine: 'gemini', model: modelId, propose: refuse }, verifier: { verify: refuse }, replayModel: modelId };
  }
  const gemini = { apiKey: env.GEMINI_API_KEY?.trim() || undefined, modelId };
  return { proposer: createGeminiProposer(gemini), verifier: createGeminiVerifier(gemini), replayModel: modelId };
}

export function aiMode(env: AiEnv): AiMode {
  return env.AI_MODE === 'replay' || env.AI_MODE === 'record' ? env.AI_MODE : 'live';
}

export function aiDeps(env: AiEnv, store: FixtureStore = fsStore()): Required<AnalyzeDeps> {
  const modelId = env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
  const gemini = { apiKey: env.GEMINI_API_KEY?.trim() || undefined, modelId };
  switch (aiMode(env)) {
    case 'replay':
      return { proposer: replayProposer(store, modelId), verifier: replayVerifier(store, modelId) };
    case 'record':
      return {
        proposer: recordingProposer(createGeminiProposer(gemini), store, modelId),
        verifier: recordingVerifier(createGeminiVerifier(gemini), store, modelId),
      };
    default: {
      const live = liveAi(env);
      return {
        proposer: replayFirstProposer(store, live.replayModel, live.proposer),
        verifier: replayFirstVerifier(store, live.replayModel, live.verifier),
      };
    }
  }
}
