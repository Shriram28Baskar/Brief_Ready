# Architecture

> Draft skeleton (Phase 1). Filled in as the build progresses; final in Phase 7.

## Pipeline
<!-- Mermaid diagram of: mask (browser) → segment → rules + AI proposer → merge → L1 → L2a → L2b → L3 → L4 → checklist Missing → questions → map back (browser). See BUILD_SPEC.md §6.2, §7.1. -->

## Key decisions
<!-- Table with rejected alternatives: v1→v2 changes (§0.1), segment anchoring, value-only AI output, rules always run. Link to DECISIONS.md. -->

## Module map
- `src/core/` — pure TypeScript domain logic (no React/Next/AI SDK). Contract: `types.ts`, `schemas.ts`.
- `src/ai/` — Gemini proposer/verifier, replay provider, versioned prompts.
- `src/app/` — Next.js App Router UI and the single `POST /api/analyze` route.
- `src/ui/` — components.
