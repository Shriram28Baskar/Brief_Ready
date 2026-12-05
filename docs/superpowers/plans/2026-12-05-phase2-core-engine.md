# Phase 2 — Rules-only Core Engine Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A pure-TypeScript `analyze()` in `src/core` that turns masked request text into a verified ledger (Confirmed / Unclear / Missing + rejections) with no AI.

**Architecture:** `segment → rule extractors → (optional proposer) → merge → L1 anchor → L2a type-check → (optional verifier) → L3 context → L4 status → checklist Missing`. Every candidate, rule or AI, goes through the same layers. Offsets are always into the masked text. AI is injected through the `Proposer`/`Verifier` ports and is absent in this phase.

**Tech Stack:** TypeScript strict, Vitest 5, fast-check 4, Zod 4. `src/core` has no React/Next/AI imports.

**Spec:** `docs/BUILD_SPEC.md` §6.1–6.5, §7.6, §9, §11. Decisions: `docs/DECISIONS.md`.

## Global Constraints
- All regexes over user text use the `u` flag. Word boundaries are `(?<![\p{L}\p{M}\p{N}])…(?![\p{L}\p{M}\p{N}])`, never `\b`. `\p{M}` is added because Devanagari vowel signs are combining marks.
- `quote` and `value` on ledger items are always `docText.slice(span)`, never a candidate's string.
- Status is assigned only in `src/core/rules/status.ts`.
- A vague term affects only the fields in its lexicon `fieldsAffected`.
- Core functions take `now: Date` as a parameter and never read the clock. Output is deterministic.
- Limits: 15–6,000 chars (`schemas.ts`).

## Review Focus
1. A value that occurs twice in a segment ("site … site"): the highlight must land on the occurrence the rule found. Candidates carry `valueHint` offsets (Task 6 test).
2. Placeholders (`[PHONE_1]`) inside a quote: matching and offset mapping must survive them (Task 1 and Task 3 tests).
3. Smart quotes, double spaces and line breaks in the source while the candidate quote is plain: L1 match → `repaired: false` with exact source offsets (Task 3).
4. A freelancer line in a chat that states a budget: never in the ledger, always in `rejections` with "Said by …" (Task 7 test).
5. Empty, gibberish or injection-only text: zero client items, all applicable fields Missing, notice "Nothing project-related found" (Task 9 test).

---

### Task 1: Masking (`src/core/text/masking.ts`), parallel
**Interfaces (produces):**
```ts
export type ProtectedKind = 'money' | 'date' | 'count';
export interface ProtectedSpan { start: number; end: number; kind: ProtectedKind }
export interface MaskEntry { kind: 'EMAIL' | 'LINK' | 'PHONE'; placeholder: string; origStart: number; origEnd: number; maskedStart: number; maskedEnd: number }
export interface MaskResult { masked: string; entries: MaskEntry[] }
export function findProtectedSpans(text: string): ProtectedSpan[];
export function maskText(original: string): MaskResult;
export function toOriginalOffset(entries: MaskEntry[], maskedOffset: number, edge: 'start' | 'end'): number;
export function toOriginalSpan(entries: MaskEntry[], span: { start: number; end: number }): { start: number; end: number };
```
Placeholders are `[EMAIL_n]`, `[LINK_n]`, `[PHONE_n]`, numbered per kind from 1. Phones: `+91`/`0` prefix, 10-digit mobiles starting 6–9, and generic runs of 8–15 digits with spaces/dashes. Nothing inside a protected span is masked. An offset inside a placeholder maps to `origStart` (start edge) or `origEnd` (end edge).
- [ ] Tests (`tests/core/text/masking.test.ts`): email/URL/phone masked with correct placeholders; `₹1,50,000`, `Rs 25000`, `1,50,00,000`, `20/12/2026`, `2026-12-20` unchanged; `+91 98765 43210`, `09876543210` masked; round-trip property (fast-check): for any text built from safe words + PII tokens, mapping each placeholder span back gives the original token, and text outside placeholders is unchanged.
- [ ] Implement, run, commit `feat(core): mask emails, links and phones while protecting money and dates`.

