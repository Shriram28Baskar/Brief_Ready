/**
 * Picks the AI ports for a request from AI_MODE (spec §7.3):
 * - replay: recorded responses only (tests, e2e, offline eval); missing → rules-only notice.
 * - record: live Gemini, every response written to fixtures/ai (record script only).
 * - live (default): recorded response if one exists (samples), else live Gemini.
 * With no API key in live mode the proposer call fails and the pipeline falls back to rules.
 */
import type { AnalyzeDeps } from '@/core/pipeline';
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
    default:
      return {
        proposer: replayFirstProposer(store, modelId, createGeminiProposer(gemini)),
        verifier: replayFirstVerifier(store, modelId, createGeminiVerifier(gemini)),
      };
  }
}
