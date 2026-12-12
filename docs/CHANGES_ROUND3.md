# Round 3: what was built against the Round 2 submission (§12)

The commitment is the text of §12 in [BriefReady_Round2_Submission.pdf](BriefReady_Round2_Submission.pdf),
implemented as written (team decision, 12 Dec 2026; [DECISIONS.md](DECISIONS.md)). Each clause is
listed below with its status and the evidence. **Done** means built, tested and running in the app.
**Waiting on people** means the code and tooling are finished, but the clause cannot be completed
without a person or a paid account. Numbers come from scripts, with their n; small n is said plainly.

## Improvement 1: privacy-safe intake that works on real conversations

| Clause | Status | Evidence |
|---|---|---|
| Voice notes transcribed on the device | **Done** | Whisper base in a worker (`src/ui/transcribe/speech*.ts`). `e2e/voice.spec.ts` (stubbed recogniser); `e2e/voice-real.spec.ts` (real model, opt-in): 11 s clip → exact text, ~9 s recognition on a laptop, only GETs to Hugging Face for model files, no audio sent |
| Screenshots read on the device | **Done** | tesseract.js 7 served from our origin (`src/ui/transcribe/ocr.ts`); chat screenshots split into `Client:` / `Me:` by bubble side. `e2e/intake.spec.ts` reads a rendered chat screenshot in ~3 s, no off-origin request |
| Tagged "Transcribed — verify wording" | **Done** | Every transcript card carries the tag; text joins the request only after "I checked the wording" (e2e) |
| Native-reviewed Hinglish / code-mixed list | Built · **Waiting on people** | Lexicon 162 → 242 terms, Hinglish + Devanagari 48 → 100. Review sheet `docs/round3/HINGLISH_REVIEW.md` (`pnpm review:hinglish`) for a native speaker who did not write the list; `HINGLISH_REVIEW` stays `null` until it comes back signed |
| Safe auto-detect of "Name: message" chats (F5) | **Done** | `isChatLike` (6 unit tests): label-style lines never trigger it; `e2e/intake.spec.ts` |
| Target: under 30 s on a phone | **Not measured** | Laptop only: OCR ~3 s per screenshot; voice ~9 s recognition for an 11 s clip after a one-time ~77 MB download. Needs a run on a real mid-range phone |
| Target: Hinglish vague recall ≥ 95% | **Met on a tiny sample** | Vague-term recall, Hinglish/Devanagari words only: dev 100% (1/1), held-out 100% (2/2) (`docs/EVALUATION.md`). n = 3, too small to support the claim; the 60-request benchmark adds more |
| Target: 0 unverified transcriptions in the brief | **Done (by construction)** | Unchecked text is never in the request box; Analyse is refused while any card is unticked (e2e) |

## Improvement 2: close the loop with the client

| Clause | Status | Evidence |
|---|---|---|
| Stateless client link (`/fill#…`), no login, no database | **Done** | Questions travel compressed after `#`, which browsers never send. `e2e/fill.spec.ts`: no non-GET request from the client page, and no request carries the fragment or the answers. The reply is pasted back, and each answer is matched to its question by code |
| Request → Reply 1 → Reply 2 timeline with before → after diffs | **Done** | `src/core/timeline.ts`, Timeline panel in Reply; `e2e/reply.spec.ts` |
| Scope-Locked Sign-Off PDF | **Done** | `src/core/signoff.ts` (lock code = SHA-256 of the agreed baseline), saved with the browser's print dialog; `e2e/scope.spec.ts` renders it to a real PDF |
| Target: 0 bytes stored server-side | **Done** | No server code for `/fill` (static page); see the e2e network checks |
| Target: 100% diff/undo consistency | **Done** | Property test, 400 random runs: replaying each reply's changes gives the next state, and undoing every change in any order gives the start (`tests/core/timeline.test.ts`). It found and fixed a real bug: two values for one field in one reply |
| Target: ≥ 85% of open P1/P2 resolved in one round | **Not measured** | Needs real client replies through the link |

## Improvement 3: trust at scale

| Clause | Status | Evidence |
|---|---|---|
| Bundled deliverables | **Done** (Round 3 I2) | One request, several types; checklists per type |
| Target: bundled Missing recall ≥ 95% with 100% offset fidelity | **Met on a small sample** | Bundled requests (n = 3): Missing recall 100% (28/28), quotes verbatim at offsets 100% (13/13), AI and rules (`docs/EVALUATION.md`) |
| Paid zero-retention Gemini + schema-verified backup | Built · **Waiting on people** | `src/ai/gateway.ts`: Gateway with `zeroDataRetention: true`, backup Claude Haiku 5.5 under the same Zod schema; 9 unit tests with mock models. Needs Gateway credits and the owner to set the production env (`AI_PROVIDER=gateway`, `NEXT_PUBLIC_AI_ZDR=1`, `AI_REQUIRE_ZDR=1`). No live call yet |
| Target: 0 free-tier retention | **Not yet** | Production still calls the free tier until the switch above is made |
| ≥ 60 independently labelled requests, `pnpm eval:agreement` | Built · **Waiting on people** | 60 texts (21 dev + 10 held-out + 29 pool, written with Claude Code, disclosed); blank per-person sheets and a `--pair` mode that refuses incomplete sheets |
| Target: kappa ≥ 0.85 | **Not measured** | Needs two people to label all 60 |
