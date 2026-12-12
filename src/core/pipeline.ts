/**
 * The analysis pipeline (spec §6.2):
 *   segment → rules (+ optional AI proposer) → L1 anchor → merge → L2a → (optional L2b verifier)
 *   → L3 context + conflicts → L4 status → checklist Missing.
 * Pure and deterministic for a given `now`; offsets are into `text` (masked on the server).
 */
import { fillAnswerCandidates, fillNotice, FILL_NOTICE, FILL_SPEAKER, parseFillReply } from './fill';
import { thirdPartyMentions } from './rules/third-party';
import { checklistFor, detectProjectType, detectProjectTypes, isRetailContext, missingHint, typeForField } from './checklists';
import { displayFor, missingDisplay } from './display';
import { AiBusyError, AiTimeoutError, type Proposer, type Verifier } from './ports';
import { attachQuestions } from './questions';
import type { Candidate, Found } from './rules/candidate';
import { extractRuleCandidates } from './rules/extractors';
import { flag, type Flag } from './rules/flags';
import { anchor, type Anchored } from './rules/layer1';
import { typeCheck } from './rules/layer2a';
import { contextChecks, resolveConflicts } from './rules/layer3';
import { assignStatus, MISSING, reasonText } from './rules/status';
import { PROPOSER_LIMITS } from './schemas';
import { INSTRUCTION_REASON, isInstructionLike } from './text/injection';
import { detectChatSpeakers, segmentText } from './text/segment';
import type {
  AiFallback, AnalysisResult, DocId, FieldKey, HistoryEvent, LedgerItem, Norm, ProjectType, Rejection, Segment, Verification,
} from './types';

export interface AnalyzeInput {
  text: string;
  doc: DocId;
  projectType: ProjectType | 'auto';
  chat: boolean;
  clientSpeaker?: string;
  now: Date;
  /** Reply mode: open questions given to the proposer as targeting context (spec §7.5). */
  openQuestions?: readonly { field: FieldKey; text: string }[];
}

export interface AnalyzeDeps { proposer?: Proposer; verifier?: Verifier }

export const NOTICES = {
  nothingFound: 'Nothing project-related found. Add what you need, by when and for how much.',
  nothingNewInReply: 'No new project details in this reply.',
  oneRequest: 'One request at a time works best.',
  littleMissing: 'Little is missing — you can quote.',
  aiDown: 'AI is unavailable, so these are rules-only results.',
  aiBusy: 'The AI is busy right now (free tier). This result used rules only.',
  aiSlow: 'The AI took too long to answer. This result used rules only.',
  verifierSkipped: 'The support check was skipped; AI items were checked by rules only.',
  assumedClient: (name: string) => `Assumed "${name}" is the client. Change it if that's wrong.`,
} as const;

/** A candidate that passed Layer 1, on its way through the remaining layers. */
interface Working {
  anchored: Anchored;
  field: FieldKey;
  valueSpan: Found;
  quoteSpan: Found;
  foundBy: Array<'rule' | 'ai'>;
  lexicon: boolean;
  norm: Norm | null;
  flags: Flag[];
  polarity: 'required' | 'excluded';
  layer2: Verification['layer2'];
  level: Verification['level'];
  history: HistoryEvent[];
  /** The longest rule match merged into this item; the fallback if a wider AI value is rejected. */
  ruleMatch?: Anchored;
}

const now = () => globalThis.performance?.now() ?? 0;
const overlaps = (a: Found, b: Found) => a.start < b.end && b.start < a.end;
const len = (s: Found) => s.end - s.start;

