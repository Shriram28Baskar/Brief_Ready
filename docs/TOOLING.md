# BriefReady — Claude Code Tooling Guide (skills, plugins, MCP servers)

**Companion to `docs/BUILD_SPEC.md` (v2) · solo build · checked 5 Dec 2026**
**Save in the repo as `docs/TOOLING.md`. Claude Code should read it after the build spec.**

> **Note for readers:** this is the tooling *plan* written before the build. The tools actually used, and how, are listed in [AI_DISCLOSURE.md](AI_DISCLOSURE.md); the checks they produced are in [TESTING.md](TESTING.md). Four people contributed to BriefReady (see [CONTRIBUTIONS.md](CONTRIBUTIONS.md)); "solo build" here means one person wrote the code.

---

## 1. Verdict in one paragraph

Yes, a small set of tools will make the build **faster, better tested and better looking**. But be clear about what they do: they improve *how* you build, not *what* BriefReady is. "Bigger" in product terms (WhatsApp/Gmail sending, accounts, databases) is on the spec's WON'T list and breaks the "no integrations" rule, so no product-side MCP is recommended. The wins come from:
1. **Discipline**: strict test-first development and verification before "done" (Superpowers).
2. **Current docs**: no code written against outdated AI SDK / Next.js / Gemini APIs (Context7 + Vercel plugin).
3. **A distinctive, audited UI** instead of generic AI-SaaS (Impeccable).
4. **Eyes on the running app**: Claude can click through the real UI, test on a phone-sized screen and run accessibility checks (Playwright MCP, Chrome DevTools).
5. **Safety nets**: automatic type checks, protected `.env`, security review (hooks + security-guidance).

Install **6 core tools on Day 1**, add **2 situational tools later**, and skip the rest (§5). More tools ≠ better: every MCP server and plugin uses up Claude's context and can conflict with others.

---

## 2. Core set — install before Phase 1

| # | Tool | Type | What it gives BriefReady | Install (inside Claude Code unless noted) |
|---|---|---|---|---|
| 1 | **Superpowers** (obra) | Plugin (skills) | TDD (red-green-refactor), writing-plans, systematic-debugging, verification-before-completion, subagent-driven-development, requesting-code-review | `/plugin install superpowers@claude-plugins-official` |
| 2 | **Impeccable** (Paul Bakaus; Apache 2.0) | Skill + `/impeccable` commands + detector CLI | Design skill built on Anthropic's frontend-design, with deeper references (typography, colour, layout, UX writing…), commands to shape, critique, audit, harden, adapt and polish, and a deterministic anti-pattern detector | Terminal, in the repo root: `npx impeccable skills install` → reload Claude Code. (Alternative: `/plugin marketplace add pbakaus/impeccable`.) **Do not also install frontend-design**: both trigger on UI work. |
| 3 | **Context7** | Plugin (MCP + skill) | Up-to-date docs for AI SDK, `@ai-sdk/google`, Next.js 16, Zod, Vitest, Playwright | `/plugin install context7@claude-plugins-official` → restart → `/mcp` → sign in |
| 4 | **Vercel plugin** | Plugin (skills, commands, MCP) | `ai-sdk` and `nextjs` skills synced from source repos; `/vercel-plugin:deploy`, `env`, `status`; runtime logs when the deployed app misbehaves | `/plugin install vercel@claude-plugins-official` |
| 5 | **Playwright MCP** (Microsoft) | MCP server | Claude opens the real app, pastes samples, clicks highlights, checks tabs at phone width, and turns that into Playwright e2e tests | Terminal: `claude mcp add --scope project playwright -- npx @playwright/mcp@latest` |
| 6 | **security-guidance** (Anthropic) | Plugin (hooks) | Reviews Claude's edits for injection, XSS, unsafe DOM use, hard-coded secrets | `/plugin install security-guidance@claude-plugins-official` |
| + | **Project hooks** | Claude Code feature | Type-check after every edit, block edits to `.env*`, run tests when Claude finishes a turn | `.claude/settings.json` (§6) |

Notes per tool:

**1. Superpowers — the process backbone.** Its TDD skill makes Claude write a failing test, watch it fail, then write the minimum code to pass — exactly what `src/core` needs (verification layers, masking, ledger transitions). `verification-before-completion` stops Claude from claiming "done" without running `pnpm check`.
- ⚠️ Its `brainstorming` skill fires on "build X" and wants to redesign from scratch. **The spec is already designed.** Tell Claude: *"The design is final in docs/BUILD_SPEC.md; skip brainstorming; use writing-plans per phase, then TDD."*
- Use `subagent-driven-development` for well-separated tasks (e.g. lexicon data vs. masking), where each task has its own tests. This is how one person gets some of the parallelism a 4-person team would have.