### Task 2: Segmentation (`src/core/text/segment.ts`), parallel
**Interfaces (produces):**
```ts
export interface SegmentOptions { chat: boolean }
export function segmentText(text: string, doc: DocId, opts: SegmentOptions): Segment[];
export function detectChatSpeakers(text: string): string[]; // [] when not chat-like
```
IDs are `S1…` for `request` and `R{n}-S1…` for `reply-n`. Non-chat text gets speaker `client`. Chat formats: `[dd/mm/yy, hh:mm:ss] Name: msg`, `dd/mm/yyyy, hh:mm - Name: msg`, and generic `Name: msg` when ≥2 lines share it. Continuation lines belong to the previous speaker. Lines are split into sentences at `.?!।` followed by whitespace or end. Sentences are not split after `Rs.`, `e.g.`, `i.e.`, `Mr.`, `Dr.`, `No.`, `approx.`, `vs.`, or between digits (`2.5`, `Next.js`). Segment text is trimmed, `span` points exactly at it, and `text === source.slice(span.start, span.end)`.
- [ ] Tests (`tests/core/text/segment.test.ts`): both WhatsApp formats, generic `Name:`, plain text, Devanagari `।`, `Rs. 500` not split, reply ids, and the span invariant for every segment.
- [ ] Implement, run, commit `feat(core): segment requests into sentences and chat speakers`.

### Task 3: Normalise + match (`src/core/text/normalize.ts`, `src/core/text/match.ts`), parallel
**Interfaces (produces):**
```ts
export interface NormalizedText { text: string; starts: number[]; ends: number[] } // original [start,end) for each output char
export function normalizeForMatch(input: string): NormalizedText; // NFKC, curly→straight quotes, dashes→'-', whitespace runs→' ', lowercase
export interface Found { start: number; end: number }
export function findNormalized(haystack: string, needle: string, from?: number, to?: number): Found | null; // original offsets
export function findQuote(haystack: string, quote: string, within?: Found): (Found & { repaired: boolean }) | null; // trims punctuation/ellipsis → repaired
export function findValue(haystack: string, value: string, within: Found, synonyms?: readonly string[], hint?: Found): Found | null;
```
`findValue` uses `hint` when the hint's normalised text equals the value and lies inside `within`. Otherwise it takes the first boundary-respecting occurrence, then tries each synonym.
- [ ] Tests (`tests/core/text/match.test.ts`): exact, case, whitespace, curly quotes, ellipsis → repaired, placeholder inside quote, value not in quote → null, synonym (`website` ↔ `site`), hint picks the 2nd occurrence, offsets are original.
- [ ] Implement, run, commit `feat(core): normalise text and locate quotes and values by offset`.

### Task 4: Lexicon (`src/core/lexicon/`)
`types.ts`: `LexiconCategory = 'style'|'usability'|'urgency'|'relative_time'|'size'|'budget'|'reference'|'hedge'|'quality'`; `LexiconEntry { term: string; lang: 'en'|'hinglish'|'hi'; category; fieldsAffected: FieldKey[] }`. `en.ts` and `hinglish.ts` hold the §6.4 table (plus a few Devanagari terms). `index.ts` exports `LEXICON`, `findLexiconHits(text, from?, to?): LexiconHit[]` (`{entry, start, end}`, longest match wins, no overlaps), `NEGATIONS`, `SUPERSEDE_MARKERS`, `DEICTICS`, `isBareReference(value)`, and the shared `term()` boundary-regex builder.
- [ ] Tests: each category hits; `modern` → design_style only; Hinglish `jaldi`, `simple sa`; Devanagari `जल्दी` matches alone but not inside a longer word; `soon` not matched inside `soonest`.
- [ ] Implement, commit `feat(core): add English and Hinglish vague-term lexicon`.

