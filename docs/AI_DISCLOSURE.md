# AI and template disclosure

## Development tools (not part of the deployed product)
| Tool | How it was used |
|---|---|
| Claude Code (Claude Opus 5.5) | Significant AI assistance: planning, scaffolding, writing code and tests under the developer's direction. Disclosed here rather than in commit trailers; every commit is reviewed and made by the developer. |
| Superpowers plugin | Process skills (writing-plans, TDD, verification-before-completion). |
| Context7 | Up-to-date library documentation lookups (AI SDK, @ai-sdk/google, Next.js, Zod, Vitest, Playwright, Gemini API). |
| Claude Code hooks (`.claude/settings.json`) | Type-check after edits, block `.env*` / `fixtures/ai/*.json` edits, run affected unit tests at turn end. |

| Playwright MCP | Explored the Reply tab and the evidence page in a real browser before writing the e2e tests. |

| Vercel MCP (Claude Code connector) | Read the `brief-ready` project and its deployments, added the non-secret env vars `GEMINI_MODEL` and `AI_MODE`, and checked the production deploy. `GEMINI_API_KEY` was set by the developer in the Vercel dashboard (sensitive; never read back). |
| Lighthouse (via `npx`, not a dependency) | Scored the production page; results in `docs/TESTING.md`. |
| Claude Code (expert review) | Ran the structured usability review in `docs/USER_FEEDBACK.md` §1; it is labelled there as an AI-run review, not user testing. |

## Templates and boilerplate
- `create-next-app@16.5.0` (App Router, TypeScript, Tailwind, ESLint, `src/`, pnpm). Includes the generated `AGENTS.md`.

## AI-generated components
Claude Code wrote most of the source under the developer's direction: the developer set the spec (`docs/BUILD_SPEC.md`), chose and reviewed each change, ran the checks and made every commit. By area:

| Area | Files | How it was produced |
|---|---|---|
| Domain core (types, schemas, segmentation, masking, matching, rules, lexicon, checklists, status, questions, brief, ledger, risk) | `src/core/**` | Claude Code with test-driven development from the spec; tests written first (`tests/core/**`). |
| AI adapter and prompts | `src/ai/**` | Claude Code; API usage checked against current AI SDK / Gemini docs (Context7). Prompts are versioned (`proposer-v1`, `verifier-v2`). |
| API route | `src/app/api/analyze/**` | Claude Code; hardened after automated security reviews (DECISIONS.md). |
| UI | `src/ui/**`, `src/app/**` | Claude Code with the Impeccable design skill, from the design direction in spec §4.2 and design input from Shakthi R; reviewed with the Impeccable finish reviewer and axe. |
| Tests, eval harness, scripts | `tests/**`, `e2e/**`, `eval/*.ts`, `scripts/**` | Claude Code. |
| Eval labels | `eval/dev`, `eval/held-out`, `eval/replies` | See "Eval labels" below. |
| Docs | `docs/**`, `README.md` | Drafted and structured by Sherin Tiffany with Claude Code; numbers come only from scripts (`pnpm eval:offline`, `pnpm eval`). |

The Gemini responses in `fixtures/ai/` are machine output from the product's own AI calls, not development assistance.

## Prior art (not used as code)
- Google LangExtract — source-grounded extraction; cited as prior art only.

## Recorded AI responses
- `fixtures/ai/*.json` are real Gemini responses recorded by `pnpm record` for the built-in samples and the eval sets. They are never edited by hand. All sample and eval texts are invented.

## Eval labels
- The labelled eval sets (`eval/dev`, `eval/held-out`, `eval/replies`) were drafted by Claude Code under the developer's direction, before any AI run. They need a review by the team (see DECISIONS.md).

## AI inside the product
- Gemini (`gemini-3.5-flash-lite`) proposes `{field, segmentId, quote, value}` and verifies support. It never sets status or writes brief text. See BUILD_SPEC.md §6–7.