export async function analyze(input: AnalyzeInput, deps: AnalyzeDeps = {}): Promise<AnalysisResult> {
  const t0 = now();
  const { text: docText, doc } = input;
  const notices: string[] = [];
  const rejections: Rejection[] = [];
  const at = input.now.toISOString();

  // Segments and the client speaker (the speaker always comes from code).
  const segments = segmentText(docText, doc, { chat: input.chat });
  let clientSpeaker = 'client';
  if (input.chat) {
    const speakers = detectChatSpeakers(docText);
    if (input.clientSpeaker) clientSpeaker = input.clientSpeaker;
    else if (speakers.length > 0) {
      clientSpeaker = speakers[0];
      notices.push(NOTICES.assumedClient(clientSpeaker));
    }
  }

  // Candidates: rules always; AI when available.
  const candidates: Candidate[] = extractRuleCandidates(segments, input.now);
  let engine: AnalysisResult['engine'] = 'rules-only';
  let model: string | null = null;
  let projectTypeGuess: ProjectType | null = null;
  let aiFallback: AiFallback | undefined;
  if (deps.proposer) {
    try {
      const out = await deps.proposer.propose({ doc, segments, ...(input.openQuestions?.length ? { openQuestions: input.openQuestions } : {}) });
      engine = deps.proposer.engine;
      model = deps.proposer.model;
      projectTypeGuess = out.projectTypeGuess;
      candidates.push(...limitAiItems(out.items, segments, rejections));
    } catch (e) {
      // Busy (free-tier 429) and slow are worth a retry; the browser offers one (Round 3, I3.f).
      if (e instanceof AiBusyError) {
        aiFallback = { reason: 'busy', ...(e.retryAfterS !== undefined ? { retryAfterS: e.retryAfterS } : {}) };
        notices.push(NOTICES.aiBusy);
      } else if (e instanceof AiTimeoutError) {
        aiFallback = { reason: 'timeout' };
        notices.push(NOTICES.aiSlow);
      } else {
        aiFallback = { reason: 'error' };
        notices.push(NOTICES.aiDown);
      }
    }
  }
  // Answers from the client link, matched to their questions by code (core/fill.ts).
  const fillCandidates = fillAnswerCandidates(docText, segments, candidates);
  if (fillCandidates.length > 0 || segments.some((s) => s.speaker === FILL_SPEAKER)) notices.push(FILL_NOTICE);
  candidates.push(...fillCandidates);
  const tRules = now();

  // Layer 1, then merge overlapping same-field values. Instruction-like segments are quarantined
  // by the segment Layer 1 resolved (not the one the candidate cited): nothing in them is read
  // as a client fact (spec §9).
  const quarantined = new Set(segments.filter((s) => isInstructionLike(s.text)).map((s) => s.id));
  const anchoredAll: Anchored[] = [];
  for (const c of candidates) {
    const r = anchor(c, { docText, doc, segments, clientSpeaker });
    let rejection = r.ok ? null : r.rejection;
    if (r.ok && quarantined.has(r.anchored.segment.id)) {
      const { segment, valueSpan } = r.anchored;
      rejection = { field: c.field, quote: segment.text, value: docText.slice(valueSpan.start, valueSpan.end), layer: 3, reason: INSTRUCTION_REASON };
    }
    if (r.ok && !rejection) anchoredAll.push(r.anchored);
    else if (rejection && !c.lexicon && !rejections.some((x) => sameRejection(x, rejection))) rejections.push(rejection);
  }
  let working = merge(anchoredAll).map((w) => {
    const value = docText.slice(w.valueSpan.start, w.valueSpan.end);
    const t = typeCheck(w.field, value, input.now);
    return { ...w, norm: t.norm, flags: [...t.flags] };
  });

  // Layer 2b: one batched verifier call for every value no rule matched exactly.
  const aiOnly = working.filter((w) => w.level !== 'rule-detected');
  if (deps.verifier && aiOnly.length > 0) {
    try {
      const ids = new Map(aiOnly.map((w, i) => [`c${i + 1}`, w] as const));
      const out = await deps.verifier.verify({
        items: [...ids].map(([id, w]) => ({
          id, field: w.field, value: docText.slice(w.valueSpan.start, w.valueSpan.end), quote: docText.slice(w.quoteSpan.start, w.quoteSpan.end),
        })),
      });
      const verdicts = new Map(out.verdicts.map((v) => [v.id, v] as const));
      const rejected = new Set<Working>();
      for (const [id, w] of ids) {
        const v = verdicts.get(id);
        if (!v || v.verdict === 'unsupported') {
          rejections.push({
            field: w.field,
            quote: docText.slice(w.quoteSpan.start, w.quoteSpan.end),
            value: docText.slice(w.valueSpan.start, w.valueSpan.end),
            layer: 2,
            reason: `Verifier: the quote does not state this (${v ? v.reason : 'no verdict'})`,
          });
          if (w.ruleMatch) revertToRule(w, w.ruleMatch, docText, input.now);
          else rejected.add(w);
        } else {
          w.level = 'ai-verified';
          w.layer2 = v.verdict;
          if (v.verdict === 'partial') w.flags.push(flag('partial_support', `partial:${v.reason}`));
        }
      }
      working = working.filter((w) => !rejected.has(w));
    } catch {
      notices.push(NOTICES.verifierSkipped);
    }
  }

  // Layer 3: context on fact items first; vague words they already explain don't become separate items.
  const consumed: { field: FieldKey; span: Found }[] = [];
  const apply = (w: Working) => {
    const ctx = contextChecks(w.field, w.valueSpan, w.quoteSpan, docText);
    w.flags.push(...ctx.flags);
    w.polarity = ctx.polarity;
    return ctx;
  };
  for (const w of working.filter((x) => !x.lexicon)) {
    for (const span of apply(w).consumed) consumed.push({ field: w.field, span });
  }
  working = working.filter(
    (w) => !w.lexicon || !consumed.some((c) => c.field === w.field && c.span.start === w.valueSpan.start && c.span.end === w.valueSpan.end),
  );
  for (const w of working.filter((x) => x.lexicon)) apply(w);

  const { keep, superseded, conflicts } = resolveConflicts(working, docText);
  for (const w of conflicts) w.flags.push(flag('conflict', 'conflict'));
  for (const { winner, loser } of superseded) {
    winner.history.push({ at, kind: 'superseded', doc, note: `Replaced "${docText.slice(loser.valueSpan.start, loser.valueSpan.end)}"` });
  }

  // Layer 4 → ledger items.
  const items: LedgerItem[] = keep
    .sort((a, b) => a.valueSpan.start - b.valueSpan.start)
    .map((w) => toLedgerItem(w, docText, doc, at));

  // Project type and checklist Missing items.
  const projectType = input.projectType !== 'auto' ? input.projectType : autoType(items, projectTypeGuess);
  // Every deliverable's checklist (Round 3, I2.a): the union, each field once.
  const projectTypes = detectProjectTypes(items, projectType);
  const covered = new Set(items.filter((i) => i.polarity === 'required').map((i) => i.field));
  const retail = isRetailContext(items);
  for (const field of checklistFor(projectTypes)) {
    if (!covered.has(field)) items.push(missingItem(field, typeForField(projectTypes, field), doc, at, retail));
  }

  // Notices.
  const clientItems = items.filter((i) => i.status !== 'missing');
  if (clientItems.length === 0) notices.push(doc === 'request' ? NOTICES.nothingFound : NOTICES.nothingNewInReply);
  if (looksLikeSeveralRequests(docText)) notices.push(NOTICES.oneRequest);
  const missingCount = items.length - clientItems.length;
  if (missingCount <= 2 && clientItems.filter((i) => i.status === 'confirmed').length >= 4) notices.push(NOTICES.littleMissing);

  // Client-link reply: how many questions came back answered, and how many of those are now Confirmed.
  const fill = parseFillReply(docText);
  if (fill) {
    const inAnswer = (i: LedgerItem) => i.quoteSpan !== null && fill.answers.some((a) => a.start <= i.quoteSpan!.start && i.quoteSpan!.start < a.end);
    const confirmed = new Set(items.filter((i) => i.status === 'confirmed' && i.source === 'client' && inAnswer(i)).map((i) => i.field)).size;
    const at = notices.indexOf(FILL_NOTICE);
    const counted = fillNotice({ asked: fill.asked, answered: fill.answers.length, confirmed });
    if (at >= 0) notices[at] = counted;
    else notices.push(counted);
  }

  // Provenance (Round 3): a point quoted from transcribed text says so wherever it is shown.
  for (const it of items) {
    const at = it.quoteSpan?.start;
    const seg = at === undefined ? undefined : segments.find((s) => s.transcribed && s.span.start <= at && at < s.span.end);
    if (seg?.transcribed) it.transcribed = seg.transcribed;
  }

  const asked = attachQuestions(items, projectType, projectTypes, thirdPartyMentions(segments, clientSpeaker));
  const tEnd = now();
  return {
    projectType,
    projectTypes,
    projectTypeSource: input.projectType === 'auto' ? 'auto' : 'user',
    segments,
    items: asked.items,
    rejections,
    questions: asked.questions,
    engine,
    model,
    notices,
    timingsMs: { rules: Math.round(tRules - t0), verify: Math.round(tEnd - tRules), total: Math.round(tEnd - t0) },
    ...(aiFallback ? { aiFallback } : {}),
  };
}

