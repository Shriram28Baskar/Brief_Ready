# Services, APIs, models and libraries

Everything BriefReady depends on, with versions as installed (`package.json` and `node_modules`, 2026-12-06). AI tools used only during development are listed in [AI_DISCLOSURE.md](AI_DISCLOSURE.md).

BriefReady has **no database and no accounts**. It uses one AI API (Gemini) and one host (Vercel), and it stores nothing on the server.

## External services

| Service | What we use | Notes |
|---|---|---|
| **Google Gemini API** | Model `gemini-3.5-flash-lite`, as proposer and verifier | Free tier, under the Gemini API terms. Live calls checked on 2026-12-05: structured output works, ~1.7 s for a tiny call. Free-tier limits for `gemini-3.5-flash-lite`, read by the team in AI Studio on 2026-12-11: **15 requests per minute, 250,000 tokens per minute, 500 requests per day** (RPD resets at midnight Pacific). One analysis or reply uses at most 2 calls (proposer + verifier), so about 250 live analyses a day; samples replay recorded responses and use none. No 429 was seen in the 45-call recording run or the live eval run. Recording is paced at 4.5 s per call to stay under 15 RPM. Free-tier content may be used to improve Google products, so the server only ever receives **masked** text (phones, emails and links removed in the browser) and never logs it. |
| **Vercel** (Hobby plan) | Hosting | Non-commercial use. Project `brief-ready`, production from `main`, region iad1, Node 26.x, Fluid Compute (default function timeout 300 s; our AI calls have shorter timeouts of their own). Env vars: `GEMINI_API_KEY` (sensitive), `GEMINI_MODEL`, `AI_MODE=live`. Vercel Authentication protects preview URLs; the production alias is public. |

## Runtime libraries (shipped in the app)

| Library | Version | Purpose | Licence |
|---|---|---|---|
| Next.js | 16.5.0 | App framework (App Router) and the one API route | MIT |
| React / React DOM | 19.3.1 | UI | MIT |
| Tailwind CSS | 4.3.3 | Styling | MIT |
| Zod | 4.6.7 | Schema validation of input, AI output and responses, on both server and browser | MIT |
| Vercel AI SDK (`ai`) | 7.1.0 | `generateText` with `Output.object` structured output, retries, timeouts | Apache-2.0 |
| `@ai-sdk/google` | 4.0.132 | Gemini provider (`thinkingConfig.thinkingLevel: 'minimal'`) | Apache-2.0 |

Fonts are self-hosted WOFF2 files under the SIL Open Font License: Tiro Devanagari Hindi, Mukta and Courier Prime. There are no CDN or third-party requests from the page.

## Development and testing tools

| Tool | Version | Purpose | Licence |
|---|---|---|---|
| TypeScript | 5.9.3 | Types; `tsc --noEmit` in `pnpm check` | Apache-2.0 |
| Vitest | 5.1.2 | Unit tests | MIT |
| fast-check | 4.11.0 | Property-based tests (no-invention, map-back, highlights) | MIT |
| Playwright (`@playwright/test`) | 1.65.2 | End-to-end tests, desktop and 390 px | Apache-2.0 |
| `@axe-core/playwright` | 4.14.1 | WCAG 2.2 AA checks inside the e2e tests | MPL-2.0 |
| ESLint + `eslint-config-next` | 10.16.0 / 16.5.0 | Lint. Some template ESLint plugins declare ESLint ≤ 9 as a peer, which gives a warning on install. | MIT |
| pnpm | 12.26.0 | Package manager | MIT |
| Lighthouse | via `npx` (not a dependency) | Performance and accessibility scores | Apache-2.0 |
| Context7 | — | Library documentation lookups while building | Development aid only |

## Template
`create-next-app@16.5.0` (App Router, TypeScript, Tailwind, ESLint, `src/`, pnpm).
