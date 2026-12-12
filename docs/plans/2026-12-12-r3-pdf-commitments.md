# Round 3 — the three improvements as committed in the Round 2 PDF §12

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver §12 of `docs/BriefReady_Round2_Submission.pdf` clause by clause: (1) privacy-safe voice and screenshot intake + native-reviewable Hinglish list + safe "Name: message" auto-detect, (2) stateless `/fill#…` client link + Request → Reply 1 → Reply 2 timeline with diffs + Scope-Locked Sign-Off PDF, (3) bundled deliverables (built as I2) + zero-retention AI with a schema-verified backup provider + a ≥ 60-request multi-rater benchmark.

**Architecture:** Every new decision that touches status or brief text stays in `src/core` (pure, test-first). Transcription runs on the device (OCR: tesseract.js in a worker with self-hosted core and language files; speech: transformers.js Whisper in a worker; model weights are a one-time public download, audio and images never leave the device). The client link carries its payload in the URL fragment, which browsers never send to a server; the reply comes back as text the freelancer pastes, parsed in core. The AI goes through Vercel AI Gateway with `zeroDataRetention: true`, Gemini first and a different-provider ZDR model second, both behind the same Zod schema and Layers 1–4.

**Tech Stack:** Next.js 16.5, React 19.3, Zod 4, AI SDK 7.1 (`@ai-sdk/gateway` 4.0.162 bundled, `providerOptions.gateway.zeroDataRetention`), tesseract.js (new), @huggingface/transformers (new), Vitest 5 + fast-check, Playwright 1.65.

**Spec:** `docs/BriefReady_Round2_Submission.pdf` §12 (the commitment, decided by the user 2026-12-12); `docs/BUILD_SPEC.md` §6–8 (rules that still hold).

## Global Constraints

- `src/core` imports no React, Next or AI SDK. Status only in `core/rules/status.ts`; quotes/values sliced by offsets.
- Server sees masked text only; no database; nothing new is stored server-side (target "0 bytes stored server-side").
- Regexes over user text use the `u` flag and Unicode-aware boundaries.
- Transcribed text: tagged exactly `Transcribed — verify wording`; Analyse is refused while any transcript is unchecked (target "0 unverified transcriptions in the brief").
- No AI-made labels, reviews or feedback presented as human. Human-gated clauses ship their tooling and are reported as waiting on people.
- Gateway models from the live `/v1/models` list (checked 2026-12-12): primary `google/gemini-3.5-flash-lite` (zdr: some → ZDR-only routing), backup `anthropic/claude-haiku-5.5` (zdr: all, structured-output).
- New deps only: `tesseract.js`, `@huggingface/transformers`. Log both in DECISIONS.md and SERVICES.md.

## Review Focus

1. A request written as labelled lines ("Budget: 20k / Deadline: 20 Dec / Pages: 5") must NOT auto-switch to chat mode. Test: `isChatLike` false for field-label lines (Task 1).
2. A tampered or truncated `/fill#…` link → a clear "This link is incomplete" message, never a crash or partial form. Test: `decodeFillLink` rejects bad base64, bad JSON, wrong version, oversize (Task 4).
3. A filled reply pasted back with the question lines edited or reordered → answers still map only to their own question number; our question text never becomes client words. Test: `segmentText` gives question lines a non-client speaker (Task 4).
4. Undo of a change in Reply 1 after Reply 2 was merged → timeline and ledger agree. Property test over random reply sequences (Task 2).
5. Gateway down, or backup returns schema-invalid JSON → rules-only with the existing notices, never a 500. Test: adapter tests with mock models (Task 8).

---

### Task 1: Safe auto-detection of "Name: message" chats (F5)

**Files:** Modify `src/core/text/segment.ts`, `src/ui/BriefReadyApp.tsx` (use `isChatLike` instead of `isWhatsAppChat` for the auto toggle). Test `tests/core/segment.test.ts` (or the existing segment test file).

