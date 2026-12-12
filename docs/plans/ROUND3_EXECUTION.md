# BriefReady — Round 3 execution plan (72 hours, final rules)

| | |
|---|---|
| **Written** | 2026-12-11, before the window opens, against `4562594` |
| **Window** | Opens **11 Dec 23:59**, closes **14 Dec 23:59**: 72 h, no late window. Call the start **H0**. Our own submit target is **H70 (14 Dec 21:59)**. |
| **Relationship to ROUND3_PLAN.md** | That plan was written before the final rules came out. It still holds the detailed design of every workstream (W1–W10). **Where the two disagree, this file wins.** The changes are listed in §1. |
| **Committed improvements** | **Superseded on 2026-12-12:** the commitment is §12 of `docs/BriefReady_Round2_Submission.pdf`, as submitted (team decision; DECISIONS.md). Status per clause: `docs/round3/CHANGES_ROUND3.md`. I1–I3 work stays where it overlaps. The earlier answer below is kept for the record: the three named at Round 2 were taken to be ROUND3_PLAN.md §4: **I1** Agreed scope and change requests · **I2** Bundled requests and money-trap questions · **I3** Works on real conversations, every time. (Gate G1, 2026-12-11.) |

---

## 1. What the final rules change in our plan

| Final rule (organisers) | Consequence for us | Change from ROUND3_PLAN.md |
|---|---|---|
| "Deliver **exactly** the three improvements you named… measured against what you committed to." 20 pts | Every clause of the I1–I3 wording is a promise, so we build or declare each one. Nothing outside them counts toward these 20 points. | §2 breaks each improvement into its literal clauses, each with an owner, a test and a demo path |
| "You are not starting anything new and you are not changing direction." | No feature outside I1–I3 and the fixes. | **Cut:** W9 scope timeline, W7.3 tight-deadline question, W1.4 fallback model *unless* G3 shows it is free and easy (it is capacity, not a feature) |
| "A feature that half-works counts against you more than a feature you left out and declared." | Every piece of work ends in one of two states: **done and tested**, or **removed and declared**. Nothing half-built ships. | Each item has a **kill point** (§5). If it isn't green by then, it is reverted and declared in the PDF. |
| "Bad input, an empty state, a refresh, the same action twice — a judge will do all of it." 20 pts | Reliability now means *a hostile solo user*, more than load. | **New workstream J (judge-proofing), §3**, starts at H0 and runs to the end. The W2 uptime probe drops from keep-at-all-costs to nice-to-have. |
| "Someone who did not build it must be able to complete the main journey without a walkthrough." 20 pts | The new I1 screens must explain themselves. Every tab needs an empty state. | **New workstream U (usability with no walkthrough), §4**, including cold-user tests with real people |
| "Someone else must be able to clone the repository and run it from your README." | We run the README on a fresh clone, on Windows and in CI on Linux, and record the result. | New D1 (§6) |
| Submission = link, repo, **product PDF**, feature list, architecture summary, improvements after R2, testing details, roadmap. **No video, no slides, no presentation.** | Drop slides (W11) and the video script. One PDF holds the story; every section of it also exists as Markdown in the repo. | §6 replaces ROUND3_PLAN.md §6 |
| "Built inside the event window. We check." | No product code or commits before H0. Tag Round 2 so judges can diff. | §7, step 0 |

---

## 2. The three improvements, clause by clause

Each improvement's wording is broken into its literal clauses. A clause is **Done** only when it has a unit test, an e2e test in replay mode, a step in the README's "see it in 60 seconds" table, and a before/after screenshot. Design details are in the referenced ROUND3_PLAN.md workstream.

### I1 — Agreed scope and change requests *(W5)*

> "the client's own 'yes' closes the brief; later 'small changes' are caught and answered politely"

