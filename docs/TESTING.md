# Testing

Plan: BUILD_SPEC.md §10. Latest full verification is at the end of this file.

## Commands
- `pnpm check` — typecheck (`next typegen && tsc --noEmit`) + lint + unit tests.
- `pnpm test` — Vitest unit tests (`tests/**/*.test.ts`).
- `pnpm e2e` — Playwright (`e2e/`), runs the dev server with `AI_MODE=replay`.

## Unit tests
| Area | File | Status |
|---|---|---|
| src/core import boundary | `tests/core/boundary.test.ts` | ✅ |
| Contract schemas | `tests/core/schemas.test.ts` | ✅ |
| Segmentation (plain, WhatsApp, generic chat, system lines, Hindi danda) | `tests/core/text/segment.test.ts` | ✅ 25 |
| Normalise + quote/value matching (incl. repaired quotes) | `tests/core/text/match.test.ts` | ✅ 31 |
| Masking (phones/emails/links, protected money/dates, round-trip property, security regressions) | `tests/core/text/masking.test.ts` | ✅ 54 |
| Lexicon (Unicode boundaries, Hinglish/Hindi, non-standalone) | `tests/core/lexicon.test.ts` | ✅ 15 |
| Parsers + Layer 2a (counts, dates, money) | `tests/core/rules/parsers.test.ts` | ✅ 46 |
| Checklists + display templates | `tests/core/checklists-display.test.ts` | ✅ 10 |
| Rule extractors | `tests/core/rules/extractors.test.ts` | ✅ 12 |
| Layers 1, 3, 4 (incl. L4 precedence truth table, field-gated vague terms, conflicts) | `tests/core/rules/layers.test.ts` | ✅ 25 |
| Pipeline (regression A, examples B/C/E, negation, injection text, AI port seams) | `tests/core/pipeline.test.ts` | ✅ 22 |

| Map back masked → original offsets (property test) | `tests/core/mapback.test.ts` | ✅ 6 |
| API route: errors, no logging, body cap, rate limit, IP handling | `tests/api/analyze-route.test.ts` | ✅ 17 |
| Browser runner: masked-only POST, all fallback paths | `tests/ui/run-analysis.test.ts` | ✅ 7 |
| Highlight runs (property test) | `tests/ui/highlight.test.ts` | ✅ 5 |
| Reply merge: every §7.5 transition, undo one / undo all, example D | `tests/core/reply.test.ts` | ✅ 12 |
| Five scripted replies (`eval/replies`), rules only | `tests/core/scripted-replies.test.ts` | ✅ 6 |
| Samples: unique ids; injection sample's two code-made rejections without AI | `tests/ui/samples.test.ts` | ✅ 2 |
| Review fixes from the clothing-brand live run (content phrase, pronoun values, count ranges, merge levels, reasons, tie order, retail hint) | `tests/core/review-clothing-brand.test.ts` | ✅ 16 |
| "Before you quote" scope risks (each rule, dismissed/excluded items, real requests) | `tests/core/risk.test.ts` | ✅ 9 |
| Scope boundaries block (open-field labels, client exclusions, labelled edits, block copy) | `tests/core/brief.test.ts` | ✅ 5 new |
| Eval metrics (matching, scoring, fidelity check) | `tests/eval/metrics.test.ts` | ✅ 4 |
| AI layer: Gemini adapter on a mock model (thinkingLevel, no temperature, repair retry, fallback), Zod rejection of bad output, replay key stability, record/replay, AI_MODE | `tests/ai/ai.test.ts` | ✅ 11 |

Phase 2 total (2026-12-05): 11 files, 256 tests. Phase 3 total: 15 files, 291 tests, `pnpm check` green.

## e2e flows (§10.2)
Playwright, projects `desktop` and `mobile` (390×844), dev server with `AI_MODE=replay`.

| Flow | Spec | Status |
|---|---|---|
| Sample A → counts, aria-live, click-to-source both ways; chat sample ignores freelancer price | (1) | ✅ |
| Paste custom → edit → copy questions | (2) | ✅ (`e2e/edits.spec.ts`, `e2e/outputs.spec.ts`) |
| Reply re-run + undo (example D; undo one; undo all; axe) | (3) | ✅ `e2e/reply.spec.ts` |
| Simulate AI down and `?engine=rules` → rules-only in browser with notice | (4) | ✅ |
| Empty input (no request sent) / too-long input (trim button) | (5) | ✅ |
| Keyboard-only: sample → review → highlight → item | (6) | ✅ desktop |
| axe WCAG 2.2 AA on Paste and Review, light and dark | (7) | ✅ |
| Mobile tabs incl. arrow keys | (8) | ✅ |
| Server receives masked text only; server 500 → rules-only fallback | extra | ✅ |