**Produces:** `isChatLike(text: string): boolean` — WhatsApp export line from a person, OR generic lines where: ≥ 2 distinct speakers, each speaker has ≥ 1 line, generic lines ≥ 3 and ≥ 50 % of non-empty lines, and no speaker name is a field/heading label (case-insensitive set incl. budget, deadline, pages, timeline, note, subject, scope, features, project, requirements, deliverables, design, content, platform, revisions, payment, price, date, time, name, email, phone, website, app, address, hi, hello, dear, thanks, regards, re, fwd, to, from, cc, sent, ps).

- [ ] Tests: `Priya: need a site\nMe: sure, budget?\nPriya: 20k` → true; field-label request → false; one speaker only → false; WhatsApp export → true; plain prose → false.
- [ ] Implement, wire into the auto toggle, run tests, commit.

### Task 2: Multi-reply scope timeline with diffs

**Files:** Create `src/core/timeline.ts`, `src/ui/TimelinePanel.tsx`; modify `src/ui/ReviewScreen.tsx` (show in the Reply tab above the reply form when ≥ 1 reply). Test `tests/core/timeline.test.ts`.

**Produces:**
- `interface TimelineDiff { changeId: string; field: FieldKey; kind: ReplyChangeKind; before: { status: Status; value: string | null } | null; after: { status: Status; value: string | null }; undone: boolean }`
- `interface TimelineStep { doc: DocId; label: string; counts: Record<Status, number>; diffs: TimelineDiff[] }`
- `buildTimeline(initial: readonly LedgerItem[], replies: readonly { doc: DocId; changes: readonly ReplyChange[]; undone: readonly string[]; snapshot: readonly LedgerItem[] }[], current: readonly LedgerItem[]): TimelineStep[]` — step 0 `Request`, then `Reply n`.
- `replayTimeline(initial, replies): LedgerItem[]` — applies each reply's non-undone changes in order; must equal the current ledger's client items.

- [ ] Property test (fast-check, reuse the generators the ledger tests use): random request ledger + 1–3 random replies merged with `mergeReply`, random subset undone with `undoChange` → `replayTimeline` equals the live ledger (ids, status, value); every diff's `before`/`after` equals the items stored in the change; undo-all of reply k restores `snapshot` exactly.
- [ ] Unit: example D (Missing → Confirmed ×4) gives 4 diffs with before `missing`/null and after `confirmed`/value.
- [ ] Implement; UI: ordered list, each step a heading with counts, each diff "Field: before → after" with status words (never colour alone) and an Undo button wired to `undoReplyChange`. Commit.

### Task 3: Scope-Locked Sign-Off PDF

**Files:** Create `src/core/signoff.ts`, `src/ui/SignOffSheet.tsx`; modify `src/ui/BriefPanel.tsx`/`AgreementCard.tsx` (button when `agreement.state === 'agreed'`), `src/app/globals.css` (print rules). Test `tests/core/signoff.test.ts`.

**Produces:** `buildSignOffDoc(a: ScopeAgreement, items: readonly LedgerItem[], projectType: ProjectType, replies: readonly { doc: DocId; accepted?: AcceptRecord[] }[]): SignOffDoc` with `{ title: 'Scope-Locked Sign-Off'; lockedOn: string; agreedBy: 'client' | 'user'; agreedQuote: string | null; sections: BriefSection[]; acceptedChanges: { field: FieldKey; display: string; doc: DocId }[]; open: string[]; fingerprint: string }`. `fingerprint` = first 12 hex of SHA-256 over the canonical JSON of the baseline (field, value, norm, polarity) — pure-TS SHA-256 in core (no Web Crypto in core).

- [ ] Tests: only baseline Confirmed client words + template text appear (reuse the no-invention checker); fingerprint stable for same baseline, changes when a value changes; `by: 'user'` says "Marked as agreed by you", never the client's.
- [ ] UI: "Save Sign-Off as PDF" → renders the sheet and calls `window.print()`; hint "Opens your print dialog — choose Save as PDF." Print CSS hides everything else. Commit.

### Task 4: Stateless client clarification link (`/fill#…`) and structured reply