| Clause | What ships | Kill point / fallback (declared if used) |
|---|---|---|
| I1.a Ask the client to confirm | Copyable sign-off message (WhatsApp / Email / Plain, EN / Hinglish) built from template + Confirmed words + labelled user text; open P1 fields listed under "Still to agree"; state `sent` | None. This is the core. |
| I1.b The client's own "yes" closes the brief | Rules-only affirmation detector (`core/rules/agreement.ts`), conservative; banner "Agreed with the client on <date> (client: "<their yes>")"; baseline snapshot | **H36:** if the detector has *any* false "agreed" on the test cases, ship manual "Mark as agreed" only (always labelled "Marked agreed by you") and declare it |
| I1.c Manual mark | "Mark as agreed" always available, never shown as client-confirmed | None |
| I1.d Later "small changes" are caught | `mergeReply(..., { baseline })` sorts each reply item into: in agreed scope / fills an open point / **change request**. The agreed section never changes without "Accept into scope" (labelled, with undo) | None. This is the headline. |
| I1.e Answered politely | Change-request reply template (EN + Hinglish), template + client words only | None |

**Proof:** property tests ("agreed scope never changes silently", "no invented text in the sign-off or change-request messages", "agreement never comes from a non-client segment"); eval reply cases "agreement and change-request checks: x/y"; one e2e test that runs the whole I1 path.

### I2 — Bundled requests and money-trap questions *(W6 + W7.1–7.2)*

> "'logo + posts + website' gets every deliverable's checklist; payment-gateway, store and hosting costs are asked about"

| Clause | What ships | Kill point / fallback |
|---|---|---|
| I2.a Every deliverable's checklist | `detectProjectTypes` (primary + secondaries, each backed by a client deliverable item); checklist = de-duplicated union; "Also: …" chips the user can remove | **H40:** if per-deliverable `size` causes false conflicts on the eval, keep the union checklist and put size under each deliverable's own question; declare it |
| I2.b Per-deliverable sizes | `size` scoped by `Norm` unit, so "5 pages" and "30 seconds" never conflict | Same as I2.a |
| I2.c Payment gateway, store, hosting costs asked | Third-party-cost lexicon → a "Before you quote" risk + the question "Who will pay for and own the <item> account?" (EN + Hinglish) | None (pure rules, small) |
| I2.d "Like X" references | "Do you mean the look, the features, or both?" | Drop if behind at H40 (not in the wording; declare nothing) |
| I2.e Open feedback items | Voiceover in the creative content question; user roles for apps | Drop if behind |

**Proof:** 3 bundled-request cases added to the dev set, with before/after per-field accuracy; the blind set (E3) contains bundled requests; a property test that no field appears twice in the checklist.

### I3 — Works on real conversations, every time *(W1, W3, W4, W8)*

> "email threads, WhatsApp exports and Share from the phone; work saved on the device; stays up on the free tier with honest retry"

| Clause | What ships | Kill point / fallback |
|---|---|---|
| I3.a Email threads | Quoted history (`>`, `On … wrote:`, forwarded / Original Message blocks, Outlook headers, `--` signatures, mobile footers) becomes a non-client `quoted` speaker. It is dimmed in the Original pane, and values found only there are listed in the trust panel. | None. This is a correctness risk today. |
| I3.b WhatsApp exports | "Open a WhatsApp export (.txt)" read locally (size-capped, text only), then the existing chat detection | None |
| I3.c Share from the phone | **Outgoing:** the existing native Share… button. **Incoming:** an Android Web Share Target through a service worker, so the shared text never reaches the server unmasked. Versioned, with a kill switch. | **H48:** if it is not reliable on a real Android phone, take it out and declare: "Share to BriefReady: not shipped. A service worker that stays private and can't strand users on an old build needed more testing than the window allowed. Use Open a WhatsApp export instead." Check browser support on MDN before claiming any platform. |
| I3.d Work saved on the device | Autosave to `localStorage` (debounced), "Resume your last request" card, on/off toggle, "Delete saved work", 7-day expiry, quota, private-mode and corrupt-data errors each shown as a one-line notice | None |
| I3.e Stays up on the free tier | Real limits recorded (G3); a provider 429 told apart from our own per-IP limit; idle verifier skipped; a load test at the limit with published numbers | Fallback model only if G3 allows it and it passes the 95% eval gate |
| I3.f Honest retry | "The AI is busy right now (free tier). This result used rules only. [Retry with AI]". The rules-only result stays on screen; the button respects `retry-after`. | None |

