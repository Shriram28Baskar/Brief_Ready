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

Phase 2 total (2026-12-05): 11 files, 256 tests, `pnpm check` green.

## e2e flows (§10.2)
_To be filled._

## Impeccable detector runs
_Record `npx impeccable detect src/` results per UI phase._

## Lighthouse
_Phase 7._