// ---------- helpers ----------

/** "I", "we", "main"… say who, not what: never a value on their own (e.g. "Content: I"). */
const PRONOUN_ONLY = /^\s*(?:i|me|we|us|you|they|them|he|she|main|mai|mein|hum|ham|aap|मैं|हम|आप)\s*$/iu;

function limitAiItems(items: readonly { field: FieldKey; segmentId: string; quote: string; value: string }[], segments: readonly Segment[], rejections: Rejection[]): Candidate[] {
  const ids = new Set(segments.map((s) => s.id));
  const out: Candidate[] = [];
  items.forEach((it, i) => {
    const reject = (reason: string) => rejections.push({ field: it.field, quote: it.quote, value: it.value, layer: 1, reason });
    if (i >= PROPOSER_LIMITS.maxItems) return reject('Over the item limit');
    if (!ids.has(it.segmentId)) return reject('Cited a segment that does not exist');
    if (it.quote.length > PROPOSER_LIMITS.maxQuoteChars) return reject('Quote is too long');
    if (it.value.length > PROPOSER_LIMITS.maxValueChars) return reject('Value is too long');
    if (!it.value.trim() || !it.quote.trim()) return reject('Empty quote or value');
    if (PRONOUN_ONLY.test(it.value)) return reject('Value is only a pronoun; it does not state the fact');
    out.push({ field: it.field, segmentId: it.segmentId, quote: it.quote, value: it.value, foundBy: ['ai'] });
  });
  return out;
}