**Files:** Create `src/core/fill.ts`, `src/app/fill/page.tsx`, `src/ui/FillForm.tsx`, `src/ui/fill-link.ts` (compression via `CompressionStream('deflate-raw')`); modify `src/core/text/segment.ts` (filled-reply lines), `src/core/pipeline.ts` (answer candidates), `src/ui/QuestionsPanel.tsx` ("Copy client link"). Tests `tests/core/fill.test.ts`, `e2e/fill.spec.ts`.

**Produces:**
- `FILL_VERSION = 1`; `FillPayload = { v: 1; ref: string; lang: Lang; confirmed: string[]; questions: { n: number; field: FieldKey; text: string; priority: 'P1' | 'P2' }[] }` (confirmed = brief display lines of Confirmed client items; questions = selected questions, user text if edited).
- `encodeFillPayload(p): string` / `decodeFillPayload(s): { ok: true; payload } | { ok: false; error: 'bad_link' }` over a JSON string (compression lives in the UI module; core validates with Zod, caps: ≤ 7 questions, ≤ 40 confirmed lines, each ≤ 300 chars).
- `formatFillReply(p, answers: Record<number, string>): string` → exactly:
  ```
  BriefReady reply · ref <ref>
  Q1 (<field>): <question text>
  A1: <answer>
  ```
  blank answers → `A1: (not answered)` is NOT written; the pair is omitted.
- `parseFillReply(text): { ref: string; answers: { n: number; field: FieldKey; start: number; end: number }[] } | null` (offsets of the answer text after `A<n>: `).
- Segmentation: when the text starts with `BriefReady reply · ref`, header and `Q<n> (…)` lines get speaker `FILL_TEMPLATE_SPEAKER = 'briefready'` (never client); `A<n>:` lines are client segments containing only the answer text.
- Pipeline: for each parsed answer, a rule candidate `{ field, quote: answer line, value: answer text }` (foundBy `rule`), then the usual Layers 1–4 (vague/hedge/missing-unit still apply; "not sure" → Unclear).

- [ ] Tests: round trip; tampered/oversize/wrong version → `bad_link`; reply parse with CRLF, extra blank lines, edited question text; question text never appears as a client value; answer "₹25,000" to budget → Confirmed; answer "jaldi" to deadline → Unclear `vague_term`.
- [ ] `/fill` page: client component reads `location.hash` only, shows "What we've understood" (confirmed lines) and the questions with textareas, then "Copy reply" / "Share" (navigator.share when present). No fetch anywhere on the page.
- [ ] e2e: build link from sample A → open `/fill#…` → answer → copied text → paste in Reply → fields Confirmed; assert no network request carries the fragment or answers (Playwright request listener). Commit.

### Task 5: Hinglish and code-mixed list, native-review workflow, recall metric

**Files:** Modify `src/core/lexicon/terms.ts`, `src/core/lexicon/types.ts` (`reviewed?: { by: string; on: string }`), create `scripts/hinglish-review-sheet.ts` (writes `docs/round3/HINGLISH_REVIEW.md`), `eval/hinglish.ts` + package script `eval:hinglish`. Test `tests/core/lexicon.test.ts`.

**Produces:** new entries (each with its field and questions): EN `bright`, `colourful`/`colorful`, `vibrant`, `festive`, `eye-catching`, `classy`, `rich look`, `royal`, `trendy`, `stylish`; Hinglish `jhakaas`, `zabardast`, `dhamakedaar`, `ekdum mast`, `achha sa`, `sundar sa`, `chamakdar`, `jaldi se`, `fatafat`, `jitni jaldi`, `thoda sasta`, `budget mein`, `kam paise`, `dekh lena`, `aap dekh lo`, `jo aapko theek lage`. All entries carry `reviewed: undefined` until a native reviewer signs the sheet.

- [ ] Tests: "bright and festive" → design_style Unclear with both terms; Devanagari-boundary safety; no term fires inside a longer word.
- [ ] `eval:hinglish`: vague-term recall over labelled cases whose text is Hinglish/code-mixed (existing labels only), printed with n and written into `eval/results.json` under `hinglishVagueRecall`. Commit.

### Task 6: Screenshot intake (on-device OCR)