Phase 3 run (2026-12-05): 24 passed, 2 skipped (viewport-specific).

## Impeccable detector runs
_Record `npx impeccable detect src/` results per UI phase._ Phase 3: not run — Impeccable is not installed yet (user-side setup, TOOLING §8).
Phase 3 redesign (2026-12-05): `impeccable detect src/` — no findings (regex-only scan of 41 files). `impeccable detect http://localhost:3100/` — first run flagged `cream-palette` (page background); moved the desk to a cool grey, then, after the finish review (the brief pins warm paper), to a warm buff `#e4d8bd` that differs in value from the sheet; final run: 0 anti-patterns. Remaining advisory: `repeating-stripes-gradient` — kept on purpose, the ruled answer-sheet lines are the design's signature.

Phase 4 (2026-12-05): Brief, Questions and edit flows added; axe on Brief and Questions, light and dark; blocked-clipboard fallback; numbering follows the selected questions.

Phase 4 detector (2026-12-05): `impeccable detect src/` — 0 anti-patterns; live page (Brief and Questions tabs) — 0 anti-patterns. Advisories left are the existing responsive steps.
Review fixes + S4/S5/S6 (2026-12-06): `impeccable detect src/` — 0 anti-patterns across 60 files. One new advisory (`#fff` print background) was removed; the remaining advisories (type-ramp sizes, the ruled-line radii) predate this work. e2e: a cold dev server used to time out the first `edits.spec` tests while routes compiled (seen on the unchanged baseline too); `e2e/global-setup.ts` now runs one sample in a browser first. Three consecutive cold runs (the first with `.next` deleted): 82 passed, 2 skipped (the skips are the per-viewport keyboard and mobile-only tests).

Scope risks + boundaries (2026-12-06): `npx impeccable detect src/` — 0 anti-patterns across 62 files; the same 14 advisories as before (type-ramp sizes, ruled-line radii), none in `BeforeYouQuote.tsx` or the new `BriefPanel` lines. Screens checked at 1280 px and 390 px: the callout is a plain sheet with the note icon (no red, no badge); on 390 px the "Copy boundaries" button wraps under its heading like the checklist header. `pnpm e2e --workers=2`: 90 passed, 2 skipped. The brief property test got an explicit 20 s timeout: ~1.2 s alone, it once passed Vitest's 5 s default with all test files in parallel.

## Lighthouse
Production, https://brief-ready-smoky.vercel.app/ (paste screen), Lighthouse 12, Playwright Chromium, headless, 2026-12-06:

| Profile | Performance | Accessibility | Best Practices | SEO | LCP | CLS | TBT |
|---|---|---|---|---|---|---|---|
| Mobile (default, throttled) | 60 | 100 | 100 | 100 | 3.1 s | 0 | 5,700 ms |
| Desktop (`--preset=desktop`) | 52 | 100 | 100 | 100 | 0.7 s | 0.288 | 1,370 ms |

Not fixed yet, recorded as measured: main-thread JavaScript (TBT; ~108 KiB unused JS on first load) and, on desktop, a 0.288 layout shift from the paste screen's sheet panel (`form.grid … div.mt-6`). LCP element: the page heading.

**After the font fix (2026-12-06, local `next build && next start`, `AI_MODE=replay`, Lighthouse 12):** the 0.288 shift was caused by web fonts swapping in ("Web font loaded" ×8 in the layout-shift audit). The five latin font files the first screen paints with are now preloaded from the root layout (`react-dom` `preload`, sent as an HTTP `Link` header); files moved to `public/fonts/` so their URLs are stable.

| Profile | Performance | Accessibility | Best Practices | SEO | LCP | CLS | TBT |
|---|---|---|---|---|---|---|---|
| Desktop, before (same local build) | 52 | — | — | — | 0.8 s | 0.288 | 1,530 ms |
| Desktop, after (2 runs) | 74 / 77 | 100 | 100 | 100 | 0.8 s | 0 | 650 / 540 ms |
| Mobile, after | 84 | 100 | 100 | 100 | 3.2 s | 0 | 410 ms |