const sameRejection = (a: Rejection, b: Rejection) =>
  a.field === b.field && a.quote === b.quote && a.value === b.value && a.layer === b.layer && a.reason === b.reason;

const sameSpan = (a: Found, b: Found) => a.start === b.start && a.end === b.end;
const isRule = (a: Anchored) => a.candidate.foundBy.includes('rule');

/**
 * Same field + overlapping value spans → one item; the longest value wins; foundBy is the union.
 * The item is `rule-detected` only when a rule matched the winning value exactly. When a wider AI
 * value wins over a rule sub-span ("website redesign" over "website"), it is checked like an AI value.
 */
function merge(anchored: readonly Anchored[]): Working[] {
  const out: Working[] = [];
  for (const a of anchored) {
    const field = a.candidate.field;
    const existing = out.find((w) => w.field === field && overlaps(w.valueSpan, a.valueSpan));
    const foundBy = a.candidate.foundBy;
    if (existing && isRule(a) && (!existing.ruleMatch || len(a.valueSpan) > len(existing.ruleMatch.valueSpan))) existing.ruleMatch = a;
    if (existing) {
      for (const f of foundBy) if (!existing.foundBy.includes(f)) existing.foundBy.push(f);
      existing.foundBy.sort((x, y) => (x === 'rule' ? -1 : y === 'rule' ? 1 : 0));
      existing.lexicon = existing.lexicon && !!a.candidate.lexicon;
      if (len(a.valueSpan) > len(existing.valueSpan)) {
        existing.anchored = a;
        existing.valueSpan = a.valueSpan;
        existing.quoteSpan = a.quoteSpan;
        // The wider value may now cover other items of this field ("Android and iOS" over a separate
        // "iOS"): fold them in, so one stretch of text is never two notes.
        for (let k = out.length - 1; k >= 0; k--) {
          const o = out[k];
          if (o === existing || o.field !== field || !overlaps(o.valueSpan, existing.valueSpan)) continue;
          for (const f of o.foundBy) if (!existing.foundBy.includes(f)) existing.foundBy.push(f);
          existing.foundBy.sort((x, y) => (x === 'rule' ? -1 : y === 'rule' ? 1 : 0));
          existing.lexicon = existing.lexicon && o.lexicon;
          if (o.ruleMatch && (!existing.ruleMatch || len(o.ruleMatch.valueSpan) > len(existing.ruleMatch.valueSpan))) existing.ruleMatch = o.ruleMatch;
          out.splice(k, 1);
        }
      }
      continue;
    }
    const rule = foundBy.includes('rule');
    out.push({
      anchored: a, field, valueSpan: a.valueSpan, quoteSpan: a.quoteSpan, foundBy: [...foundBy],
      lexicon: !!a.candidate.lexicon, norm: null, flags: [], polarity: 'required',
      layer2: rule ? 'rules-only' : 'skipped', level: rule ? 'rule-detected' : 'rule-checked', history: [],
      ...(rule ? { ruleMatch: a } : {}),
    });
  }
  for (const w of out) {
    const exact = w.ruleMatch && sameSpan(w.ruleMatch.valueSpan, w.valueSpan);
    w.layer2 = exact ? 'rules-only' : 'skipped';
    w.level = exact ? 'rule-detected' : 'rule-checked';
  }
  return out;
}

