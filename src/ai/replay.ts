/**
 * Recorded AI responses (spec §7.3). Key = sha256(prompt version + model + rendered prompt),
 * where the rendered prompt is the segmented (masked) text. `record` writes fixtures from live
 * calls; `replay` reads them. Fixtures are written only by the record script, never by hand.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Proposer, ProposerRequest, Verifier, VerifierRequest } from '@/core/ports';
import { ProposerModelSchema, VerifierModelSchema, type ProposerModelOutput, type VerifierModelOutput } from '@/core/schemas';
import { PROPOSER_VERSION, renderProposerPrompt, renderVerifierPrompt, VERIFIER_VERSION } from './prompts';

export type FixtureKind = 'proposer' | 'verifier';

export interface Fixture { kind: FixtureKind; version: string; model: string; output: unknown }

export interface FixtureStore {
  read(key: string): Fixture | null;
  write(key: string, fixture: Fixture): void;
}

export class MissingFixtureError extends Error {
  constructor(kind: FixtureKind, key: string) {
    super(`No recorded ${kind} response for key ${key.slice(0, 12)}… (run pnpm record)`);
    this.name = 'MissingFixtureError';
  }
}

export function fixtureKey(version: string, model: string, prompt: string): string {
  return createHash('sha256').update(`${version}\n${model}\n${prompt}`, 'utf8').digest('hex');
}

export const proposerKey = (model: string, req: ProposerRequest) => fixtureKey(PROPOSER_VERSION, model, renderProposerPrompt(req));
export const verifierKey = (model: string, req: VerifierRequest) => fixtureKey(VERIFIER_VERSION, model, renderVerifierPrompt(req));

export const FIXTURE_DIR = join(process.cwd(), 'fixtures', 'ai');

export function fsStore(dir = FIXTURE_DIR): FixtureStore {
  return {
    read(key) {
      try {
        return JSON.parse(readFileSync(join(dir, `${key}.json`), 'utf8')) as Fixture;
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null;
        throw e;
      }
    },
    write(key, fixture) {
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, `${key}.json`), `${JSON.stringify(fixture, null, 2)}\n`, 'utf8');
    },
  };
}

function readProposer(store: FixtureStore, model: string, req: ProposerRequest): ProposerModelOutput | null {
  const f = store.read(proposerKey(model, req));
  return f ? ProposerModelSchema.parse(f.output) : null;
}

function readVerifier(store: FixtureStore, model: string, req: VerifierRequest): VerifierModelOutput | null {
  const f = store.read(verifierKey(model, req));
  return f ? VerifierModelSchema.parse(f.output) : null;
}

/** Replay only: a missing fixture throws (the pipeline then falls back to rules with a notice). */
export function replayProposer(store: FixtureStore, model: string): Proposer {
  return {
    engine: 'replay',
    model,
    async propose(req) {
      const out = readProposer(store, model, req);
      if (!out) throw new MissingFixtureError('proposer', proposerKey(model, req));
      return out;
    },
  };
}

export function replayVerifier(store: FixtureStore, model: string): Verifier {
  return {
    async verify(req) {
      const out = readVerifier(store, model, req);
      if (!out) throw new MissingFixtureError('verifier', verifierKey(model, req));
      return out;
    },
  };
}

/** Calls the live proposer and stores its parsed output under the replay key. */
export function recordingProposer(live: Proposer, store: FixtureStore, model: string): Proposer {
  return {
    engine: live.engine,
    model,
    async propose(req) {
      const output = await live.propose(req);
      store.write(proposerKey(model, req), { kind: 'proposer', version: PROPOSER_VERSION, model, output });
      return output;
    },
  };
}

export function recordingVerifier(live: Verifier, store: FixtureStore, model: string): Verifier {
  return {
    async verify(req) {
      const output = await live.verify(req);
      store.write(verifierKey(model, req), { kind: 'verifier', version: VERIFIER_VERSION, model, output });
      return output;
    },
  };
}

/**
 * Live mode: a recorded response (the built-in samples) is replayed and labelled
 * "Sample · recorded AI"; anything else goes to the live model. `engine` reports which one
 * answered the last call; instances are created per request.
 */
export function replayFirstProposer(store: FixtureStore, model: string, live: Proposer): Proposer {
  let engine: Proposer['engine'] = live.engine;
  let answeredBy: string | null = model;
  return {
    get engine() { return engine; },
    get model() { return answeredBy; },
    async propose(req) {
      const out = readProposer(store, model, req);
      if (out) {
        engine = 'replay';
        answeredBy = model;
        return out;
      }
      const res = await live.propose(req);
      // Read after the call: a gateway proposer names the model that answered (primary or backup).
      engine = live.engine;
      answeredBy = live.model;
      return res;
    },
  };
}

export function replayFirstVerifier(store: FixtureStore, model: string, live: Verifier): Verifier {
  return {
    async verify(req) {
      return readVerifier(store, model, req) ?? live.verify(req);
    },
  };
}
