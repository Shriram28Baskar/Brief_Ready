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

## e2e flows (§10.2)
_To be filled._

## Impeccable detector runs
_Record `npx impeccable detect src/` results per UI phase._

## Lighthouse
_Phase 7._
