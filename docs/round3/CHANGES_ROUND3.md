# Round 3: what was built against the Round 2 submission (§12)

> Short version first? Read the [Round 3 report](../ROUND3_REPORT.md). This page is the clause-by-clause record. Below the three improvements: [what else was built in Round 3](#also-built-in-round-3-beyond-the-12-clauses) and [before/after numbers](#before-and-after-the-numbers).

The commitment is the text of §12 in [BriefReady_Round2_Submission.pdf](https://github.com/Shriram28Baskar/Brief_Ready/blob/round3-working-docs/docs/BriefReady_Round2_Submission.pdf) (kept at the tag `round3-working-docs`),
implemented as written (team decision, 12 Dec 2026; [DECISIONS.md](../DECISIONS.md)). Each clause is
listed below with its status and the evidence. **Done** means built, tested and running in the app.
**Waiting on people** means the code and tooling are finished, but the clause cannot be completed
without a person or a paid account. Numbers come from scripts, with their n; small n is said plainly.

## Improvement 1: privacy-safe intake that works on real conversations

| Clause | Status | Evidence |
|---|---|---|
| Voice notes transcribed on the device | **Done** | Whisper base in a worker (`src/ui/transcribe/speech*.ts`). `e2e/voice.spec.ts` (stubbed recogniser); `e2e/voice-real.spec.ts` (real model, opt-in): 11 s clip → exact text, 4.1 s recognition on a laptop (multithreaded; 9 s single-threaded), only GETs to Hugging Face for model files, no audio sent. A Hindi voice note comes back in Devanagari, which the rules now read (numbers, units, months, हज़ार/लाख, deliverables; `tests/core/devanagari.test.ts`) |
| Screenshots read on the device | **Done** | tesseract.js 7 served from our origin (`src/ui/transcribe/ocr.ts`); chat screenshots split into `Client:` / `Me:` by bubble side. `e2e/intake.spec.ts` reads a rendered chat screenshot in ~3 s, no off-origin request. Group chats keep sender names (`~ Rahul`, `Priya Shah`); the sender with most messages becomes the client, changeable |
| Placed in the request sheet and tagged "Transcribed — verify wording" | **Done** | Every card carries the tag; text joins the request only after "I checked the wording", between visible marker lines. The tag follows the words: each point quoted from a transcript shows "Transcribed — verify wording · voice note" on its note, and "transcribed from a voice note" in the brief and the Sign-Off (`tests/core/transcripts.test.ts`, `e2e/voice.spec.ts`, `e2e/intake.spec.ts`) |
| Native-reviewed Hinglish / code-mixed list | Built · **Waiting on people** | Lexicon 162 → 315 terms; Hinglish + Devanagari 48 → 173 (87 Hinglish in Latin script, 86 Devanagari; 242 / 100 before the Devanagari rules were added on 12 Dec). Review sheet generator (`pnpm review:hinglish`) ready for a native speaker who did not write the list (unfilled sheet removed from `docs/`); `HINGLISH_REVIEW` stays `null` until a signed review is completed |
| Safe auto-detect of "Name: message" chats (F5) | **Done** | `isChatLike` (6 unit tests): label-style lines never trigger it; `e2e/intake.spec.ts` |
| Target: under 30 s on a phone | **Proxy only** · real phone waiting on people | Laptop with Chrome CPU throttling (`e2e/phone-proxy.spec.ts`): screenshot 4.9 s at 4x, 9.0 s at 6x (first run, OCR engine load included); voice recognition 5.8 s / 4.9 s for an 11 s clip (threaded; throttling may not slow workers fully, so likely optimistic). Voice also needs a one-time ~77 MB download (~30 s on this connection). A real mid-range phone run is still needed |
| Target: Hinglish vague recall ≥ 95% | **Met on a tiny sample** | Vague-term recall, Hinglish/Devanagari words only: dev 100% (1/1), held-out 100% (2/2) (`docs/EVALUATION.md`). n = 3, too small to support the claim; the 60-request benchmark adds more |
| Target: 0 unverified transcriptions in the brief | **Done (by construction)** | Unchecked text is never in the request box; Analyse is refused while any card is unticked (e2e) |

## Improvement 2: close the loop with the client

| Clause | Status | Evidence |
|---|---|---|
| Stateless client link (`/fill#…`), no login, no database | **Done** | Questions travel compressed after `#`, which browsers never send. `e2e/fill.spec.ts`: no non-GET request from the client page, and no request carries the fragment or the answers. The reply is pasted back, and each answer is matched to its question by code. The reply header carries `answered k of n` |
| Request → Reply 1 → Reply 2 timeline with before → after diffs | **Done** | `src/core/timeline.ts`, Timeline panel in Reply; `e2e/reply.spec.ts` |
| Scope-Locked Sign-Off PDF | **Done** | `src/core/signoff.ts` (lock code = SHA-256 of the agreed baseline), saved with the browser's print dialog; `e2e/scope.spec.ts` renders it to a real PDF. Print dialog kept on purpose (Devanagari/₹ fonts, selectable text): see DECISIONS.md |
| Target: 0 bytes stored server-side | **Done** | No server code for `/fill` (static page); see the e2e network checks |
| Target: 100% diff/undo consistency | **Done** | Property test, 400 random runs: replaying each reply's changes gives the next state, and undoing every change in any order gives the start (`tests/core/timeline.test.ts`). It found and fixed a real bug: two values for one field in one reply |
| Target: ≥ 85% of open P1/P2 resolved in one round | **Counted per reply** · not measured on real clients | The app now says "your client answered 3 of 5 questions; 2 are now Confirmed" after a link reply. Scripted case r11 (invented, rules-only) passes. The 85% figure needs real client replies |

## Improvement 3: trust at scale

| Clause | Status | Evidence |
|---|---|---|
| Bundled deliverables | **Done** (Round 3 I2) | One request, several types; checklists per type |
| Target: bundled Missing recall ≥ 95% with 100% offset fidelity | **Met on a small sample** | Bundled requests (n = 3): Missing recall 96.4% (27/28) AI + rules / 100% (28/28) rules only, quotes verbatim at offsets 100% (13/13) (`docs/EVALUATION.md`) |
| Paid zero-retention Gemini + schema-verified backup | Built · **Waiting on people** | `src/ai/gateway.ts`: Gateway with `zeroDataRetention: true`, backup Claude Haiku 5.5 under the same Zod schema; 9 unit tests with mock models. Needs Gateway credits and the owner to set the production env (`AI_PROVIDER=gateway`, `NEXT_PUBLIC_AI_ZDR=1`, `AI_REQUIRE_ZDR=1`). No live call yet |
| Target: 0 free-tier retention | **Not yet** | Production still calls the free tier until the switch above is made |
| ≥ 60 independently labelled requests, `pnpm eval:agreement` | Built · **Waiting on people** | 60 texts (21 dev + 10 held-out + 29 pool, written with Claude Code, disclosed); blank per-person sheets and a `--pair` mode that refuses incomplete sheets |
| Target: kappa ≥ 0.85 | **Not measured** | Needs two people to label all 60 |

## Also built in Round 3 (beyond the §12 clauses)

These came from the Round 3 plan (`docs/plans/ROUND3_PLAN.md`, kept at the tag [`round3-working-docs`](https://github.com/Shriram28Baskar/Brief_Ready/tree/round3-working-docs/docs/plans)) and from a bug hunt on the Round 2 production site. Each is merged into `main` and covered by the tests named.

| What | Why it matters | Evidence |
|---|---|---|
| **Agreed scope and change requests** | Ask the client to confirm the brief; their plain "yes" (English or Hinglish) locks the scope; later "can you also…" messages become change requests with a polite reply, accepted only if the user chooses (with undo). A "yes, but…" is never taken as agreement | `src/core/scope.ts`, `src/core/rules/agreement.ts`; `e2e/scope.spec.ts` (whole path, survives a reload) |
| **Paid-service questions** | When the client names something that costs money (payment gateway, app store, hosting), who pays and owns it is asked and flagged before quoting | `e2e/bundled.spec.ts` (I2.c) |
| **Email threads** | Quoted history ("On Mon, … wrote:") is shown dimmed and not counted as the client's current words | `e2e/email.spec.ts`; eval cases d19–d21 |
| **WhatsApp export import** | Open the `.txt` from "Export chat → Without media"; read on the device; chat mode on; a `.zip` is refused with instructions | `e2e/chat-import.spec.ts` |
| **Work saved on this device** | A reload, a closed tab or a reply hours later loses nothing; Resume card; can be switched off; deleted after 7 days; private mode and full storage handled with a one-line notice | `src/ui/autosave.ts`; `e2e/judge.spec.ts` (6 tests) |
| **Honest retry when the AI is busy** | Our own rate limit and Gemini's free-tier "busy" answer both give a rules-only result with **Retry with AI**, which waits out `retry-after`; late or duplicate answers are ignored | `e2e/judge.spec.ts` (5 tests) |
| **CI on every push and pull request** | Typecheck, lint, unit tests, e2e (replay mode), offline eval, and a check that committed eval results are reproducible | `.github/workflows/ci.yml` |
| **Frontend redesign** | Brief and Questions workspaces, Fill form, Timeline, intake grid, status filters, select-all, Light/Dark toggle; then type-ramp alignment and two bugs found by cross-browser testing (Trim in Safari's engine, Save session download) | [TESTING.md](../TESTING.md#cross-browser-and-frontend-redesign-verification-12-dec-2026); [DECISIONS.md](../DECISIONS.md) |
| **Share to BriefReady** (Android share sheet) | Built on branch `r3/i3c-share`; **not merged** until checked on a real Android phone | [DECISIONS.md](../DECISIONS.md) |

## Before and after: the numbers

| Gate | Start of Round 3 (`4562594`) | Now |
|---|---|---|
| Unit tests (`pnpm check`) | 568 in 37 files | **817 in 54 files** |
| End-to-end tests (`pnpm e2e`, desktop + phone) | 114 tests in 6 files: 110 passed, 1 failed (load flake), 3 skipped | 184 tests in 16 files: **175 passed, 0 failed**, 9 skipped (opt-in or one-viewport) |
| Vague-term lexicon (Hinglish + Devanagari) | 162 terms (48) | **315 terms (173)**, native review pending |
| Scripted client-reply checks | 11/11 | **24/24** |
| Dev set (requests) | 15 | **21** (bundled and email cases added) |
| Held-out status accuracy, AI + rules | 98.1% | 99.1% (partly tuned, declared) |
| Quote fidelity | 100% | **100%** |

Raw start-of-round output: `docs/round3/baseline-round2/` at the tag [`round3-working-docs`](https://github.com/Shriram28Baskar/Brief_Ready/tree/round3-working-docs/docs/round3/baseline-round2). Current runs: [TESTING.md](../TESTING.md).
