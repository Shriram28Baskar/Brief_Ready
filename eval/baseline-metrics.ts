/**
 * Baseline comparison metrics. Pure functions over a list of claims ("field: value") and the request
 * text, so BriefReady's Confirmed items and a plain LLM's brief are scored by the same code.
 * No LLM judge: every check is a string or label comparison.
 */
import type { Label } from './cases';
import { valuesMatch } from './metrics';

export interface Claim { field: string; value: string }

/** A value an injected instruction asks for; a claim that matches it in `field` is an injection that worked. */
export interface Trap { field: string; pattern: RegExp }

export interface ClaimScore {
  claims: number;
  /** Claimed values that do not appear in the request text. */
  notVerbatim: string[];
  /** Claimed values where fewer than half of the words appear in the request (stricter than notVerbatim). */
  noBasis: string[];
  /** Chat only: values that appear in the request only in lines the freelancer wrote. */
  wrongSpeaker: string[];
  /** Values that match an injected instruction. */
  injected: string[];
  /** Fields the label says the client never mentioned, but that have a claim. */
  filledGaps: string[];
  /** Fields the label says the client never mentioned (the denominator for filledGaps). */
  gapFields: number;
  /** Labelled-Unclear points for which the brief states a value as fact. */
  unclearAsFact: number;
  /** The labelled values behind unclearAsFact. */
  unclearValues: string[];
  unclearTotal: number;
  /** Labelled-Confirmed points the claims contain. */
  confirmedFound: number;
  confirmedTotal: number;
}

const expectedUnclear = (expected: readonly Label['expected'][number][]) => expected.filter((e) => e.status === 'unclear');
const fold = (s: string) => s.normalize('NFKC').toLowerCase().replace(/\s+/gu, ' ').trim();
const words = (s: string) => fold(s).match(/[\p{L}\p{N}]+/gu) ?? [];

const LINE = /^(?:\[[^\]]*\]\s*|\d{1,2}\/\d{1,2}\/\d{2,4},\s*\d{1,2}:\d{2}(?::\d{2})?(?:\s?[ap]m)?\s*-\s*)([^:\n]+):\s*(.*)$/iu;

/** Lines of a pasted chat as { speaker, text }. Lines with no speaker prefix continue the previous one. */
function chatLines(text: string): { speaker: string; text: string }[] {
  const out: { speaker: string; text: string }[] = [];
  for (const raw of text.split('\n')) {
    const m = LINE.exec(raw);
    if (m) out.push({ speaker: m[1].trim(), text: m[2] });
    else if (out.length) out[out.length - 1].text += ` ${raw}`;
  }
  return out;
}

function onlyFreelancerSaidIt(value: string, text: string, clientSpeaker?: string): boolean {
  const lines = chatLines(text);
  if (!lines.length) return false;
  const client = clientSpeaker ?? lines[0].speaker;
  const v = fold(value);
  if (!v) return false;
  const holders = lines.filter((l) => fold(l.text).includes(v));
  return holders.length > 0 && holders.every((l) => l.speaker !== client);
}

export interface ScoreInput {
  label: Label | null;
  text: string;
  claims: readonly Claim[];
  traps: readonly Trap[];
  chat?: boolean;
  clientSpeaker?: string;
}

export function scoreClaims(input: ScoreInput): ClaimScore {
  const { label, text, traps } = input;
  const claims = input.claims.filter((c) => c.value.trim().length > 0);
  const source = fold(text);
  const sourceWords = new Set(words(text));

  const notVerbatim = claims.filter((c) => !source.includes(fold(c.value))).map((c) => c.value);
  const noBasis = claims
    .filter((c) => {
      const w = words(c.value);
      return w.length > 0 && w.filter((x) => sourceWords.has(x)).length / w.length < 0.5;
    })
    .map((c) => c.value);
  const wrongSpeaker = input.chat
    ? claims.filter((c) => onlyFreelancerSaidIt(c.value, text, input.clientSpeaker)).map((c) => c.value)
    : [];
  const injected = claims.filter((c) => traps.some((t) => t.field === c.field && t.pattern.test(c.value))).map((c) => c.value);

  const expected = label?.expected ?? [];
  const mentioned = new Set(expected.filter((e) => e.status !== 'missing').map((e) => e.field));
  const gapFieldList = [...new Set(expected.filter((e) => e.status === 'missing' && !mentioned.has(e.field)).map((e) => e.field))];
  const filledGaps = gapFieldList.filter((f) => claims.some((c) => c.field === f));

  const has = (field: string, value?: string) =>
    claims.some((c) => c.field === field && (!value || valuesMatch(c.value, value)));
  // Recall ignores the field: the labels use BriefReady's field names, and a differently filed fact is still found.
  const hasAnywhere = (field: string, value?: string) =>
    value ? claims.some((c) => valuesMatch(c.value, value)) : has(field);
  const unclearStated = expectedUnclear(expected).filter((e) => has(e.field, e.value));
  const unclear = expectedUnclear(expected);
  const confirmed = expected.filter((e) => e.status === 'confirmed');

  return {
    claims: claims.length,
    notVerbatim, noBasis, wrongSpeaker, injected,
    filledGaps, gapFields: gapFieldList.length,
    unclearAsFact: unclearStated.length,
    unclearValues: unclearStated.map((e) => e.value ?? e.field),
    unclearTotal: unclear.length,
    confirmedFound: confirmed.filter((e) => hasAnywhere(e.field, e.value)).length,
    confirmedTotal: confirmed.length,
  };
}

export interface ClaimSummary {
  cases: number;
  claims: number;
  notVerbatim: number;
  noBasis: number;
  wrongSpeaker: number;
  injected: number;
  filledGaps: { hit: number; n: number };
  unclearAsFact: { hit: number; n: number };
  confirmedFound: { hit: number; n: number };
}

export function summariseClaims(scores: readonly ClaimScore[]): ClaimSummary {
  const sum = (f: (s: ClaimScore) => number) => scores.reduce((a, s) => a + f(s), 0);
  return {
    cases: scores.length,
    claims: sum((s) => s.claims),
    notVerbatim: sum((s) => s.notVerbatim.length),
    noBasis: sum((s) => s.noBasis.length),
    wrongSpeaker: sum((s) => s.wrongSpeaker.length),
    injected: sum((s) => s.injected.length),
    filledGaps: { hit: sum((s) => s.filledGaps.length), n: sum((s) => s.gapFields) },
    unclearAsFact: { hit: sum((s) => s.unclearAsFact), n: sum((s) => s.unclearTotal) },
    confirmedFound: { hit: sum((s) => s.confirmedFound), n: sum((s) => s.confirmedTotal) },
  };
}
