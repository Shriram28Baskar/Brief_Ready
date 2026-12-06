# Contributions

BriefReady was built by a team of four for CodeAstra India 2026, Round 2. One member wrote and committed the code; the other three owned design, testing and documentation.

## Team at a glance

| Member | Role | Owned |
|---|---|---|
| **Shriram Baskaran** | Lead developer and architect | Product spec, architecture, the verification pipeline, AI integration, evaluation, tests, deployment |
| **Shakthi R** | Frontend design | Visual design of the frontend: look, layout and design review of the screens |
| **Sharvesh SS** | Testing and quality | Hands-on testing of the prototype with unclear, real-world-style client messages |
| **Sherin Tiffany** | Documentation | Drafting and structuring the project's Markdown documents |

## Shriram Baskaran — lead developer and architect

Shriram designed and built the product end to end.

- **Product and plan.** Wrote the Round 2 build specification ([BUILD_SPEC.md](BUILD_SPEC.md)): the problem, MoSCoW scope, UX, domain rules, API contract, test plan and schedule. Kept the decisions log ([DECISIONS.md](DECISIONS.md)) as the build went, with the alternatives considered for each decision.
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

## Sharvesh SS — testing and quality

Sharvesh tested the prototype the way a freelancer would use it.

- Fed the app many unclear client messages (vague, incomplete and messy requests) and checked that each point was marked correctly and that the brief and questions made sense.
- Checked the website's features end to end and reported what did not work as expected.

## Sherin Tiffany — documentation

Sherin worked on the project's written documentation.

- Drafted and structured the Markdown documents in the repository: the README and the files in `docs/` that explain the architecture, decisions, evaluation, testing, services and AI use.
- Shaped them for the judges: what the product does, how it works and where the evidence is.

## How the work shows up in the repository

All commits were made from Shriram's GitHub account (`git shortlog -sn`: Shriram28Baskar 74, Shriram28 1, before the submission-prep commits). Design, testing and documentation work by Shakthi, Sharvesh and Sherin reached the repository through those commits, so it does not appear under their names in git history.

Significant AI assistance (Claude Code) was used for code, tests and documentation, and is disclosed in [AI_DISCLOSURE.md](AI_DISCLOSURE.md).