**Proof:** the email-thread and export cases in eval; a property test that no Confirmed quote lies inside a `quoted` segment; e2e tests for reload → Resume, forced provider 429 → Retry, and file import; load-test numbers in `TESTING.md`.

**One session-format bump** (`SESSION_VERSION` 2) carries the agreement, `projectTypes` and `quoted` changes together, and v1 files still open. It is written once, in the first phase, by whoever does the `types.ts` change.

---

## 3. Workstream J — judge-proofing (Reliability, 20 pts)

A judge will try to break it on purpose. We try first and turn every attempt into an e2e test, so none of them can break again. **J runs at H0–H3 on the Round 2 production site, before any feature work**, and again on the final build.

### J1 — The abuse matrix (every row becomes an e2e test in `e2e/judge.spec.ts`)

| Area | Action | Expected |
|---|---|---|
| **Bad input** | empty; whitespace only; 1 word; emoji only; numbers only; 6,001+ characters; one 6,000-character line; Tamil / Arabic (RTL) / Chinese; HTML and `<script>`; zero-width and control characters; CRLF; a URL only; a phone number only; our own Brief output pasted back in; the "SYSTEM:" injection; a full WhatsApp export with media lines | A usable screen with a plain explanation every time. Never blank, a spinner forever, or a stack trace. No text runs as HTML. |
| **Empty states** | every Review tab with nothing in it; Reply before any reply; Change requests before agreement; Trust panel with 0 rejected; `/evidence` loaded cold; an unknown URL (404 page) | Each one says what it is and what to do next |
| **Refresh** | refresh on Paste with text typed; during analysis; on each Review tab; after a reply; after agreement; after "Accept into scope"; after an Undo | Back to the same state (through Resume), or a clear Resume card. Never a half state. |
| **Same action twice** | double-click Analyse, Update, Copy, Ask to confirm, Mark as agreed, Accept into scope, Undo, Delete saved work; **paste the same reply twice**; pressing Enter and clicking together | No duplicate request in flight. The second identical reply changes nothing and says so ("No new information in this reply"). The second Accept and Undo do nothing. |
| **Navigation** | Back / Forward during and after analysis; Start over mid-request; two tabs open on the same device | A late response is ignored, not applied over the new state. AbortController is needed: `src/` has none today. Two tabs: the most recent save wins, and the other tab says so. |
| **Network / AI** | offline before Analyse; offline mid-request; slow 3G; server 500; malformed JSON; Gemini timeout; provider 429; our 429 | A rules-only result or a retry message with a working button. Never a hang longer than the stated timeout. |
| **Clipboard / share** | Copy without clipboard permission (Firefox, an insecure context); Share… where `navigator.share` is missing | Fallback: select the text with "Press Ctrl+C". No silent failure. |
| **Storage** | private mode; quota full; corrupt or old-version session in `localStorage`; saving switched off | A one-line notice; the app keeps working |

### J2 — Fix order

A crash or hang comes first, then wrong data (a duplicate apply, a stale response), then a confusing message. Each fix is test-first, with its own commit message: `fix(reliability): …`.

### J3 — Final pass (H56–H60)

Run the whole matrix again on the **production** deploy of the frozen build, at 1280 px and 390 × 844, in light and dark. Record the result in `TESTING.md` as "Judge-proofing matrix: n/n pass".

---

## 4. Workstream U — usable with no walkthrough (Usability and real-world fit, 20 pts)

