# AI and template disclosure

## Development tools (not part of the deployed product)
| Tool | How it was used |
|---|---|
| Claude Code (Claude Opus 5.5) | Significant AI assistance: planning, scaffolding, writing code and tests under the developer's direction. Disclosed here rather than in commit trailers; every commit is reviewed and made by the developer. |
| Superpowers plugin | Process skills (writing-plans, TDD, verification-before-completion). |
| Context7 | Up-to-date library documentation lookups (AI SDK, @ai-sdk/google, Next.js, Zod, Vitest, Playwright, Gemini API). |
| Claude Code hooks (`.claude/settings.json`) | Type-check after edits, block `.env*` / `fixtures/ai/*.json` edits, run affected unit tests at turn end. |

_Add Impeccable, Vercel plugin, Playwright MCP, security-guidance, Chrome DevTools only once actually used._

## Templates and boilerplate
- `create-next-app@16.5.0` (App Router, TypeScript, Tailwind, ESLint, `src/`, pnpm). Includes the generated `AGENTS.md`.

## AI-generated components
_To be listed per component as they land._

## Prior art (not used as code)
- Google LangExtract — source-grounded extraction; cited as prior art only.

## Recorded AI responses
- `fixtures/ai/*.json` are real Gemini responses recorded by `pnpm record` for the built-in samples and the eval sets. They are never edited by hand. All sample and eval texts are invented.

## AI inside the product
- Gemini (`gemini-3.5-flash-lite`) proposes `{field, segmentId, quote, value}` and verifies support. It never sets status or writes brief text. See BUILD_SPEC.md §6–7.