Local numbers, not production; re-measure on the deployed URL after the next deploy. Remaining TBT: one ~450 ms style/layout task and ~280 ms evaluating the main client chunk (the pipeline ships to the browser for the rules-only fallback); not split, to keep the change small.

Production smoke (same day): `/` and `/evidence` 200; an invented request through `/api/analyze` returned `engine: gemini`, `gemini-3.5-flash-lite`; sample A at 390×844 renders counts, the "Before you quote" callout and the tabs.

### Phase 3 redesign — verification (2026-12-05)
- `pnpm check`: 291 unit tests pass; typecheck and lint clean.
- `pnpm e2e`: 24 passed, 2 skipped (desktop + 390×844, axe light and dark). One run had a single `flow 7` axe failure right after source edits (dev server recompiling); it did not reproduce in two further full runs or 24 repeated axe runs.
- Finish review (impeccable-finish-reviewer): ship-after-fixes; all 8 fixes applied; captures in `.impeccable/review/final/`.
- Control contrast (WCAG 1.4.11, not covered by axe): the "Simulate AI down" switch now has an ink-muted border and knob when off and an ink fill when on.

### Phase 4 — verification (2026-12-05)
- `pnpm check`: 346 unit tests pass (incl. the no-invention property test, now also checking that "Not wanted" items never reach the checklist); typecheck and lint clean.
- `pnpm e2e`: 62 passed, 2 skipped (desktop + 390×844).
- Reviews: whole-branch code review (4 Important, all fixed with failing tests first) and impeccable-finish-reviewer (ship after fixes; 7 material fixes applied).
- Not checked by tests: the pen-draw animation timing (not watched live); Hinglish wording.

### Phase 5 — AI (2026-12-05)
- `pnpm check`: 361 unit tests pass; typecheck and lint clean.
- `pnpm record`: 30 inputs (5 samples, 15 dev, 10 held-out), 45 live Gemini calls, 0 failures.
- `pnpm e2e` (replay): 56 passed, 2 skipped, 6 desktop failures in `edits.spec.ts` on the first run (the counts never rendered while the dev server compiled the route, which now loads the AI SDK); the file passed 16/16 on an immediate re-run. Known first-compile flake.

### Phases 6–7 — reply re-run, eval, trust panel, evidence (2026-12-05)
- `pnpm check`: 385 unit tests pass (23 files); typecheck and lint clean. `pnpm build` succeeds; the `/api/analyze` trace includes all 71 `fixtures/ai` files.
- `pnpm e2e --workers=2`: 72 passed, 2 skipped (desktop + 390×844), incl. reply flow, trust panel, evidence page, axe on each. With the default 6 workers, new routes compiling in the dev server caused timeouts on first runs; every failing file passed when re-run.
- Found by axe and fixed: the evidence tables scroll sideways at 390 px and were not keyboard-reachable (now a focusable labelled region).
- `pnpm eval:offline`: quote fidelity 100% (228/228); see `docs/EVALUATION.md`. `pnpm eval` (live): `eval/results.live.json`.
- `npx impeccable detect src/`: 0 anti-patterns; 14 advisory type-ramp notes (heading sizes shared with the existing screens).

## Cross-browser run (2026-12-06, manual, not part of `pnpm e2e`)
The committed suite runs in Chromium (desktop + 390 px). The same tests were run once in Firefox and WebKit (Playwright builds, 2 workers):
- **WebKit:** all pass except the 4 tests that read the clipboard back (WebKit blocks `navigator.clipboard.readText` without the Chromium-only permission; the "Copied" step before it passes). This run found one real bug — text typed before hydration was lost (React state never saw it, and the next render wiped it) — fixed in `PasteScreen` and covered by a Chromium test that simulates the missed input event.
- **Firefox:** every functional test passes. Axe scans intermittently end in "Page crashed" inside Playwright's Firefox (the same scan passes on the next run; a trivial page never crashes); every scan that completed reported 0 violations.
- With the default worker count, Firefox also timed out at random from resource pressure; 2 workers removed that.


