/**
 * Records live Gemini responses into fixtures/ai/ (spec §7.3) for the built-in samples and the
 * eval sets. It runs the same path as the server (mask → segment → pipeline), so the replay keys
 * match what the API computes. Inputs already recorded are skipped unless --force is given.
 *
 *   pnpm record            # record what is missing
 *   pnpm record --force    # re-record everything (changes eval numbers; commit with care)
 *
 * Needs GEMINI_API_KEY (read from .env.local). Prints ids and counts only, never text.
 */
import { existsSync } from 'node:fs';
import { createGeminiProposer, createGeminiVerifier, DEFAULT_MODEL } from '../src/ai/gemini';
import {
  fsStore, recordingProposer, recordingVerifier, replayFirstProposer, replayFirstVerifier,
} from '../src/ai/replay';
import type { Proposer, Verifier } from '../src/core/ports';
import { loadCases } from '../eval/cases';
import { readReplyCases, runReplyCase } from '../eval/replies';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');
const force = process.argv.includes('--force');
const apiKey = process.env.GEMINI_API_KEY?.trim();
const modelId = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
if (!apiKey) {
  console.error('record: GEMINI_API_KEY is not set (.env.local). Nothing recorded.');
  process.exit(1);
}

const store = fsStore();
const PAUSE_MS = 4500; // stays under a 15 RPM free-tier limit

let calls = 0;
const pace = async () => {
  if (calls++ > 0) await new Promise((r) => setTimeout(r, PAUSE_MS));
};
const gemini = { proposer: createGeminiProposer({ apiKey, modelId }), verifier: createGeminiVerifier({ apiKey, modelId }) };
const paced: { proposer: Proposer; verifier: Verifier } = {
  proposer: { engine: 'gemini', model: modelId, propose: async (r) => (await pace(), gemini.proposer.propose(r)) },
  verifier: { verify: async (r) => (await pace(), gemini.verifier.verify(r)) },
};
const live = {
  proposer: recordingProposer(paced.proposer, store, modelId),
  verifier: recordingVerifier(paced.verifier, store, modelId),
};
const deps = force ? live : {
  proposer: replayFirstProposer(store, modelId, live.proposer),
  verifier: replayFirstVerifier(store, modelId, live.verifier),
};

let failed = 0;
const cases = await loadCases();
for (const c of cases) {
  const before = calls;
  try {
    const r = await c.run(deps);
    const aiDown = r.notices.some((n: string) => /AI is unavailable|support check was skipped/u.test(n));
    if (aiDown) failed++;
    console.log(`${c.id.padEnd(28)} ${calls - before} live call(s)  engine=${r.engine}${aiDown ? '  FAILED (see notices)' : ''}`);
  } catch (e) {
    failed++;
    console.log(`${c.id.padEnd(28)} ERROR ${(e as Error).name}`);
  }
}
for (const c of readReplyCases()) {
  const before = calls;
  try {
    const r = await runReplyCase(c, deps);
    const down = r.engines.includes('rules-only');
    if (down) failed++;
    console.log(`${c.id.padEnd(28)} ${calls - before} live call(s)  engines=${r.engines.join('+')}${down ? '  FAILED' : ''}`);
  } catch (e) {
    failed++;
    console.log(`${c.id.padEnd(28)} ERROR ${(e as Error).name}`);
  }
}
console.log(`\nmodel ${modelId}: ${calls} live call(s), ${failed} case(s) failed.`);
process.exit(failed ? 1 : 0);
