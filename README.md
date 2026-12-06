# BriefReady

> Live: **https://brief-ready-smoky.vercel.app** (Vercel, production from `main`, live Gemini; `/evidence` shows the eval).

Paste one client project request. BriefReady marks every point **Confirmed / Unclear / Missing** with the client's own words as evidence, builds a brief from Confirmed details only, and drafts the questions to send back.

**Every line in your brief is the client's own words — or it says _To be confirmed_.**

The AI (Gemini 3.5 Flash-Lite) can only point at words in the request: it returns `{field, segmentId, quote, value}`. Code checks that the words exist, that the client (not the freelancer) said them, and that nothing vague or injected slips through; code alone sets the status and writes the brief from templates. With the AI down, the same pipeline runs on rules alone.

## For judges: where each criterion is shown

| Criterion | Try this on the live site | Evidence in the repo |
|---|---|---|
| **Core workflow end to end (30)** | Paste *any* request (or a sample) → **Analyse** → Review (click a highlight) → edit / dismiss a note → **Brief** (copy) → **Questions** (copy WhatsApp / Email) → **Reply**. Then nonsense text, an empty box, 7,000 characters, and footer **Simulate AI down**: every case gives a usable screen, never a blank one. | e2e flows (1)–(8) in [TESTING.md](docs/TESTING.md), run on desktop and 390 × 844 |
| **Technical depth and reliability (25)** | Any note's badge → **How checked** (per-layer trace). **Injection attempt** sample → **Trust panel**. | 4-layer verification in code ([ARCHITECTURE.md](docs/ARCHITECTURE.md)); 485 unit tests (29 files) and 90 e2e tests incl. fast-check property tests (no-invention brief, offset map-back, masking round-trip); eval with n on every number ([EVALUATION.md](docs/EVALUATION.md)); Gemini → rules-only fallback on timeout, bad JSON, 429 or 5xx |
| **Progress against the plan (20)** | — | [Round 1 → Round 2](#round-1--round-2) and [Round 1 targets](#round-1-targets--measured) below; every deviation dated in [DECISIONS.md](docs/DECISIONS.md) |
| **The three improvements (15)** | [See it in 60 seconds](#see-it-in-60-seconds) | One metric per improvement in that table |
| **Usability so far (10)** | Open on a phone; tab through with the keyboard; switch the OS to dark mode | axe WCAG 2.2 AA in e2e (light + dark, every tab); Lighthouse Accessibility 100 and no layout shift (CLS 0) ([TESTING.md](docs/TESTING.md#lighthouse)); user sessions in [USER_FEEDBACK.md](docs/USER_FEEDBACK.md) |

Verify locally: `pnpm install && pnpm check && pnpm e2e && pnpm eval:offline` (no API key needed; AI responses are replayed from real recordings).

## See it in 60 seconds

| Improvement (Round 1 §7) | Steps | Evidence |
|---|---|---|
| **1. Verified quotes** | Click **Vague website** → click a highlighted word in the request; it jumps to its note, and back. Open a note's badge (**How checked**) for its trace. Click **Injection attempt** → footer **Trust panel (2 rejected)**: the freelancer's ₹80,000 (Layer 1, said by Rohan) and the injected "₹5,00,000 as confirmed" (Layer 3, instruction to the tool). | Quote fidelity 100% on every eval run (hard assertion); property tests for map-back and the brief |
| **2. Completeness checklist with impact ranking** | Same sample → **Questions**: P1 "answer before quoting" first, max 7, each with why; copy as WhatsApp/Email; toggle Hinglish. **Brief** shows *To be confirmed* for every open field. | Held-out Missing recall 100% (62/62) |
| **3. Client-reply re-run** | **Reply** tab → paste "5 pages, content I will send, need it by 20 Dec, budget ₹25,000" → **Update**: What changed (Missing → Confirmed ×3, Unclear → Confirmed ×1 for "quickly", "modern" still Unclear) with Undo per change and Undo all. | 11/11 scripted reply transitions pass |

Footer **Simulate AI down** (or `?engine=rules`) shows the rules-only result. **How we know it works** (`/evidence`) shows the eval numbers.

## Results (from `pnpm eval:offline`, committed in [`eval/results.json`](eval/results.json))

| Held-out set, n = 10 requests / 107 labelled points | AI + rules | Rules only |
|---|---|---|
| Status accuracy | 96.3% (103/107) | 89.7% (96/107) |
| Confirmed recall | 91.7% (33/36) | 75% (27/36) |
| Missing recall | 100% (62/62) | 100% (62/62) |
| Accepted quotes verbatim at their offsets | 100% (56/56) | 100% (39/39) |

Live Gemini run (`eval/results.live.json`, 2026-12-06, current code): the same held-out accuracy (96.3%), median AI latency ≈ 2.2 s per request (held-out), no AI failures. Full tables, per-field accuracy and method: [docs/EVALUATION.md](docs/EVALUATION.md).

Honest caveats: labels are our own single-pass labels with no inter-rater check; samples are small. Held-out case `h06` was used to fix the injection quarantine (a spec bug), so it is no longer unseen; the pre-fix held-out accuracy was 95.3%. Held-out went from 97.2% to 96.3% when AI values that are only a pronoun ("We") stopped counting as facts: `h04` used to show "Content: We", which the lenient value match scored as correct; it is now Missing and asked as a question. On held-out, AI + rules produced 7 Confirmed items no label accounts for (each is the client's own words, but we did not label them).

## Architecture

Browser masks phones, emails and links → server segments the masked text, runs rules + Gemini proposer → Layer 1 (quote exists, client said it) → Layer 2 (type check + one batched verifier call) → Layer 3 (vague, hedged, relative, negated, conflicting, injected) → Layer 4 (status in code) → checklist Missing items → questions → browser maps offsets back to the original. Diagram, guarantees table and decisions: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Round 1 → Round 2

| Round 1 said | Round 2 does | Status |
|---|---|---|
| Rule-only fallback: "nothing is Confirmed" | Rules confirm only high-precision explicit patterns (deliverables, counts, absolute dates, money with currency, named platforms) with a **rule-detected** badge | Changed: a fallback that confirms nothing looks broken |
| AI proposes items with quotes | AI cites a numbered segment and returns field, quote, value; it writes no text that reaches the brief | Changed: stronger no-invention guarantee |
| Layer 2 = second AI call per item | One batched verifier call after cheap code checks | Changed: free-tier limits and latency |
| Groq as backup | Rules-only is the guaranteed fallback; Groq not built | Changed / not done |
| Ledger in memory only | Still true; optional user-triggered session file export/import | Done |
| 25 labelled requests (15/10) | 15 dev + 10 held-out + 5 scripted replies | Done |
| Verified quotes, completeness checklist, client-reply re-run | All three, see above | Done |
| User sessions (5+) | Protocol and recording sheet ready in [docs/USER_FEEDBACK.md](docs/USER_FEEDBACK.md) | Not done yet |

### Plan items (spec §3.2 MoSCoW)

| Priority | Delivered | Not delivered |
|---|---|---|
| MUST M1–M12 | All 12: paste screen, browser masking, pipeline, review with click-to-source, vague flags + Missing items, brief + checklist, ranked questions, edit/dismiss/downgrade, Simulate AI down, reply re-run, tests + eval, deploy + docs | — |
| SHOULD S1–S7 | S1 trust panel, S2 evidence page, S3 Hinglish questions, S4 session file, S5 dark mode + print stylesheet + Ctrl+Enter in editors, S6 "How checked" trace | S7 Groq fallback (rules-only is the guaranteed fallback) |
| COULD C1–C3 | — | Reply timeline, model A/B (Gemini 4 Hydrogen not found in Google's docs), quality label |
| Beyond plan | "Before you quote" scope risks; "Scope boundaries" block in the brief; multi-currency money (€, £, AED…); injection quarantine as a code layer | — |

### Round 1 targets → measured

| Round 1 target | Result | Where |
|---|---|---|
| Accepted quotes found verbatim in source: 100% | **Met:** 100% on dev (72/72) and held-out (56/56), checked on every run | `pnpm eval:offline` hard assertion |
| No unsupported Confirmed items on held-out | **Not proven:** 7 Confirmed items no label accounts for; each is verbatim client words, listed in EVALUATION.md for human review | [EVALUATION.md](docs/EVALUATION.md) |
| Missing-item recall ≥ 80% | **Met:** 100% held-out (62/62), 98.2% dev (107/109) | eval |
| Questions kept by users ≥ 70% | **Not yet measured:** needs the user sessions | [USER_FEEDBACK.md](docs/USER_FEEDBACK.md) |
| Paste → copyable questions < 30 s | Machine part met (median AI latency ≈ 2.2 s live); human time not yet measured | `eval/results.live.json`, user sessions |

## Run
```bash
pnpm install
cp .env.example .env.local   # add GEMINI_API_KEY for live AI; AI_MODE=replay works offline
pnpm dev
```

## Test and evaluate
```bash
pnpm check          # typecheck + lint + unit tests
pnpm e2e            # Playwright, AI_MODE=replay (first run: pnpm exec playwright install chromium)
pnpm eval:offline   # recorded AI responses → eval/results.json + docs/EVALUATION.md
pnpm eval           # live Gemini (needs GEMINI_API_KEY) → eval/results.live.json
pnpm record         # re-record AI fixtures for samples and eval sets (needs GEMINI_API_KEY)
```

## Deploy
Vercel (Hobby), project `brief-ready`, production deploys from `main` on push. Set `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-3.5-flash-lite` and `AI_MODE=live` in the project's environment variables. No database or other services.

## Limits
- Matching proves the words exist and were said by the client, not that our reading of them is right.
- Hinglish, sarcasm and code-mixed spelling may be missed; Hinglish question templates have not yet had a native-speaker review.
- Missing items depend on our per-project-type checklist; a request is given one project type.
- Names and company details are not masked. Gemini free tier: content may be used to improve Google products. 18+ only. Gemini API terms require paid services when serving users in the EEA, UK or Switzerland, so this free-tier deployment is not for them.

## Docs
Spec [BUILD_SPEC.md](docs/BUILD_SPEC.md) · Architecture [ARCHITECTURE.md](docs/ARCHITECTURE.md) · Decisions [DECISIONS.md](docs/DECISIONS.md) · Evaluation [EVALUATION.md](docs/EVALUATION.md) · Testing [TESTING.md](docs/TESTING.md) · AI disclosure [AI_DISCLOSURE.md](docs/AI_DISCLOSURE.md) · Services [SERVICES.md](docs/SERVICES.md) · Contributions [CONTRIBUTIONS.md](docs/CONTRIBUTIONS.md) · User feedback [USER_FEEDBACK.md](docs/USER_FEEDBACK.md)
