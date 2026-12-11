/**
 * Eval and recording inputs (spec §10.3): built-in samples, the labelled dev and held-out sets.
 * Every case runs the server path: mask (as the browser does) → pipeline on masked text.
 * Labels: { id, text, projectType, chat, clientSpeaker?, expectedType?, expected: [{ field, status, value?, ... }] }.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { AnalyzeDeps } from '../src/core/pipeline';
import { analyze } from '../src/core/pipeline';
import { maskText } from '../src/core/text/masking';
import type { AnalysisResult, FieldKey, ProjectType, Status } from '../src/core/types';
import { SAMPLES } from '../src/ui/samples';

/** Fixed analysis date so year-less dates resolve the same way on every run. */
export const EVAL_NOW = new Date('2026-12-05T00:00:00.000Z');

export interface Expected {
  field: FieldKey;
  status: Status;
  value?: string;
  polarity?: 'required' | 'excluded';
  vague?: boolean;
  conflict?: boolean;
}

export interface Label {
  id: string;
  text: string;
  projectType: ProjectType | 'auto';
  chat: boolean;
  clientSpeaker?: string;
  expectedType?: ProjectType;
  /** Round 3, I2: every type in a bundled request, primary first. */
  expectedTypes?: ProjectType[];
  notes?: string;
  expected: Expected[];
}

export type CaseSet = 'sample' | 'dev' | 'held-out';

export interface RunnableCase {
  id: string;
  set: CaseSet;
  label: Label | null;
  /** Analyses the masked text; also returns the masked text (offsets refer to it). */
  run(deps: AnalyzeDeps): Promise<AnalysisResult & { maskedText: string }>;
}

const EVAL_DIR = join(process.cwd(), 'eval');

export function readLabels(set: 'dev' | 'held-out'): Label[] {
  const dir = join(EVAL_DIR, set);
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')) as Label);
}

function runnable(id: string, set: CaseSet, input: Omit<Label, 'id' | 'expected'>, label: Label | null): RunnableCase {
  return {
    id, set, label,
    async run(deps) {
      const maskedText = maskText(input.text).masked;
      const r = await analyze(
        { text: maskedText, doc: 'request', projectType: input.projectType, chat: input.chat, clientSpeaker: input.clientSpeaker, now: EVAL_NOW },
        deps,
      );
      return { ...r, maskedText };
    },
  };
}

export async function loadCases(): Promise<RunnableCase[]> {
  const samples = SAMPLES.map((s) => runnable(`sample-${s.id}`, 'sample', s, null));
  const labelled = (['dev', 'held-out'] as const).flatMap((set) => readLabels(set).map((l) => runnable(l.id, set, l, l)));
  return [...samples, ...labelled];
}
