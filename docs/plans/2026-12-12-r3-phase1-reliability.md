# Round 3 Phase 1 — session v2, save & resume, honest retry, judge fixes

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The one contract change for Round 3 (session v2), then I3.d (work saved on the device), I3.e/f (free-tier busy vs our own limit, Retry with AI) and the J1 crash/wrong-data fixes (client timeout + abort, idempotent replies).

**Architecture:** Contract types in `src/core/types.ts` + Zod in `src/core/schemas.ts` (one commit, before any feature). Autosave is a pure module over a `Storage`-like port (`src/ui/autosave.ts`) so it is unit-tested without a browser; React only wires it. Provider rate limits are mapped in `src/ai/gemini.ts` to a core error class (`AiBusyError` in `src/core/ports.ts`), so core never imports the SDK; the pipeline records `aiFallback` on the result; the browser decides when Retry is offered.

**Tech Stack:** Next.js 16.5, React 19.3, Zod 4, AI SDK 7 (`APICallError`, `RetryError` from `ai`, checked in `node_modules/ai/docs/07-reference/05-ai-sdk-errors/`), Vitest 5, Playwright 1.65.

**Spec:** `docs/plans/ROUND3_EXECUTION.md` §2 (I3.d–f), §3 (J1); `docs/plans/ROUND3_PLAN.md` W1, W3, W5 data contract; `docs/BUILD_SPEC.md` §6–7.

## Global Constraints

- `src/core` imports no React, Next or AI SDK.
- AI never sets status; quotes/values sliced by offsets; server sees masked text only.
- No database, no logging of request text. localStorage holds the user's own text on their own device only.
- Regexes over user text use the `u` flag.
- `SESSION_VERSION = 2`; v1 files and v1 localStorage entries must still open.
- Zero extra AI calls (R1): Retry re-runs one analysis only when the user presses it.
- Copy (exact): busy notice `The AI is busy right now (free tier). This result used rules only.`; button `Retry with AI`; duplicate reply `No new information in this reply — it is the same as {Reply n}.`; resume card `Resume your last request`; privacy line `Saved only in this browser on this device. Never sent anywhere. Anyone using this browser can see it.`
- Autosave key `briefready:last-session`, setting key `briefready:autosave` (`'off'` disables), expiry 7 days, debounce 500 ms.

## Review Focus

1. Storage throws on access (Safari private mode, disabled cookies) → app works, one-line notice. Test: `loadSaved` with a storage whose getter throws.
2. A saved session from Round 2 (v1 shape) → opens with agreement `draft` and `projectTypes [projectType]`. Test in `tests/ui/session.test.ts`.
3. A response that arrives after Start over / Edit request → ignored. Test: e2e `late response after Start over is not applied`.
4. Same reply pasted twice (also with different whitespace) → no request sent, no Reply 2. Test: e2e + unit `isDuplicateReply`.
5. Server hangs past the budget → rules-only within 35 s with a Retry. Test: unit `runAnalysis` with a fetch that never resolves and a fake timer.

---

### Task 1: Contract change (types + schemas + session v2 migration)

**Files:** Modify `src/core/types.ts`, `src/core/schemas.ts`, `src/core/ledger.ts` (ReplyChangeKind), `src/ui/session.ts`, `src/core/pipeline.ts` (fill `projectTypes`). Test `tests/core/schemas.test.ts`, `tests/ui/session.test.ts`.

**Produces:**
- `QUOTED_SPEAKER = 'quoted'` (types.ts) — non-client speaker for quoted email history (I3.a).
- `ScopeAgreement = { state: 'draft' | 'sent' | 'agreed'; by?: 'client' | 'user'; sentAt?: string; agreedAt?: string; agreedSpan?: Span; agreedQuote?: string; baseline?: LedgerItem[] }`, `DRAFT_AGREEMENT`.
- `AnalysisResult.projectTypes: ProjectType[]` (schema `.default([])`, filled by pipeline with `[projectType]` until I2), `AnalysisResult.aiFallback?: { reason: 'busy' | 'timeout' | 'error'; retryAfterS?: number }`.
- `ReplyChangeKind` gains `'change_request'`; `HistoryEvent.kind` gains `'accepted_into_scope'`.
- Session v2: `{ ...v1, version: 2, agreement: ScopeAgreement }`; `parseSession` accepts v1 and migrates (agreement draft). `faithful()` also checks `agreement.baseline` items and `agreedQuote` against `agreedSpan`.

- [ ] Tests: v1 file parses → `agreement.state === 'draft'`, `run.result.projectTypes` equals `[projectType]`; v2 round-trips; a v2 file whose `agreedQuote` does not match its span → `SESSION_ERRORS.tampered`; `AnalysisResultSchema` accepts a result without `projectTypes`.
- [ ] Implement, `pnpm check` green, commit `feat(contract): session v2 with scope agreement, project types and quoted speaker`.

