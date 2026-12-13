# Services, APIs, models and libraries

Everything BriefReady depends on, with versions as installed (`package.json`, `node_modules` and `pnpm-lock.yaml`). First written 2026-12-06; Round 3 packages added 2026-12-12; every version below re-checked against the lockfile on 2026-12-13. AI tools used only during development are listed in [AI_DISCLOSURE.md](AI_DISCLOSURE.md).

BriefReady has **no database and no accounts**. It uses one AI API (Gemini, directly or through Vercel AI Gateway with a Claude backup) and one host (Vercel), and it stores nothing on the server. Screenshots and voice notes are read **on the device** (Round 3); only the speech model's weights are downloaded from Hugging Face, once.

## External services

| Service | What we use | Notes |
|---|---|---|
| **Google Gemini API** | Model `gemini-3.5-flash-lite`, as proposer and verifier | Free tier, under the Gemini API terms. Live calls checked on 2026-12-05: structured output works, ~1.7 s for a tiny call. Free-tier limits for `gemini-3.5-flash-lite`, read by the team in AI Studio on 2026-12-11: **15 requests per minute, 250,000 tokens per minute, 500 requests per day** (RPD resets at midnight Pacific). One analysis or reply uses at most 2 calls (proposer + verifier), so about 250 live analyses a day; samples replay recorded responses and use none. No 429 was seen in the 45-call recording run or the live eval run. Recording is paced at 4.5 s per call to stay under 15 RPM. Free-tier content may be used to improve Google products, so the server only ever receives **masked** text (phones, emails and links removed in the browser) and never logs it. |
| **Vercel AI Gateway** (Round 3, built, **not switched on yet**) | `AI_PROVIDER=gateway`: primary `google/gemini-3.5-flash-lite`, backup `anthropic/claude-haiku-5.5`, every call with `providerOptions.gateway.zeroDataRetention: true` (src/ai/gateway.ts) | Live model list checked 12 Dec 2026: the backup is listed ZDR for all its providers, the primary for some, so the ZDR filter is required. Turning it on needs Gateway credits (billing) and, in production, `AI_PROVIDER=gateway`, `NEXT_PUBLIC_AI_ZDR=1` and then `AI_REQUIRE_ZDR=1`; auth is Vercel OIDC, locally `AI_GATEWAY_API_KEY`. Until then production uses the direct free-tier Gemini row above. Tested with mock models only; no live Gateway call has been made. |
| **Hugging Face** model hosting (huggingface.co, cdn.hf.co) | Weights of `onnx-community/whisper-base` (q8: encoder 23 MB + decoder 54 MB), downloaded by the browser the first time someone transcribes a voice note, then cached | Only GET requests for model files; the audio is never sent (checked in `e2e/voice-real.spec.ts`: no non-GET request, only these hosts). The OCR files and the ONNX runtime are served from our own origin. |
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
| `@ai-sdk/gateway` | 4.0.162 (bundled with `ai`) | AI Gateway routing and zero-retention option | Apache-2.0 |
| tesseract.js (+ tesseract.js-core) | 7.0.0 (core 7.0.0) | On-device OCR of screenshots, in a worker; files copied to `public/ocr` by `scripts/copy-ocr-assets.mjs` | Apache-2.0 |
| `@tesseract.js-data/eng`, `/hin` | 1.0.0 (`4.0.0_best_int` data, 3.0 MB + 1.4 MB) | English and Hindi OCR language data (dev dependency, copied to `public/ocr/lang`) | MIT package; Tesseract data Apache-2.0 |
| `@huggingface/transformers` | 4.3.2 | On-device speech recognition (Whisper) in a module worker | Apache-2.0 |
| onnxruntime-web | 1.31.0-dev.20260914 (pinned by transformers) | WASM runtime for Whisper, served from `public/asr` | MIT |
| Whisper base (`onnx-community/whisper-base`) | q8 ONNX | Speech model, loaded on first use | MIT (OpenAI Whisper) |

Fonts are self-hosted WOFF2 files under the SIL Open Font License: Tiro Devanagari Hindi, Mukta and Courier Prime. The page makes no CDN or third-party requests, with one exception: the first voice note downloads the Whisper weights from Hugging Face (above).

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