**2. Impeccable — the design system, used in phases.** It has one skill plus commands, all run as `/impeccable <command>`. The ones BriefReady needs, in order:

| Command | What it does | BriefReady use |
|---|---|---|
| `init` | One-time setup: gathers design context, writes `PRODUCT.md` and `DESIGN.md` | Run once at the start of Phase 3. Choose **product** (app UI/tool), not brand. Feed it spec §1.1, §4.1–4.3 so it doesn't invent a different direction. |
| `shape` | Plans the UX/UI before code | Plan Paste + Review screens (two panes on desktop, tabs on mobile). |
| `craft` | Shape-then-build with visual iteration | Build each screen. |
| `typeset` / `colorize` / `layout` | Fix type, colour, spacing | Serif + mono pairing; status colours that also pass contrast; ledger card rhythm. |
| `clarify` | Improves UX copy | Microcopy: status reasons, "To be confirmed", privacy notice, empty states. |
| `harden` | Error handling, text overflow, i18n, edge cases | Long pasted text, Devanagari/Hinglish, empty results, AI-down banner. |
| `adapt` | Different devices | 390 px phone tabs, 44 px touch targets. |
| `critique` | UX review (hierarchy, clarity) | End of Phase 4: "Is it clear in 10 seconds without instructions?" |
| `audit` | Technical checks: accessibility, performance, responsiveness | Phase 7, before the Lighthouse run. |
| `polish` | Final pass for consistency and shipping readiness | Last thing on Day 3 before freeze. |

Skip for BriefReady: `bolder`, `overdrive`, `delight`, `animate` (motion beyond small transitions conflicts with `prefers-reduced-motion` and adds risk), `live` (nice, but time-consuming in a 3-day window).

**Detector CLI:** `npx impeccable detect src/` scans for AI-generated design anti-patterns without using the model. Run it at the end of Phases 3, 4 and 7, and record the result in `docs/TESTING.md`. It's cheap evidence for the Usability criterion.

⚠️ **Keep the spec's direction.** Spec §4.2 asks for an "annotated document" look: warm paper, serif headings, mono quotes, marker-pen highlights. Tell Impeccable during `init` that this is the requested direction, so it refines it instead of replacing it. The spec's accessibility rules (§4.3: status never shown by colour alone, WCAG 2.2 AA) override any styling suggestion.

**3. Context7.** CLAUDE.md already says "verify APIs against installed docs, not memory". Context7 is how Claude does that quickly. Most important for: `generateText` + `Output.object`, `NoObjectGeneratedError`, `providerOptions.google.thinkingConfig.thinkingLevel`, Next.js 16 route handlers, Playwright config.

**4. Vercel plugin.** Its `ai-sdk` skill overlaps with Context7. Use **Context7 for exact API lookups** and **the Vercel plugin for deploy/env/logs**. Privacy: the plugin's telemetry is on by default. Set `VERCEL_PLUGIN_TELEMETRY=off` in your shell, and never paste real client text into prompts.

**5. Playwright MCP.** It is Microsoft's official server and the lightest browser MCP on context. Use it to *explore* the running app, then have Claude write the real `e2e/*.spec.ts` files (spec §10.2), because MCP clicks are not tests. Run it against `pnpm dev` with `AI_MODE=replay` so it never burns Gemini quota.

**6. security-guidance.** Relevant because BriefReady handles pasted text that may contain prompt injection, renders that text with highlights (XSS risk if you ever use `dangerouslySetInnerHTML`), and holds an API key. It complements spec §8; it doesn't replace the injection fixtures.

---

## 3. Situational tools — add only when you reach that phase

| Tool | When | Why | Install |
|---|---|---|---|
| **Chrome DevTools for agents** (Google) | Phase 7 / Day 3 polish | Lighthouse audit (performance, accessibility, best practices), performance traces, console/network inspection on the **deployed** URL; bundled `a11y-debugging` skill. Gives you real numbers for the Usability criterion and `TESTING.md`. | `/plugin marketplace add ChromeDevTools/chrome-devtools-mcp` then `/plugin install chrome-devtools-mcp@chrome-devtools-plugins` |
| **pr-review-toolkit** or **code-review** (Anthropic) | End of Day 2 and Day 3, before tagging `round2` | Separate review agents (tests, error handling, type design, simplification). Catches what the builder agent missed, because the reviewer didn't write the code. Pick **one**; Superpowers' `requesting-code-review` is enough if time is short. | `/plugin install pr-review-toolkit@claude-plugins-official` |

Turn situational MCP servers **off** after use (`/mcp` → disable) to free context.

---

## 4. Phase-by-phase map (matches the phases in the solo kickoff prompt)

