# Contributions

BriefReady was built by a team of four for CodeAstra India 2026, in Round 2 and Round 3. One member wrote and committed the code; the other three owned design, testing and documentation. **All four kept the same roles in Round 3**; what each did in Round 3 is in [Round 3](#round-3) below.

## Team at a glance

| Member | Role | Owned |
|---|---|---|
| **Shriram Baskaran** | Lead developer and architect | Product spec, architecture, the verification pipeline, AI integration, evaluation, tests, deployment |
| **Shakthi R** | Frontend design | Visual design of the frontend: look, layout and design review of the screens |
| **Sharvesh SS** | Testing and quality | Hands-on testing of the prototype with unclear, real-world-style client messages |
| **Sherin Tiffany** | Documentation | Drafting and structuring the project's Markdown documents |

## Shriram Baskaran — lead developer and architect

Shriram designed and built the product end to end.

- **Product and plan.** Wrote the Round 2 build specification ([`docs/BUILD_SPEC.md`](https://github.com/Shriram28Baskar/Brief_Ready/blob/round3-working-docs/docs/BUILD_SPEC.md), kept at tag `round3-working-docs`): the problem, MoSCoW scope, UX, domain rules, API contract, test plan and schedule. Kept the decisions log ([DECISIONS.md](DECISIONS.md)) as the build went, with the alternatives considered for each decision.
- **Architecture.** Designed the core guarantee: *the AI may only point at words; code decides status*. Built the pure-TypeScript core (`src/core`), kept free of React, Next.js and the AI SDK, with the AI injected through two small interfaces. The same core runs on the server, in the browser (rules-only fallback) and in tests.
- **Verification pipeline.** Implemented segmentation with speaker detection, browser-side masking with offset map-back, rule extractors, the four verification layers, status precedence, prompt-injection quarantine, checklists per project type, ranked question templates (English and Hinglish), the brief builder and the client-reply merge with undo.
- **AI integration.** Wired Gemini 3.5 Flash-Lite through the Vercel AI SDK with a flat, schema-validated output, versioned prompts, timeouts, a repair retry and record/replay fixtures, so every test and the offline eval use real recorded responses.
- **Evaluation and testing.** Built the labelled dev, held-out and reply sets and the scorer that produces every number in the README and on `/evidence`. Built the unit, property-based, end-to-end and accessibility test suites.
- **Delivery.** Deployed to Vercel, set up the environment, measured Lighthouse, and ran the security and design reviews whose fixes are logged in DECISIONS.md.
- Directed the AI coding assistant (Claude Code) used throughout, and reviewed and committed every change ([AI_DISCLOSURE.md](AI_DISCLOSURE.md)).

## Shakthi R — frontend design

Shakthi worked on the design side of the frontend: how BriefReady looks and reads on a laptop and a phone.

- Worked on the visual design of the Paste and Review screens: an "annotated document" feel (warm paper, serif headings, mono quotes, marker highlights) that makes the Confirmed / Unclear / Missing marks readable at a glance.
- Reviewed layouts, spacing and type on desktop and mobile, and gave design feedback that shaped the final screens.

**Where this shows up in the repository** (checkable by opening the files):

| Artefact | What it records |
|---|---|
| [`DESIGN.md`](../DESIGN.md) | The visual direction, "The Marked Answer Sheet": a ruled answer sheet in typewriter mono, a red margin rule, felt-tip highlights on values, margin notes in the order the user must act (doubts, gaps, facts). Colour, type and spacing tokens. |
| [`.impeccable/design.json`](../.impeccable/design.json), `.impeccable/surfaces/` | The design system data and per-screen notes derived from that direction. |
| `src/app/globals.css`, `src/ui/marks.tsx` | The paper, ruled-line and pen-mark styling and the Confirmed / Unclear / Missing marks. |

Git authorship: these files were generated with the Impeccable design tool and committed by Shriram; Shakthi's part was the direction and the review feedback they record, which is not visible in commit history.

## Sharvesh SS — testing and quality

Sharvesh tested the prototype the way a freelancer would use it.

- Fed the app many unclear client messages (vague, incomplete and messy requests) and checked that each point was marked correctly and that the brief and questions made sense.
- Checked the website's features end to end and reported what did not work as expected.

**Where this shows up in the repository:** [`docs/USER_FEEDBACK.md` §3 (Internal team testing)](USER_FEEDBACK.md#3-internal-team-testing) records these runs. The messages and results of the individual runs were not written down, so the repository holds the description of the testing, not a per-message log; the fixes that came out of it are listed in DECISIONS.md and were made and committed by Shriram.

## Sherin Tiffany — documentation

Sherin worked on the project's written documentation.

- Drafted and structured the Markdown documents in the repository: the README and the files in `docs/` that explain the architecture, decisions, evaluation, testing, services and AI use.
- Shaped them for the judges: what the product does, how it works and where the evidence is.

**Where this shows up in the repository:** the structure and prose of [`README.md`](../README.md) (16 numbered sections, the judge-criteria map in §3) and of the files in `docs/`: ARCHITECTURE.md, DECISIONS.md, EVALUATION.md, SERVICES.md, AI_DISCLOSURE.md, TESTING.md, USER_FEEDBACK.md and this file. Numbers in them are generated or copied from test and eval output and were later checked and updated by Shriram, with AI help ([AI_DISCLOSURE.md](AI_DISCLOSURE.md)).

## Round 3

The team kept its Round 2 roles: Shriram built, Shakthi on design, Sharvesh on testing, Sherin on documentation.

**Shriram Baskaran** built the Round 3 code, recorded in git (`4562594..2580d75`, **90 commits** on `main` up to the merge of PR #9 on 13 Dec 2026, all from his accounts, plus the 14 Dec final bugfix and test polish):

- **The three §12 improvements:** on-device screenshot and voice intake with the "verify wording" gate, Devanagari rules and group-chat screenshots; the stateless client link, the Request → Reply timeline and the Scope-Locked Sign-Off; bundled requests, the zero-retention Gateway route with a backup model, and the 60-request benchmark with the two-labeller agreement tool.
- **Beyond §12:** agreed scope and change requests, paid-service questions, email threads, WhatsApp export import, work saved on the device, honest retry when the AI is busy, and CI on every push.
- **The frontend redesign** (Brief and Questions workspaces, Fill form, Timeline, intake grid, Light/Dark toggle), then its verification: cross-browser runs, two bugs found and fixed, README screenshots retaken.
- **The submission package:** the Round 3 report, responsible-design and roadmap documents, the complete features list and the final product PDF.
- Each change is listed with its evidence in [round3/CHANGES_ROUND3.md](round3/CHANGES_ROUND3.md); decisions are dated in [DECISIONS.md](DECISIONS.md).

**Shakthi R, Sharvesh SS and Sherin Tiffany** continued in their Round 2 roles (design direction and review; hands-on testing; documentation). As in Round 2, their work reached the repository through Shriram's commits, so it does not appear under their names in git history.

## How the work shows up in the repository

All commits were made from Shriram's accounts. `git shortlog -sn --all` at commit `cc3a997` (2026-12-07, before the changes that update this file): **Shriram28Baskar 95, Shriram28 1, 96 in total**. `Shriram28` is an earlier git identity of the same person, not a fifth contributor. Round 3 on `main` (`4562594..2580d75`, up to the merge of PR #9): **Shriram28Baskar 82, Shriram28 8** (merge commits), 90 in total. All branches at `2580d75` (`git shortlog -sn --all`, 13 Dec 2026): **Shriram28Baskar 187, Shriram28 9, 196 in total**. Run the same command for the current count. Design, testing and documentation work by Shakthi, Sharvesh and Sherin reached the repository through those commits, so it does not appear under their names in git history.

Significant AI assistance (Claude Code) was used for code, tests and documentation, and is disclosed in [AI_DISCLOSURE.md](AI_DISCLOSURE.md).
