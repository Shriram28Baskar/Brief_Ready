# BriefReady

> Live: **https://brief-ready-smoky.vercel.app** (Vercel, production from `main`, live Gemini; `/evidence` shows the eval).

Paste one client project request. BriefReady marks every point **Confirmed / Unclear / Missing** with the client's own words as evidence, builds a brief from Confirmed details only, and drafts the questions to send back.

**Every line in your brief is the client's own words — or it says _To be confirmed_.**

The AI (Gemini 3.5 Flash-Lite) can only point at words in the request: it returns `{field, segmentId, quote, value}`. Code checks that the words exist, that the client (not the freelancer) said them, and that nothing vague or injected slips through; code alone sets the status and writes the brief from templates. With the AI down, the same pipeline runs on rules alone.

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
| User sessions (5+) | See [docs/USER_FEEDBACK.md](docs/USER_FEEDBACK.md) | _In progress_ |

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
