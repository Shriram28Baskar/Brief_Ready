# BriefReady — instructions for Claude Code
Read the build spec fully before coding. It is the source of truth. §0.1 lists v2 changes.
The spec and tooling guide were moved off main on 13 Dec 2026 and are kept at the tag round3-working-docs:
`git show round3-working-docs:docs/BUILD_SPEC.md` and `git show round3-working-docs:docs/TOOLING.md`
(https://github.com/Shriram28Baskar/Brief_Ready/tree/round3-working-docs/docs). "The spec" / "spec §" below means that file.
Round 3 commitments: §12 of the Round 2 PDF (same tag, docs/BriefReady_Round2_Submission.pdf); status in docs/round3/CHANGES_ROUND3.md.

## Non-negotiables
- The AI returns only {field, segmentId, quote, value}. It never sets status, never writes claim/brief text, never decides the speaker.
- quote and value shown to users are sliced from the source text by offsets, never copied from AI output.
- A Confirmed item: client speaker, value inside quote, passed Layers 1–4 (spec §6.2). Status is assigned only in core/rules/status.ts.
- Vague terms affect only their lexicon fieldsAffected ("modern" → design_style, not deliverable).
- Brief/checklist = template text + Confirmed client words + labelled user text. Keep the no-invention property test green.
- src/core is pure TypeScript: no React, Next or AI SDK imports. AI is injected via Proposer/Verifier interfaces.
- Server sees masked text only; offsets returned are masked offsets; the browser maps them back.
- No database, no logging of request text, no secrets in the repo.
- Gemini: thinkingLevel 'minimal', no temperature override, flat model-facing schema; enforce limits in code.
- Regexes over user text use the `u` flag and Unicode-aware boundaries, not \b.
- Verify package versions/APIs against installed docs; do not rely on memory.
- Work in MoSCoW order (spec §3.2). Stay inside your ownership area (spec §12.1); contract changes go through types.ts PRs.
- Small commits with clear messages. Do not write code outside the official build window.
- Log decisions in docs/DECISIONS.md. Keep docs/AI_DISCLOSURE.md and docs/SERVICES.md current.
- Before finishing any task: pnpm check (typecheck + lint + unit tests).

## Commands
pnpm dev | pnpm build | pnpm check | pnpm test | pnpm e2e | pnpm eval | pnpm eval:offline

## Tooling (see TOOLING.md at the tag round3-working-docs)
- Design is final in the spec (BUILD_SPEC.md at the tag): do NOT run brainstorming; use superpowers writing-plans per phase, then test-driven-development for all src/core code.
- Look up library APIs with Context7 before writing code that uses them (AI SDK, @ai-sdk/google, Next.js, Zod, Playwright).
- UI work: use the Impeccable skill (/impeccable commands), not frontend-design. Wherever the spec says "frontend-design", use Impeccable. The "annotated document" direction in spec §4.2 (warm paper, serif headings, mono quotes, marker highlights) is explicitly requested; refine it, don't replace it. Spec §4.3 accessibility rules override styling suggestions. Keep PRODUCT.md and DESIGN.md consistent with the spec.
- Run `npx impeccable detect src/` at the end of each UI phase and record the result in docs/TESTING.md.
- Use Playwright MCP to explore the running app (AI_MODE=replay), then write real e2e tests; MCP clicks are not tests.
- Deploy and manage env vars with the Vercel plugin. Never paste real client text into any tool.
- Never edit fixtures/ai/*.json by hand; only the record script writes them.
- Before saying a task is done: run pnpm check (verification-before-completion).