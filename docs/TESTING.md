# Testing

> Skeleton. See BUILD_SPEC.md §10.

## Commands
- `pnpm check` — typecheck (`next typegen && tsc --noEmit`) + lint + unit tests.
- `pnpm test` — Vitest unit tests (`tests/**/*.test.ts`).
- `pnpm e2e` — Playwright (`e2e/`), runs the dev server with `AI_MODE=replay`.

## Unit tests
| Area | File | Status |
|---|---|---|
| src/core import boundary | `tests/core/boundary.test.ts` | ✅ |
| Contract schemas | `tests/core/schemas.test.ts` | ✅ |
| Segmentation (plain, WhatsApp, generic chat, system lines, Hindi danda) | `tests/core/text/segment.test.ts` | ✅ 25 |
| Normalise + quote/value matching (incl. repaired quotes) | `tests/core/text/match.test.ts` | ✅ 31 |
| Masking (phones/emails/links, protected money/dates, round-trip property, security regressions) | `tests/core/text/masking.test.ts` | ✅ 54 |
| Lexicon (Unicode boundaries, Hinglish/Hindi, non-standalone) | `tests/core/lexicon.test.ts` | ✅ 15 |
| Parsers + Layer 2a (counts, dates, money) | `tests/core/rules/parsers.test.ts` | ✅ 46 |
| Checklists + display templates | `tests/core/checklists-display.test.ts` | ✅ 10 |
| Rule extractors | `tests/core/rules/extractors.test.ts` | ✅ 12 |
| Layers 1, 3, 4 (incl. L4 precedence truth table, field-gated vague terms, conflicts) | `tests/core/rules/layers.test.ts` | ✅ 25 |
| Pipeline (regression A, examples B/C/E, negation, injection text, AI port seams) | `tests/core/pipeline.test.ts` | ✅ 22 |

| Map back masked → original offsets (property test) | `tests/core/mapback.test.ts` | ✅ 6 |
| API route: errors, no logging, body cap, rate limit, IP handling | `tests/api/analyze-route.test.ts` | ✅ 17 |
| Browser runner: masked-only POST, all fallback paths | `tests/ui/run-analysis.test.ts` | ✅ 7 |
| Highlight runs (property test) | `tests/ui/highlight.test.ts` | ✅ 5 |

Phase 2 total (2026-12-05): 11 files, 256 tests. Phase 3 total: 15 files, 291 tests, `pnpm check` green.

## e2e flows (§10.2)
Playwright, projects `desktop` and `mobile` (390×844), dev server with `AI_MODE=replay`.

| Flow | Spec | Status |
|---|---|---|
| Sample A → counts, aria-live, click-to-source both ways; chat sample ignores freelancer price | (1) | ✅ |
| Paste custom → edit → copy questions | (2) | Phase 4 |
| Reply re-run + undo | (3) | Phase 6 |
| Simulate AI down and `?engine=rules` → rules-only in browser with notice | (4) | ✅ |
| Empty input (no request sent) / too-long input (trim button) | (5) | ✅ |
| Keyboard-only: sample → review → highlight → item | (6) | ✅ desktop |
| axe WCAG 2.2 AA on Paste and Review, light and dark | (7) | ✅ |
| Mobile tabs incl. arrow keys | (8) | ✅ |
| Server receives masked text only; server 500 → rules-only fallback | extra | ✅ |

Phase 3 run (2026-12-05): 24 passed, 2 skipped (viewport-specific).

## Impeccable detector runs
_Record `npx impeccable detect src/` results per UI phase._ Phase 3: not run — Impeccable is not installed yet (user-side setup, TOOLING §8).

## Lighthouse
_Phase 7._