/** A wider AI value the verifier rejected: fall back to the exact rule match inside it. */
function revertToRule(w: Working, rule: Anchored, docText: string, now: Date): void {
  w.anchored = rule;
  w.valueSpan = rule.valueSpan;
  w.quoteSpan = rule.quoteSpan;
  w.foundBy = ['rule'];
  w.layer2 = 'rules-only';
  w.level = 'rule-detected';
  const t = typeCheck(w.field, docText.slice(rule.valueSpan.start, rule.valueSpan.end), now);
  w.norm = t.norm;
  w.flags = [...t.flags];
}

function toLedgerItem(w: Working, docText: string, doc: DocId, at: string): LedgerItem {
  const decision = assignStatus(w.flags);
  const value = docText.slice(w.valueSpan.start, w.valueSpan.end);
  return {
    id: `${doc}:${w.field}:${w.valueSpan.start}`,
    field: w.field,
    status: decision.status,
    reasonCode: decision.reasonCode,
    reason: reasonText(decision.reasonCode, decision.flag, undefined, w.field),
    value,
    norm: w.norm,
    polarity: w.polarity,
    quote: docText.slice(w.quoteSpan.start, w.quoteSpan.end),
    quoteSpan: { doc, ...w.quoteSpan },
    valueSpan: { doc, ...w.valueSpan },
    speaker: w.anchored.segment.speaker,
    display: displayFor(w.field, value, w.norm, w.polarity),
    foundBy: w.foundBy,
    source: 'client',
    verification: { layer1: w.anchored.layer1, layer2: w.layer2, layer3: w.flags.map((f) => f.tag), level: w.level },
    questionIds: [],
    history: [{ at, kind: 'created', to: decision.status, doc }, ...w.history],
  };
}

function missingItem(field: FieldKey, type: ProjectType, doc: DocId, at: string, retail: boolean): LedgerItem {
  return {
    id: `missing:${field}`,
    field,
    status: MISSING.status,
    reasonCode: MISSING.reasonCode,
    reason: reasonText(MISSING.reasonCode, null, missingHint(type, field, retail)),
    value: null,
    norm: null,
    polarity: 'required',
    quote: null,
    quoteSpan: null,
    valueSpan: null,
    speaker: null,
    display: missingDisplay(field, type),
    foundBy: [],
    source: 'checklist',
    verification: { layer1: 'n/a', layer2: 'skipped', layer3: [], level: 'none' },
    questionIds: [],
    history: [{ at, kind: 'created', to: MISSING.status, doc }],
  };
}

function autoType(items: readonly LedgerItem[], guess: ProjectType | null): ProjectType {
  const detected = detectProjectType(items);
  return detected === 'general' && guess ? guess : detected;
}

const GREETING_LINE = /^\s*(hi|hello|hey|dear|namaste|good (?:morning|afternoon|evening))(?![\p{L}\p{M}\p{N}])/imu;
const SEPARATOR_LINE = /^\s*(?:-{3,}|={3,}|_{3,}|\*{3,})\s*$/mu;

function looksLikeSeveralRequests(text: string): boolean {
  const greetings = text.split(/\r?\n/u).filter((l) => GREETING_LINE.test(l)).length;
  return SEPARATOR_LINE.test(text) || greetings >= 2;
}