### Task 5: Parsers + Layer 2a (`src/core/rules/parsers.ts`, `src/core/rules/layer2a.ts`)
`parseCount(v): {n, unit}|null`, `parseDate(v, now): string|null` (ISO; dd/mm; year-less → next occurrence ≥ today; 2-digit years → 20yy), `parseMoney(v): {amount, currency: 'INR'|'USD'|null}|null` (lakh/lac 1e5, crore/cr 1e7, k/thousand 1e3, Indian grouping). `typeCheck(field, value, quote, now): { norm: Norm|null; flags: Flag[] }` with `Flag = { code: ReasonCode; tag: string }` (tag like `vague:modern`).
- [ ] Tests: the §6.3 date formats, `₹1,50,000`, `Rs. 2 lakh`, `20k` → missing_unit, `around 5 pages` count, deadline `next week` → relative_date, budget `cheap` → vague, digit-in-quote assertion.
- [ ] Implement, commit `feat(core): parse counts, dates and money for type checks`.

### Task 6: Rule extractors (`src/core/rules/extractors.ts`, `src/core/rules/deliverables.ts`)
`Candidate { field; segmentId; quote; value; foundBy: ('rule'|'ai')[]; valueHint?: Found; lexicon?: boolean }`. `extractRuleCandidates(segments): Candidate[]` covers deliverable nouns (with canonical label; skipped when it is the object of provide/send), counts, absolute dates, money (+ `budget is <n>`), platforms/tools (Android/iOS/social → `platform`, others → `technical_setup`), responsibilities, and lexicon hits (→ first `fieldsAffected`, `lexicon: true`; reference and hedge categories excluded).
- [ ] Tests: each extractor positive and negative; the Hinglish example; the value hint is set.
- [ ] Commit `feat(core): extract high-precision rule candidates`.

### Task 7: Layer 1, Layer 3, Layer 4 (`rules/layer1.ts`, `rules/layer3.ts`, `rules/status.ts`)
`anchor(c, segments, docText, clientSpeaker)` → `Anchored | Rejection` (segment → doc fallback, repaired, value + synonyms + hint, speaker check, digit assertion). `contextFlags(item, segmentText, …)` covers vague (≤3 tokens between, field-gated), hedge (≤3 tokens), relative date, missing unit, negation (≤3 tokens before → `excluded`) and bare reference. `resolveConflicts(items)` handles single-valued fields: supersede marker → newer wins and the older is dropped with a history note; otherwise both are flagged `conflict`. `assignStatus(flags)` applies the §6.2 precedence.
- [ ] Tests: the full Layer 4 truth table; vague only for affected fields; freelancer rejection; conflict with and without "actually"; negation display.
- [ ] Commit `feat(core): verify candidates through layers 1, 3 and 4`.

### Task 8: Checklists + display (`checklists/index.ts`, `display.ts`)
`CHECKLISTS: Record<ProjectType, FieldKey[]>` from §6.5. `detectProjectType(items)`. `FIELD_LABELS`. `displayFor(field, value, norm, polarity, label?)`. `missingDisplay(field)` = `"{Label}: To be confirmed"`.
- [ ] Tests: website = base ten + design_style (11); creative includes platform + constraints; display examples from §6.2.
- [ ] Commit `feat(core): add per-type checklists and display templates`.

### Task 9: Pipeline (`src/core/pipeline.ts`, `src/core/ports.ts`)
`analyze(input: AnalyzeInput, deps?: { proposer?: Proposer; verifier?: Verifier }): Promise<AnalysisResult>` where `AnalyzeInput = { text; doc; projectType: ProjectType|'auto'; chat; clientSpeaker?; now }`. With no proposer: `engine: 'rules-only'`, `model: null`, `questions: []` (Phase 4). The output is validated by `AnalysisResultSchema` in tests.
- [ ] Regression: "Build a modern website quickly." → deliverable Confirmed (`website`), design_style Unclear `vague_term` (`modern`), deadline Unclear `vague_term` (`quickly`), 8 Missing, type `website` (auto).
- [ ] Examples B, C, E, the negation case, and the Review Focus #5 notice.
- [ ] Commit `feat(core): run the rules-only pipeline end to end`.