**Files:** Create `src/ui/transcribe/ocr.ts`, `src/ui/transcribe/TranscriptList.tsx`, `src/core/transcripts.ts`; copy tesseract worker/core/lang files into `public/ocr/` with `scripts/copy-ocr-assets.mjs` (postinstall-free; run manually, files committed); modify `src/ui/PasteScreen.tsx`, `src/ui/BriefReadyApp.tsx`. Test `tests/core/transcripts.test.ts`, `e2e/intake.spec.ts`.

**Produces (core):** `interface Transcript { id: string; source: 'screenshot' | 'voice'; fileName: string; text: string; verified: boolean }`; `insertTranscript(text: string, t: Transcript): string` (appends with one blank line); `unverified(ts: readonly Transcript[]): Transcript[]`; `ANALYSE_BLOCKED = 'Check the transcribed wording first: tick "I checked the wording" on each one.'`.

- [ ] Tests for core helpers; e2e with a small committed PNG fixture → text appears tagged `Transcribed — verify wording` → Analyse refused until ticked → then works.
- [ ] Commit.

### Task 7: Voice-note intake (on-device Whisper)

**Files:** Create `src/ui/transcribe/speech-worker.ts`, `src/ui/transcribe/speech.ts` (decode with `AudioContext.decodeAudioData`, resample to 16 kHz mono via `OfflineAudioContext`); modify the intake panel from Task 6.

- [ ] Model `onnx-community/whisper-base` (multilingual), language choice Auto / Hindi / English, one-time download notice with size, progress, cancel. Audio never posted anywhere (no fetch with the audio).
- [ ] Unit: resample/mixdown helper on a synthetic buffer. e2e: the worker is mocked (model download is not run in CI); the transcript goes through the same verify gate. Commit.

### Task 8: Zero-retention AI with a schema-verified backup provider

**Files:** Create `src/ai/gateway.ts`; modify `src/ai/providers.ts` (`AI_PROVIDER=gateway|google`, `AI_PRIMARY_MODEL`, `AI_BACKUP_MODEL`), `src/core/types.ts` + `src/core/ports.ts` (engine `'claude'` added to `ENGINES`/`Proposer.engine`), `src/ui/labels.ts`, `.env.example`, `docs/SERVICES.md`. Test `tests/ai/gateway.test.ts`.

**Produces:** `createGatewayProposer({ primary, backup, model? })` / `createGatewayVerifier(...)`: call primary with `providerOptions: { gateway: { zeroDataRetention: true }, google: { thinkingConfig: { thinkingLevel: 'minimal' } } }`; on any failure (incl. schema failure after the repair retry) call backup with `{ gateway: { zeroDataRetention: true } }` and the same Zod schema; result engine/model name the one that answered. In production (`VERCEL_ENV=production`) with `AI_PROVIDER` not `gateway`, `aiDeps` returns no AI (rules-only) only when `AI_REQUIRE_ZDR=1` — the switch the owner flips once Gateway billing is on.

- [ ] Tests with `MockLanguageModelV4`: primary ok → engine gemini; primary throws → backup used, engine claude; backup invalid JSON → throws → pipeline rules-only notice; ZDR option present on both calls. Commit.

### Task 9: Benchmark: bundled metric, ≥ 60-request pool, two-labeller workflow

**Files:** Modify `eval/metrics.ts`/`eval/report.ts` (bundled-only Missing recall + offset fidelity with n), create `eval/pool/` (unlabelled request texts, ≥ 26 new so dev + held-out + pool ≥ 60), `scripts/label-sheet.ts` (per-labeller blank sheets), extend `eval/agreement.ts` to report kappa with n and refuse to report when a sheet is blank.

- [ ] Pool texts are written with Claude Code and say so in `eval/pool/README.md`; labels come only from two people. Commit.

### Task 10: Docs and evidence

`docs/DECISIONS.md` (decision + every choice above), `docs/SERVICES.md`, `docs/AI_DISCLOSURE.md`, `docs/TESTING.md` (impeccable detect result), `README.md` (60-second path per improvement), `docs/round3/CHANGES_ROUND3.md` (clause table: Done / Waiting on people, metric with n), `docs/plans/ROUND3_EXECUTION.md` header. `pnpm check`, `pnpm e2e` (count 152+new), `pnpm eval:offline`.
