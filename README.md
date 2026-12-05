# BriefReady

> Deployed URL: _to be added after the first Vercel deploy._

Paste one client project request. BriefReady marks every point **Confirmed / Unclear / Missing** with the client's own words as evidence, builds a brief from Confirmed details only, and drafts the questions to send back.

**Every line in your brief is the client's own words — or it says _To be confirmed_.**

## Run
```bash
pnpm install
cp .env.example .env.local   # add GEMINI_API_KEY for live AI; AI_MODE=replay works offline
pnpm dev
```

## Test
```bash
pnpm check     # typecheck + lint + unit tests
pnpm e2e       # Playwright (first run: pnpm exec playwright install chromium)
pnpm eval:offline   # evaluation (Phase 7)
```

## Docs
Spec: [docs/BUILD_SPEC.md](docs/BUILD_SPEC.md) · Architecture: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · Decisions: [docs/DECISIONS.md](docs/DECISIONS.md) · AI disclosure: [docs/AI_DISCLOSURE.md](docs/AI_DISCLOSURE.md) · Services: [docs/SERVICES.md](docs/SERVICES.md)

_Architecture summary, limits and the Round 1 → Round 2 progress table are added in Phase 7._