1. **First 10 seconds.** The paste screen says what it does and what to do, in one line each. The samples sit next to the box ("No request handy? Try one"). The new I1 flow is discoverable from the Brief tab with no instructions: one primary action per state (Draft → **Ask the client to confirm** → Sent → **Paste their reply** → Agreed → change requests).
2. **Every state says what is next.** Reuse the existing "Next" button pattern on the new states.
3. **Plain words.** No internal terms in the UI ("baseline", "ledger", "Layer 3" stay in How checked only).
4. **Cold-user tests with real people (E1, cut down to fit 72 h):** at least **5 people who have never seen it**. Each gets only the URL and a task card: "Paste a client request you've had, get questions to send, then pretend the client said yes and later asked for one more thing." Record time, where they got stuck and what they said, word for word. Fix every point where someone got stuck, then re-test with one new person. **Real people only.** A Claude/Playwright walkthrough can find bugs, but it is labelled as AI-run and never counted as user feedback. *Needs the human team: recruit on day 1 (§8).*
5. **Craft pass.** `/impeccable critique` and `/impeccable audit` on the new I1/I2/I3 states, fixing material findings only. Then `npx impeccable detect src/`, axe in light and dark on every new state, a keyboard-only run through the I1 path, touch targets of 44 px or more, and Lighthouse on production (3 runs each, mobile and desktop). All of it recorded in `TESTING.md`.

---

## 5. Timeline and kill points (H0 = 11 Dec 23:59)

| Window | Work | Done when |
|---|---|---|
| **H0–H3** | Step 0 (§7). Run J1 on Round 2 production and file the bugs. Read the free-tier limits (G3). Set up CI (**ask first**: CLAUDE.md safety rule). Record baseline numbers. | Bug list in `TESTING.md`; CI green on `main` |
| **H3–H12** | Session v2 plus migration; I3.d save and resume; I3.e/f busy and retry; the J1 crash and wrong-data fixes (AbortController, idempotent reply, double-submit guards) | e2e tests for reload, Resume, double actions and 429 → Retry all pass |
| **H12–H36** | **I1 in full** (the headline), I2.a–c in parallel worktrees | I1 e2e passes; **H36 kill point for I1.b** |
| **H24–H40** | I3.a email threads, I3.b export import; E3 blind set frozen (written by people who have not seen the rules) | **H40 kill point for I2 size scoping** |
| **H36–H48** | I3.c share target attempted; I2.d–e if green; first cold-user sessions on the production build | **H48 kill point for I3.c** |
| **H48–H56** | Fix everything the cold-user tests found; U.5 craft pass; real devices (an Android phone and an iPhone); live eval, blind-set run, load test | — |
| **H56** | **Code freeze.** Only fixes for failing tests or real bugs after this. | Production deployed from the frozen commit |
| **H56–H60** | J3 final matrix on production; E6 final numbers from scripts | Every number has a script output behind it |
| **H58–H68** | Documents and PDF (§6); fresh-clone test (D1) | PDF builds from the repo Markdown |
| **H68–H70** | Final read-through of the submission against the form; submit | Submitted with 2 h to spare |
| **H70–H72** | Buffer. Touch nothing unless the link is down. | — |

**Parallel execution with Claude Code.** One worktree per improvement (I1, I2, I3), plus J on `main`. Contract changes go only through one `types.ts` commit made at H3–H6, before the worktrees branch. Merge back to `main` only when `pnpm check`, `pnpm e2e` and `pnpm eval:offline` all pass on the branch. Each `src/core` change is test-first.

---

## 6. Submission package (Documentation and roadmap, 15 pts)

The PDF is built from Markdown in the repo, so the repo and the PDF cannot drift apart.

| Required item | Source in the repo | Content |
|---|---|---|
| Final working project link | README top line | Production URL, plus "no sign-up; try a sample or paste your own request" |
| Source-code repository | — | Public, CI badge, tag `round2-final` plus a compare link to the final commit |
| **Final product PDF** | `docs/round3/PRODUCT.md` → `docs/round3/BriefReady-Round3.pdf` | ~8–12 pages: problem and users; the product in screenshots; the main journey; and every section below, in the form's order |
| Complete list of features | `docs/FEATURES.md` | Every feature, grouped by journey step, each with "where to try it" and its test file. Declared-not-built items in their own short list. |
| Technical architecture and implementation summary | `docs/ARCHITECTURE.md` (updated) | Diagram; the 4-layer verification; masking; the new agreement and change-request flow; the session format; why AI never decides status |
| Improvements after Round 2, incl. the three | `docs/round3/CHANGES_ROUND3.md` | §2's clause table with Done / Declared, a before/after per clause, the metric, the tests and a 60-second path; then the J and U fixes |
| Testing details | `docs/TESTING.md` | Test counts copied from runner output; the judge-proofing matrix; e2e on desktop and phone; eval (dev, held-out, blind) with n and 95% ranges; load test; devices; axe; Lighthouse; cold-user sessions |
| Product roadmap and future plan | `docs/ROADMAP.md` | Now / Next / Later with *why* and effort (ROUND3_PLAN.md §6 draft), "What we will not do", and the known limitations |

