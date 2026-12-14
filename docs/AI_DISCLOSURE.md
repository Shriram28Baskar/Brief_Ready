# AI and template disclosure

BriefReady was built with significant AI assistance. This page lists every AI tool and template used, which parts of the code they produced, and the one place where AI runs inside the product.

## In short
- **Inside the product:** one model, Google Gemini (`gemini-3.5-flash-lite`). It can only point at words in the client's text. Code decides every status and writes every line of the brief.
- **To build the product:** Claude Code (Claude Opus 5.5) wrote most of the code, tests and docs under the team's direction. The lead developer set the spec, reviewed each change, ran the checks and made every commit.
- **Template:** the project started from `create-next-app@16.5.0`.

## AI inside the product
Gemini (`gemini-3.5-flash-lite`, through the Vercel AI SDK) does two jobs:
1. **Proposer:** returns `{field, segmentId, quote, value}` items that point at the client's words.
2. **Verifier:** says whether each quote supports its value (supported, partial or unsupported).

It never sets a status, never writes text shown as a fact, and never decides who is speaking. Every quote and value it returns is found in the source text and re-sliced from it by offset; anything it cannot point to is rejected and shown in the trust panel. If Gemini is down, a rules-only engine gives a result. Details: [ARCHITECTURE.md](ARCHITECTURE.md) and §6–7 of the Round 2 build spec ([at the tag `round3-working-docs`](https://github.com/Shriram28Baskar/Brief_Ready/blob/round3-working-docs/docs/BUILD_SPEC.md)).

The responses in `fixtures/ai/*.json` are real Gemini output recorded by `pnpm record` for the built-in samples and the eval sets. They are product output, not development help, and they are never edited by hand (a project hook blocks it). All sample and eval texts are invented. The same holds for `fixtures/baseline/*/*.json`: Gemini's answers to the plain and careful baseline prompts (`pnpm eval:baseline -- --record`), written only by that script, used only for the comparison on `/evidence`.

### Added in Round 3
- **Backup model:** with `AI_PROVIDER=gateway`, Claude (`anthropic/claude-haiku-5.5`) answers when Gemini fails, under the same prompt, the same Zod schema and the same four layers. It has the same limits: no status, no claim text, no speaker. The result names the model that answered. Built and tested with mock models; not yet run live.
- **On-device readers:** Tesseract (screenshots) and Whisper base (voice notes) run in the user's browser. They are not generative: they turn pixels and audio into text, which is shown in a card tagged "Transcribed — verify wording" and joins the request only after the user ticks that they checked it.

## Development tools
None of these run in the deployed product.

| Tool | How it was used |
|---|---|
| **Claude Code** (Claude Opus 5.5) | Planning, scaffolding, and writing code, tests and docs under the developer's direction. Disclosed here rather than in commit trailers; every commit was reviewed and made by the developer. |
| **Superpowers** plugin | Process skills: writing-plans per phase, test-driven development, verification before completion. |
| **Impeccable** design skill (Apache 2.0) | UI design from the spec's §4.2 "annotated document" direction: shaping, building, critique, finish reviews, and the `impeccable detect` anti-pattern scans recorded in [TESTING.md](TESTING.md). Its design record is in `DESIGN.md` and `.impeccable/`. |
| **Context7** | Current library documentation (AI SDK, `@ai-sdk/google`, Next.js, Zod, Vitest, Playwright, Gemini API), checked before writing code that uses them. |
| **Claude Code hooks** (`.claude/settings.json`) | Type-check after every edit; block edits to `.env*` and `fixtures/ai/*.json`; run affected unit tests at the end of each turn. |
| **Playwright MCP** | Explored the running app (Reply tab, evidence page, live site) before the real e2e tests were written. |
| **Vercel MCP** | Read the `brief-ready` project and its deployments, added the non-secret env vars `GEMINI_MODEL` and `AI_MODE`, and checked the production deploy. The developer set `GEMINI_API_KEY` in the Vercel dashboard; it is marked sensitive and was never read back. |
| **Lighthouse** (via `npx`, not a dependency) | Performance and accessibility scores in [TESTING.md](TESTING.md). |

## Which parts were AI-generated

| Area | Files | How it was produced |
|---|---|---|
| Domain core: types, schemas, segmentation, masking, matching, rules, lexicon, checklists, status, questions, brief, ledger, risk | `src/core/**` | Claude Code, test-first from the spec; the tests (`tests/core/**`) were written before the code. |
| AI adapter and prompts | `src/ai/**` | Claude Code; API use checked against the current AI SDK and Gemini docs (Context7). Prompts are versioned (`proposer-v1`, `verifier-v2`). |
| API route | `src/app/api/analyze/**` | Claude Code; hardened after automated security reviews (see DECISIONS.md). |
| UI | `src/ui/**`, `src/app/**` | Claude Code with the Impeccable skill, from the spec's design direction and design input from Shakthi R; checked with Impeccable finish reviews and axe. |
| Tests, eval harness, scripts | `tests/**`, `e2e/**`, `eval/*.ts`, `scripts/**` | Claude Code. |
| Eval labels | `eval/dev`, `eval/held-out`, `eval/replies` | Drafted by Claude Code under the developer's direction, **before any AI run**, so the AI's answers could not shape them. Re-read on 2026-12-07 by Shriram Baskaran, the lead developer, who also wrote them (DECISIONS.md, 2026-12-07): a self-review. There is still no independent second rater. |
| Round 3 benchmark pool | `eval/pool/*.json` | 29 invented requests **written by Claude Code** (12 Dec 2026), unlabelled. Labels for the 60-request benchmark come only from two people (`pnpm eval:agreement -- --pair …`); none have been filled in yet. |
| Round 3 Hinglish additions | `src/core/lexicon/terms.ts` | Hinglish/Devanagari terms drafted with Claude Code; **not yet reviewed by a native speaker** (review sheet generated on demand by `pnpm review:hinglish`). |
| Round 3 Devanagari rules | `src/core/rules/parsers.ts`, `deliverables.ts`, `extractors.ts` | Hindi number words, units, months, हज़ार/लाख/करोड़ and Devanagari deliverables drafted with Claude Code; tested on invented sentences, **not yet checked by a native speaker**. |
| Round 3 scripted reply r11 | `eval/replies/r11-client-link-reply.json` | Invented client-link reply **written by Claude Code** (12 Dec 2026); its expected transitions follow the spec's status rules. No recorded AI for it, so it runs rules-only. |
| Round 3 submission documents | `docs/ROUND3_REPORT.md`, `docs/RESPONSIBLE_DESIGN.md`, `docs/ROADMAP.md`, a demo script (removed from `main` on 13 Dec, with the Round 2 build spec, tooling guide and Round 2 PDF; all kept at the tag `round3-working-docs`), README §3 | Drafted by Claude Code on 12 Dec 2026 from the existing records (tests, eval, decisions, git history); every claim was checked against the code or a test, and every link was checked by script. |
| Final product PDF and features list | `docs/round3/BriefReady-Round3.md` (→ `.pdf`), `docs/FEATURES.md`, `scripts/capture-product-screens.mjs`, `scripts/build-product-pdf.mjs` | Drafted by Claude Code on 13 Dec 2026 from the documents above; each feature's test reference was checked against the test files, and features with no dedicated test say so. Screenshots were taken from the live site with invented text only. |
| Docs | `docs/**`, `README.md` | Drafted and structured by Sherin Tiffany with Claude Code. Every number comes from a script (`pnpm eval:offline`, `pnpm eval`) or a recorded test run. |
| Docs audit (13 Dec 2026) | `docs/**`, `README.md` | Claude Code, directed by the team: every document re-checked against the code and a fresh `pnpm check`, `playwright test --list` and `impeccable detect`; stale figures corrected and TESTING.md restructured (DECISIONS.md, 2026-12-13). |

## Reviews and feedback

| What | Who did it |
|---|---|
| Expert usability review ([USER_FEEDBACK.md](USER_FEEDBACK.md) §2) | Claude Code, directed by the team. Labelled there as an AI-run review, not user testing. |
| Cross-browser check (Safari engine and Firefox, 12 Dec 2026; [TESTING.md](TESTING.md)) | Claude Code: ran the suite in Playwright WebKit and Firefox, found and fixed the WebKit Trim bug. Not a test on a real iPhone. |
| Freelancer feedback (USER_FEEDBACK.md §1) | Five real freelancers, contacted by the team over WhatsApp and Instagram. No AI involved in collecting it. |
| Internal testing (USER_FEEDBACK.md §3) | Sharvesh SS, by hand. |

## Templates and prior art
- **Template:** `create-next-app@16.5.0` (App Router, TypeScript, Tailwind, ESLint, `src/`, pnpm), including its generated `AGENTS.md`.
- **Prior art, not used as code:** Google LangExtract, which grounds LLM extractions to character offsets. BriefReady's own contribution is what comes after grounding: status decided in code, a brief that can only hold client words or fixed template text, a visible trust panel and the client-reply diff.
