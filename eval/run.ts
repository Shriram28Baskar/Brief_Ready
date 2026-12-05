/**
 * Evaluation harness (spec §10.3). Runs every labelled case twice, with AI and rules-only,
 * and writes eval/results.json + docs/EVALUATION.md. Every number on /evidence comes from here.
 *
 *   pnpm eval:offline   # AI = recorded responses (fixtures/ai); no network; deterministic.
 *                       # Writes eval/results.json + docs/EVALUATION.md (the committed numbers).
 *   pnpm eval           # AI = live Gemini (needs GEMINI_API_KEY); paced for the free tier.
 *                       # Writes eval/results.live.json, shown beside the offline numbers.
 *
 * Hard assertion: every accepted quote/value is found verbatim at its offsets (100%), else exit 1.
 */
import { existsSync, writeFileSync } from 'node:fs';
import { createGeminiProposer, createGeminiVerifier, DEFAULT_MODEL } from '../src/ai/gemini';
import { PROPOSER_VERSION, VERIFIER_VERSION } from '../src/ai/prompts';
import { fsStore, replayProposer, replayVerifier } from '../src/ai/replay';
import type { AnalyzeDeps } from '../src/core/pipeline';
import type { Proposer, Verifier } from '../src/core/ports';
import { loadCases, type CaseSet } from './cases';
import { renderMarkdown } from './report';
import { scoreCase, summarise, type CaseScore, type SetSummary } from './metrics';
import { runReplyChecks } from './replies';

const offline = process.argv.includes('--offline');
if (!offline && existsSync('.env.local')) process.loadEnvFile('.env.local');
const modelId = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;

let aiDeps: AnalyzeDeps;
let pausedMs = 0;
if (offline) {
  const store = fsStore();
  aiDeps = { proposer: replayProposer(store, modelId), verifier: replayVerifier(store, modelId) };
} else {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    console.error('eval: GEMINI_API_KEY is not set. Use pnpm eval:offline for recorded responses.');
    process.exit(1);
  }
  let calls = 0;
  const pace = async () => {
    if (calls++ === 0) return;
    const t = performance.now();
    await new Promise((r) => setTimeout(r, 4500));
    pausedMs += performance.now() - t; // free-tier pacing is not latency
  };
  const p = createGeminiProposer({ apiKey, modelId });
  const v = createGeminiVerifier({ apiKey, modelId });
  const proposer: Proposer = { engine: 'gemini', model: modelId, propose: async (r) => (await pace(), p.propose(r)) };
  const verifier: Verifier = { verify: async (r) => (await pace(), v.verify(r)) };
  aiDeps = { proposer, verifier };
}

type Engine = 'ai' | 'rules';
const sets: Exclude<CaseSet, 'sample'>[] = ['dev', 'held-out'];
const scores: Record<string, Record<Engine, CaseScore[]>> = {};
const aiFailures: string[] = [];

const cases = (await loadCases()).filter((c) => c.label);
for (const set of sets) {
  scores[set] = { ai: [], rules: [] };
  for (const c of cases.filter((x) => x.set === set)) {
    for (const engine of ['ai', 'rules'] as Engine[]) {
      const t = performance.now();
      const paused0 = pausedMs;
      const r = await c.run(engine === 'ai' ? aiDeps : {});
      const wall = Math.round(performance.now() - t - (pausedMs - paused0));
      if (engine === 'ai' && r.engine === 'rules-only') aiFailures.push(c.id);
      if (engine === 'ai' && r.notices.some((n) => /support check was skipped/u.test(n))) aiFailures.push(`${c.id} (verifier)`);
      const s = scoreCase(c.label!, r, r.maskedText);
      scores[set][engine].push({ ...s, totalMs: offline ? s.totalMs : wall });
    }
    process.stdout.write('.');
  }
}
console.log();

const summary: Record<string, Record<Engine, SetSummary>> = {};
for (const set of sets) summary[set] = { ai: summarise(scores[set].ai), rules: summarise(scores[set].rules) };

const replies = await runReplyChecks(offline ? aiDeps : {});

const results = {
  generatedAt: new Date().toISOString(),
  mode: offline ? 'offline (recorded AI responses)' : 'live',
  model: modelId,
  promptVersions: { proposer: PROPOSER_VERSION, verifier: VERIFIER_VERSION },
  labelling: 'Single-pass labels written before the AI runs; no inter-rater check; small samples.',
  aiFailures,
  summary,
  replies,
  cases: Object.fromEntries(sets.map((set) => [set, scores[set]])),
};

if (offline) {
  writeFileSync('eval/results.json', `${JSON.stringify(results, null, 2)}\n`, 'utf8');
  writeFileSync('docs/EVALUATION.md', renderMarkdown(results), 'utf8');
} else {
  writeFileSync('eval/results.live.json', `${JSON.stringify(results, null, 2)}\n`, 'utf8');
}

const fidelityOk = sets.every((s) => (['ai', 'rules'] as Engine[]).every((e) => summary[s][e].quoteFidelity.hit === summary[s][e].quoteFidelity.n));
for (const set of sets) {
  const a = summary[set].ai;
  const r = summary[set].rules;
  console.log(`${set.padEnd(9)} n=${a.cases}  status acc AI ${a.statusAccuracy.pct}% vs rules ${r.statusAccuracy.pct}%  missing recall ${a.missingRecall.pct}%  vague recall ${a.vagueRecall.pct}%  unlabelled confirmed ${a.unlabelledConfirmed.length}`);
}
console.log(`replies: ${replies.passed}/${replies.total} transition checks passed`);
if (aiFailures.length) console.log(`AI fell back for: ${aiFailures.join(', ')}`);
console.log(`quote fidelity: ${fidelityOk ? '100% (hard assertion passed)' : 'FAILED'}`);
console.log(offline ? 'wrote eval/results.json and docs/EVALUATION.md' : 'wrote eval/results.live.json');
process.exit(fidelityOk ? 0 : 1);