## Submission check (2026-12-06)
- `pnpm check`: 29 files, 485 unit tests pass; typecheck and lint clean.
- `pnpm e2e` with default settings: 90 passed, 2 skipped (desktop + 390×844); after the mobile-tab test was added, 91 passed, 3 skipped. Before `workers: 2` was set in `playwright.config.ts`, the default worker count gave 14 timeouts from `next dev` compiling routes under load; with 2 workers, two full runs had no failures.
- `pnpm eval:offline`: same numbers as committed (quote fidelity 100%, held-out status accuracy 96.3%, 11/11 reply checks); only timings changed, so the files were not re-committed.
- `npx impeccable detect src/`: 0 anti-patterns across 62 files; the same 14 advisories as before.
- Found while capturing README screenshots: at 390 px the Review tab bar overflowed by 89 px and hid the Reply tab. Fixed in `ReviewScreen.tsx`; new e2e test "mobile: all five tabs fit at 390 px" fails on the old deployed code (overflow 89 px) and passes on the fix.
- Live site, by hand (Playwright MCP, live Gemini): an invented gym-app request with a phone and an email → 2 contacts masked, 4 Confirmed / 4 Unclear / 5 Missing, "around 50k?" Unclear (hedged), "before New Year" Unclear, 7 ranked questions; nonsense text ("asdf qwer 12345 ????") → "Nothing project-related found" notice, 0 Confirmed, every field Missing.

## Expert review fixes (2026-12-06)
- Found in the expert usability review (`docs/USER_FEEDBACK.md` §1, F1): a WhatsApp export pasted without ticking "This is a chat log" was read as plain text, so a freelancer's ₹30,000 was Confirmed as the budget and a timestamp as the deadline. Fixed by auto-detecting WhatsApp exports (`isWhatsAppChat`, 5 new unit tests). New e2e test "a pasted WhatsApp chat switches chat mode on…" fails on the old deployed build (checkbox not ticked) and passes on the fix, desktop and 390 px.
- `pnpm check`: 29 files, 490 unit tests pass; typecheck and lint clean.
- `pnpm e2e` (defaults): 93 passed, 3 skipped (viewport-specific tests).
- `npx impeccable detect src/ --no-advisory`: no anti-patterns across 62 files.

## Production check after deploy (2026-12-06)
Pushed `main`; Vercel production live in ~40 s.
- Against https://brief-ready-smoky.vercel.app (`E2E_BASE_URL`): the WhatsApp auto-detect, mobile five-tab, sample A and chat-sample e2e tests — 7 passed, 1 skipped (mobile-only test on desktop).
- Lighthouse 12 on production, paste screen:

| Profile | Performance | Accessibility | Best Practices | SEO | LCP | CLS | TBT |
|---|---|---|---|---|---|---|---|
| Desktop, before (same day) | 52 | 100 | 100 | 100 | 0.7 s | 0.288 | 1,370 ms |
| Desktop, after | 75 | 100 | 100 | 100 | 0.7 s | 0 | 590 ms |
| Mobile (throttled), before | 60 | 100 | 100 | 100 | 3.1 s | 0 | 5,700 ms |
| Mobile (throttled), after | 66 | 100 | 100 | 100 | 2.9 s | 0 | 2,310 ms |

Mobile TBT depends on the measuring machine's CPU (Lighthouse simulates throttling), so it varies between runs.
- GitHub renders all 6 README diagrams and the ARCHITECTURE.md diagram (no "Unable to render rich display").

## Question wording for logos, videos and apps (2026-12-06)
- 5 new unit tests in `tests/core/questions.test.ts` (written first, failed, then passed). `pnpm check`: 29 files, 495 unit tests pass.
- `pnpm e2e`: first full run 91 passed, 2 failed (`edits.spec.ts` editor tests, timeouts in a 4.4-minute run); `edits.spec.ts` alone 20/20; second full run 93 passed, 3 skipped.
- `pnpm eval:offline`: numbers unchanged (11/11 reply checks). Measured engines per reply case in replay mode: before the change all five replayed; after it, `r02-unclear-stays-unclear` (logo) runs its reply as rules-only because the open-question context in its prompt changed. Re-record with `pnpm record` (needs `GEMINI_API_KEY` in `.env.local`).
- Follow-up: `pnpm record` made 1 live call (`r02` reply, 0 failures); all five reply cases replay again. `pnpm eval:offline`: numbers unchanged. `pnpm eval` (live, final code): held-out 96.3%, dev 97.7%, quote fidelity 100%, median 2.9 s (dev) / 3.8 s (held-out); one verifier fallback (`d11-negation`).
