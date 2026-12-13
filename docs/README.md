# docs/

Start with the [project README](../README.md). It has the live app, a map of the Round 3 criteria (§3) and the architecture. This folder holds the detail behind it.

**The Round 3 submission in one file:** [round3/BriefReady-Round3.pdf](round3/BriefReady-Round3.pdf), the final product PDF (problem and users, the product in screenshots, features, architecture, improvements, testing, roadmap). It is built from [round3/BriefReady-Round3.md](round3/BriefReady-Round3.md) by `node scripts/build-product-pdf.mjs`, so the PDF and the repository say the same thing.

## For judges: read in this order

| # | Document | Time | What you get |
|---|---|---|---|
| 1 | [ROUND3_REPORT.md](ROUND3_REPORT.md) | 5 min | Problem, users, solution, workflow, technology, measured impact, and what changed in Round 3 |
| 1b | [FEATURES.md](FEATURES.md) | 5 min | Complete list of features: where to try each one, the test that proves it, and what is not shipped |
| 2 | [round3/CHANGES_ROUND3.md](round3/CHANGES_ROUND3.md) | 5 min | Each Round 2 §12 commitment with its status and evidence, everything else built in Round 3, before/after numbers |
| 3 | [RESPONSIBLE_DESIGN.md](RESPONSIBLE_DESIGN.md) | 5 min | Privacy (what leaves the device), security (threats and defences), accessibility, responsible AI |
| 4 | [ROADMAP.md](ROADMAP.md) | 3 min | Known limitations, the roadmap (now / next / later) and what we will not do |
| 5 | [TESTING.md](TESTING.md) · [EVALUATION.md](EVALUATION.md) | as needed | Every test run and evaluation number, with sample sizes |
| 6 | [CONTRIBUTIONS.md](CONTRIBUTIONS.md) · [AI_DISCLOSURE.md](AI_DISCLOSURE.md) | 3 min | The team and who did what; how AI was used to build it |

## Reference

| Document | What it covers |
|---|---|
| [BUILD_SPEC.md](BUILD_SPEC.md) | The full specification: problem, research, MoSCoW, UX, domain rules, API, testing, plan |
| [FEATURES.md](FEATURES.md) | Complete list of features by journey step, with where to try each and its test |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Pipeline diagram, guarantees, key decisions with rejected alternatives, module map |
| [DECISIONS.md](DECISIONS.md) | Every decision, dated, with the alternative and the reason |
| [EVALUATION.md](EVALUATION.md) | Generated eval report: per-set and per-field numbers, method, limits |
| [TESTING.md](TESTING.md) | Unit and e2e coverage, accessibility, Lighthouse, cross-browser runs, verification log |
| [SERVICES.md](SERVICES.md) | APIs, models, libraries and services, with versions and licences |
| [AI_DISCLOSURE.md](AI_DISCLOSURE.md) | AI tools used to build it, and AI-generated components |
| [USER_FEEDBACK.md](USER_FEEDBACK.md) | Freelancer feedback, timed sessions, usability review and the fixes made |
| [CONTRIBUTIONS.md](CONTRIBUTIONS.md) | The team and who did what, in Round 2 and Round 3 |
| [DEMO_SCRIPT.md](DEMO_SCRIPT.md) | Optional 3-minute walkthrough script (Round 3 asks for no video; kept for live demos) |
| [TOOLING.md](TOOLING.md) | The Claude Code skills, plugins and MCP servers used to build it |
| [BriefReady_Round2_Submission.pdf](BriefReady_Round2_Submission.pdf) | The Round 2 submission; its §12 is the Round 3 commitment |
| [images/](images/) | Screenshots used in the README |

## Round 3 records

| Path | What it is |
|---|---|
| [round3/BriefReady-Round3.pdf](round3/BriefReady-Round3.pdf) · [.md](round3/BriefReady-Round3.md) | The final product PDF and its Markdown source; screenshots in [round3/pdf-images/](round3/pdf-images/), taken from the live site by `node scripts/capture-product-screens.mjs` |
| [round3/CHANGES_ROUND3.md](round3/CHANGES_ROUND3.md) | Each committed clause with its status and evidence |
| [round3/OVERNIGHT_LOG.md](round3/OVERNIGHT_LOG.md) | Build log, phase by phase, with numbers copied from command output |
| [round3/HINGLISH_REVIEW.md](round3/HINGLISH_REVIEW.md) | Review sheet for the Hinglish and Devanagari lexicon (waiting for a native speaker) |
| [round3/screenshots/](round3/screenshots/) | Before / after screenshots for each improvement |
| [round3/baseline-round2/](round3/baseline-round2/) | Check, e2e and eval output at the start of Round 3 |
| [plans/](plans/README.md) | The Round 3 plan, the execution plan and the per-phase implementation plans |
