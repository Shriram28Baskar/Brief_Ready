# Services, APIs, models and libraries

| Name | Version | Purpose | Licence | Free-tier / notes |
|---|---|---|---|---|
| Next.js | 16.5.0 | App framework (App Router) | MIT | — |
| React / React DOM | 19.3.1 | UI | MIT | — |
| Tailwind CSS | 4.3.3 | Styling | MIT | — |
| Zod | ^4.6.7 | Schema validation (both ends) | MIT | — |
| Vercel AI SDK (`ai`) | 7.1.0 | `generateText` + `Output.object` structured output, retries, timeouts | Apache-2.0 | — |
| `@ai-sdk/google` | 4.0.132 | Gemini provider (`thinkingConfig.thinkingLevel`) | Apache-2.0 | — |
| Vitest | ^5.1.2 | Unit tests | MIT | — |
| Playwright / @axe-core/playwright | ^1.65.2 / ^4.14.1 | e2e + accessibility checks | Apache-2.0 / MPL-2.0 | — |
| fast-check | ^4.11.0 | Property-based tests | MIT | — |
| ESLint + eslint-config-next | ^10 / 16.5.0 | Lint | MIT | Template peer-dependency warning: some eslint plugins declare eslint ≤9. |
| pnpm | 12.26.0 | Package manager | MIT | — |
| Vercel (Hobby) | — | Hosting | — | Non-commercial use. Project `brief-ready`, production from `main`, region iad1, Node 26.x, Fluid Compute default function timeout 300 s (our AI calls have their own shorter timeouts). Env: `GEMINI_API_KEY` (sensitive), `GEMINI_MODEL`, `AI_MODE=live`. Deployment protection: Vercel Authentication on preview/generated URLs; the production alias is public. |
| Google Gemini API | `gemini-3.5-flash-lite` | Proposer + verifier | Gemini API terms | Live calls checked on 2026-12-05 (structured output works; ~1.7 s for a tiny call). Free-tier RPM/RPD were not read from AI Studio (the API does not report them); no 429 was seen in the 45-call recording run or the live eval run (`aiFailures: []`). Recording is paced at 4.5 s/call to stay under 15 RPM. Free-tier content may be used to improve Google products. |
| Context7 | — | Dev-time docs lookup | — | Development aid only. |