| Phase | Use | How to invoke / what to say |
|---|---|---|
| **0 Understand** | Superpowers `writing-plans` (not brainstorming); Context7 | "Skip brainstorming — design is final. Use writing-plans to turn §3.2 MUST items into phase plans. Use Context7 to confirm the AI SDK, Next.js and Gemini APIs named in §2.3 still match before planning." |
| **1 Scaffold** | Context7; Vercel plugin; hooks | "Use Context7 for create-next-app 16 + Vitest + Playwright setup." Then `/vercel-plugin:deploy` for the first preview. Add hooks (§6) right after scaffolding. |
| **2 Core engine** | Superpowers `test-driven-development`, `subagent-driven-development`, `systematic-debugging`; security-guidance (passive) | "Use TDD for every file in src/core. Split masking, segmentation, match, lexicon, layer3, status into separate subagent tasks, each with its own tests." Use systematic-debugging when a regex or offset-mapping test fails. |
| **3 UI (rules-only)** | Impeccable `init` → `shape` → `craft` → `adapt`; Playwright MCP; Vercel plugin | `/impeccable init` (product UI; give it spec §4.1–4.3 as the requested direction), then `/impeccable shape` and `/impeccable craft` for Paste and Review, then `/impeccable adapt` for 390 px. Then: "Use Playwright MCP on localhost: load sample A, click 'modern', confirm the highlight and the item scroll; repeat at 390×844." Run `npx impeccable detect src/`. Deploy with `/vercel-plugin:deploy`. |
| **4 Outputs** | TDD (questions, brief, no-invention property test); Impeccable `craft`, `clarify`, `harden`, `critique`; Playwright MCP | "Write the no-invention property test first." Build Brief/Checklist/Questions/Reply tabs with `/impeccable craft`; `/impeccable clarify` for microcopy; `/impeccable harden` for long text, Hinglish and the AI-down banner; `/impeccable critique` at the end. Use Playwright MCP to check copy buttons and tabs, then write e2e flows 1–2. |
| **5 AI** | Context7 (AI SDK + Google provider); Vercel plugin (env, logs); systematic-debugging | "Look up generateText/Output.object/NoObjectGeneratedError and thinkingConfig in Context7 before writing ai/gemini.ts." `/vercel-plugin:env` to add `GEMINI_API_KEY` to Vercel. If the live route fails, use the Vercel runtime logs. |
| **6 Reply re-run** | TDD (transition table → 7 tests first); Playwright MCP | "Encode each row of §7.5 as a failing test before implementing ledger.ts." Then explore the diff/undo UI with Playwright MCP. |
| **7 Evidence & polish** | Impeccable `audit` → `polish` + detector; Chrome DevTools (Lighthouse + a11y on the deployed URL); pr-review-toolkit; Superpowers `verification-before-completion`, `finishing-a-development-branch` | `/impeccable audit`, fix, then "Run a Lighthouse audit on the deployed URL (mobile), fix accessibility issues, record scores in docs/TESTING.md." Make the ≥2 user-feedback UI changes, then `/impeccable polish` and a final `npx impeccable detect src/`. Then review → fix → tag `round2`. |

---

## 5. Considered and skipped (and why)

| Tool | Decision | Reason |
|---|---|---|
| **frontend-design** (Anthropic) | Replaced by Impeccable | Impeccable starts from frontend-design and adds references, commands and a detector. Installing both makes two design skills compete on every UI task. |
| **feature-dev** (Anthropic) | Skip | Good plugin, but its 7-phase workflow overlaps Superpowers. Two workflow systems fight over who drives. |
| **GitHub MCP** | Skip | `git` + `gh` CLI cover a solo repo. Saves context. |
| **commit-commands** | Optional | Fine for commit messages, but **you** should review and make each commit (judges inspect history). Never let a tool batch days of work into one commit. |
| **Promptfoo** (LLM eval tool) | Skip for Round 2 | Spec §10.3 requires that every number come from *our* `pnpm eval` script and labelled set. Promptfoo adds a second eval system. Reconsider for Round 3 for prompt regression tests across models. |
| **Anthropic `webapp-testing` skill** | Skip | Writes Python Playwright scripts; we already use TypeScript Playwright + Playwright MCP. |
| **Claude in Chrome** | Skip for building | Overlaps Playwright MCP and uses your real signed-in browser. Fine for a final manual look at the deployed site. |
| **Vercel AI Gateway** | Skip | Adds a routing layer, billing setup and another service to disclose. Direct `@ai-sdk/google` is simpler and matches the spec. |
| **Supabase / any DB MCP** | Skip | No database by design (privacy promise from Round 1). |
| **Gmail / WhatsApp / Slack MCPs** | Skip | "No integrations required"; sending is on the WON'T list; copy-paste is the design. |
| **Ralph-style autonomous loops** | Skip | Long unattended runs produce big, hard-to-explain commits. Judges may ask you to explain any part of the code. |