### Task 2: Autosave module (I3.d core)

**Files:** Create `src/ui/autosave.ts`, test `tests/ui/autosave.test.ts`.

**Produces:**
- `type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>`
- `saveSession(store, session): { ok: true } | { ok: false; error: 'quota' | 'unavailable' }`
- `loadSaved(store, now: Date): { kind: 'none' } | { kind: 'ok'; session: Session } | { kind: 'expired' } | { kind: 'error'; error: 'corrupt' | 'unavailable' | 'newer' }` — expired and corrupt entries are removed.
- `clearSaved(store): boolean`, `autosaveEnabled(store): boolean`, `setAutosave(store, on: boolean): void` (off also clears).
- `SAVE_NOTICES` one-line texts for quota / unavailable / corrupt.

- [ ] Tests (fake store): save→load round trip; 8-day-old entry → `expired` and removed; garbage JSON → `error: corrupt` and removed; `setItem` throwing `QuotaExceededError` → `quota`; getter throwing → `unavailable`; `setAutosave(false)` removes the saved session.
- [ ] Implement; commit `feat(save): autosave a session on this device with expiry and explicit errors`.

### Task 3: Autosave wiring + Resume card + controls (I3.d UI)

**Files:** Modify `src/ui/BriefReadyApp.tsx`, `src/ui/ReviewScreen.tsx` (report snapshots via `onSnapshot(session)`), `src/ui/PasteScreen.tsx` (Resume card, toggle, Delete saved work in "About your data"). e2e `e2e/judge.spec.ts`.

- [ ] e2e: sample → edit a note → reload → card "Resume your last request" → Resume → same counts and the edit label; toggle off → `localStorage` has no `briefready:last-session`; Delete saved work removes the card; corrupt entry → one-line notice, paste screen works; a second tab saving → first tab shows `This request was changed in another tab.`
- [ ] Implement (debounce 500 ms; save on every ledger/notes/agreement change; draft paste text is not saved — the matrix accepts "a clear Resume card" after reload on Paste).
- [ ] Commit `feat(save): resume the last request after a reload`.

### Task 4: Busy vs limited, client timeout, abort, Retry with AI (I3.e/f + J)

**Files:** Modify `src/core/ports.ts` (`class AiBusyError extends Error { retryAfterS?: number }`), `src/core/pipeline.ts` (catch → `aiFallback`, notice `NOTICES.aiBusy`), `src/ai/gemini.ts` (map `APICallError` 429 / `RetryError` whose `lastError` is a 429 → `AiBusyError`, reading `retry-after` from `responseHeaders`), `src/ui/run-analysis.ts` (`RunDeps.signal?: AbortSignal`, `CLIENT_BUDGET_MS = 35_000`, `RunOutput.retry?: { reason: 'busy' | 'limited' | 'unreachable' | 'timeout'; afterS: number }`, throws `AbortError` when the caller aborts), `src/ui/BriefReadyApp.tsx` (AbortController per analysis; aborted on Start over / Edit / new Analyse), new `src/ui/RetryBanner.tsx`.

- [ ] Unit: pipeline with a proposer throwing `AiBusyError(7)` → rules items kept, `aiFallback {reason:'busy', retryAfterS:7}`, notice busy; gemini mapping with a mock model throwing `APICallError` 429 → `AiBusyError`; runAnalysis: our 429 with `retry-after: 12` → `retry {reason:'limited', afterS:12}`; never-resolving fetch → after 35 s fake time rules-only with `retry.reason 'timeout'`; caller abort → rejects with `AbortError` and no local fallback; simulated AI down → no `retry`.
- [ ] e2e: route `/api/analyze` fulfilled once with 429 + `retry-after: 1` → banner + disabled `Retry with AI` → enabled after 1 s → click → server result, banner gone; Start over during a slow (delayed route) analysis → paste screen stays, late result never shown.
- [ ] Commit `feat(reliability): tell a busy free tier from our own limit and offer Retry with AI`, `fix(reliability): time out and cancel analyses the user has left`.

### Task 5: Idempotent replies and double-submit guards (J)

**Files:** Modify `src/ui/ReviewScreen.tsx` (`updateFromReply`), `src/ui/ReplyPanel.tsx` (notice), create helper `isDuplicateReply(text, replies): DocId | null` in `src/ui/reply-guard.ts`; test `tests/ui/reply-guard.test.ts`.

- [ ] Unit: same text, different whitespace/case → the earlier doc; undone-all reply does not count (it was removed); different text → null.
- [ ] e2e: same reply twice → one POST, message `No new information in this reply — it is the same as Reply 1.`, no "Reply 2" heading; double-click Update → one POST.
- [ ] Commit `fix(reliability): a repeated reply changes nothing and says so`.