**D1 — Clone-and-run proof.** At H62, clone into an empty temp folder on Windows and run exactly the README commands: install, `.env.example` copy, dev, check, e2e, eval:offline. CI runs the same on Ubuntu on every push. Record both in `TESTING.md`. The README needs: Node and pnpm versions (with `corepack enable`), Playwright browser install, and "no API key needed (replay mode)". Remove the stale Groq lines from `.env.example`.

**PDF hygiene.** Every number comes from a script output or session notes, with n. Screenshots come from production. Each section links to its repo file. No claim the product does not literally do (rule R3).

---

## 7. Step 0 (H0, before any code)

1. `git tag round2-final 4562594`. Pushing a tag needs approval: ask first.
2. Decide on the untracked `.claude/agents`, `.claude/skills`, `.vitest/` and `plans/`: commit `plans/`, and gitignore `.vitest/`.
3. Read the free-tier RPM / TPM / RPD for the model in AI Studio and write them into `SERVICES.md` (G3; a human has to read them).
4. Record the baselines: `pnpm check`, `pnpm e2e`, `pnpm eval:offline`, saved as the Round 2 numbers for the before/after.
5. From here on: small commits by Shriram, with no Claude attribution (team rule).

---

## 8. What only humans can do (start at H0, in parallel)

Claude Code can build and test everything else. These five things it cannot do, and **we will not fake any of them**:

| Task | Why it matters | Minimum | If it doesn't happen |
|---|---|---|---|
| Recruit ≥ 5 cold users (U.4) for H40–H52 | Usability (20) | 5 sessions | Report the real n honestly |
| Blind-set writers (E3) | Reliability evidence | 15 requests | Use the held-out set only, and say so |
| A second labeller (E2) | Credibility of the eval | 1 person, ~45 min | Declared as a limitation |
| Hinglish review (E4) | Real-world fit | 1 bilingual reviewer | Stays "self-reviewed" in the limitations |
| A real Android phone and an iPhone (E5) | I3.c; mobile judges | Android required for I3.c | I3.c is declared not shipped |

---

## 9. Score map: where each point comes from

| Criterion | Pts | What earns it |
|---|---|---|
| Completeness | 25 | The full journey from first message to agreed scope and later changes, with no dead end (I1); bundled requests (I2); FEATURES.md has no half-built items; declared cuts |
| Three improvements | 20 | §2: every clause Done or honestly declared, each with a metric, tests and a 60-second path |
| Reliability | 20 | J matrix n/n on production; resume after refresh; idempotent actions; honest free-tier behaviour with Retry; CI green; load-test numbers |
| Usability | 20 | U: cold users finish with no walkthrough; empty states; a11y and Lighthouse; Hinglish; works on phones |
| Documentation and roadmap | 15 | §6: the PDF plus 6 repo docs; clone-and-run proven on 2 OSes; a realistic roadmap with "will not do" |

## 10. Definition of done

- [ ] I1–I3: every clause Done with evidence, or declared in CHANGES_ROUND3.md and the PDF with the reason
- [ ] J matrix n/n on production; `pnpm check`, `pnpm e2e` and `pnpm eval:offline` green locally and in CI on the final commit
- [ ] No-invention property test covers the brief, checklist, questions, sign-off message and change-request reply
- [ ] ≥ 5 real cold-user sessions, or the real n reported honestly
- [ ] Fresh clone runs from the README on Windows and Ubuntu
- [ ] All 8 submission items exist and are submitted by H70