---

## 6. Project hooks (`.claude/settings.json`)

Ask Claude Code in Phase 1: *"Set up these three project hooks per the current Claude Code hooks guide (verify the input format and exit-code behaviour in the docs first), commit `.claude/settings.json`, and test each one."*

1. **PostToolUse on `Edit|Write`** (only when the file is `.ts`/`.tsx`): run `pnpm -s tsc --noEmit` and feed the first ~20 error lines back to Claude, so type errors are fixed immediately.
2. **PreToolUse on `Edit|Write`**: block any edit to `.env`, `.env.*` (except `.env.example`) and `fixtures/ai/*.json`. Fixtures must only be written by the `AI_MODE=record` script, never hand-edited, so recorded AI output stays genuine.
3. **Stop hook**: run `pnpm -s vitest run --changed` (fast, only affected tests) and report failures, so Claude can't end a turn with red tests.

Keep hooks fast. Run full `pnpm check`, e2e and eval through the phase gates, not on every edit.

---

## 7. Add to `CLAUDE.md`

```md
## Tooling (see docs/TOOLING.md)
- Design is final in docs/BUILD_SPEC.md: do NOT run brainstorming; use superpowers writing-plans per phase, then test-driven-development for all src/core code.
- Look up library APIs with Context7 before writing code that uses them (AI SDK, @ai-sdk/google, Next.js, Zod, Playwright).
- UI work: use the Impeccable skill (/impeccable commands), not frontend-design. Wherever docs/BUILD_SPEC.md says "frontend-design", use Impeccable. The "annotated document" direction in spec §4.2 (warm paper, serif headings, mono quotes, marker highlights) is explicitly requested; refine it, don't replace it. Spec §4.3 accessibility rules override styling suggestions. Keep PRODUCT.md and DESIGN.md consistent with the spec.
- Run `npx impeccable detect src/` at the end of each UI phase and record the result in docs/TESTING.md.
- Use Playwright MCP to explore the running app (AI_MODE=replay), then write real e2e tests; MCP clicks are not tests.
- Deploy and manage env vars with the Vercel plugin. Never paste real client text into any tool.
- Never edit fixtures/ai/*.json by hand; only the record script writes them.
- Before saying a task is done: run pnpm check (verification-before-completion).
```

---

## 8. One-time setup checklist (≈15 minutes, before the Phase 0 prompt)

1. In Claude Code: install tools 1, 3, 4, 6 from §2 (one `/plugin install` each). If frontend-design is already installed, uninstall it.
2. Run `/mcp` → sign in to Context7.
3. In the repo folder (terminal): `claude mcp add --scope project playwright -- npx @playwright/mcp@latest`. Run `npx impeccable skills install` after the Phase 1 scaffold exists (it writes to the project's `.claude/skills/`), then restart Claude Code. Commit `.claude/skills/impeccable` and disclose it.
4. Run `export VERCEL_PLUGIN_TELEMETRY=off` (or add it to your shell profile).
5. Run `/plugin` and `/mcp` and confirm everything shows as installed/connected.
6. Add §7 to `CLAUDE.md`; save this file as `docs/TOOLING.md`.
7. After scaffolding (Phase 1), have Claude add the hooks from §6.

---

## 9. Disclosure (hackathon rule: significant tools and AI assistance must be disclosed)

Add every tool you actually used to `docs/AI_DISCLOSURE.md` (development tools: Claude Code, Superpowers, Impeccable (Apache 2.0, based on Anthropic's frontend-design; its skill files are committed in `.claude/skills/`), Context7, Vercel plugin, Playwright MCP, security-guidance, Chrome DevTools if used) and to `docs/SERVICES.md` where it is a service (Context7, Vercel). Only list what you really used. Note that these are **development aids only**: none of them run inside the deployed product, which uses only Gemini (and optionally Groq) plus Vercel hosting.

---

## Sources checked (5 Dec 2026)
- Claude Code docs: Discover plugins (official marketplace `claude-plugins-official`), Hooks guide.
- claude.com/plugins listings: Superpowers, Frontend Design, Feature Dev, Security Guidance, Vercel, Context7.
- Context7 docs: Claude Code client guide.
- Vercel docs: Vercel Plugin for AI coding agents; vercel-plugin README (telemetry).
- Playwright docs: Playwright MCP for Claude Code.
- Chrome for Developers: Chrome DevTools for agents 1.0; chrome-devtools-mcp README.
- Impeccable (pbakaus/impeccable): README (commands, install, detector CLI, licence) and impeccable.style docs.
- anthropics/skills: webapp-testing. Promptfoo docs (assertions, Google provider).
