# Overnight log — Round 3 build (started 2026-12-11 23:59 IST)

Kept current after every phase and before every push. Numbers are copied from command output, never typed from memory.

## Current numbers

| Gate | Latest result | Commit | When |
|---|---|---|---|
| `pnpm check` | typecheck + lint clean; **725 unit tests passed** (46 files) | `5957b24` | 12 Dec 05:51 IST |
| `pnpm e2e` | **149 passed, 0 failed, 3 skipped** (152) | `25894a8` | 12 Dec ~02:00 IST |
| `pnpm eval:offline` | dev **n=21** AI 97.6% / rules 92.3% (6 new Round 3 cases, rules-only until recorded); held-out AI 98.1% / rules 90.7% (unchanged); replies 20/20; quote fidelity 100%; reproducibility diff clean | `25894a8` | 12 Dec ~02:00 IST |
| GitHub CI | first run **success** on `5518495` | `5518495` | 12 Dec |
| Production smoke after deploy of `5518495` | **14/14 passed** (paste screen + axe, sample flows, Resume after reload, Delete saved work, same reply twice; desktop + mobile) | `5518495` | 12 Dec |
| Round 2 baseline | 568 unit; e2e 110 passed, 1 failed (load timeout; 6/6 alone), 3 skipped; eval as above | `4562594` | 12 Dec 00:00 |

Live Gemini calls used today (limit 500 RPD, my stop line 400): **≤ 18**: ≤ 6 while exploring (1 analysis + 2 replies); ≤ 12 from the production smoke after the I1 deploy (production is replay-first, so the 3 unrecorded I1 replies × 2 viewports reached Gemini). The phase-1 smoke used only recorded texts. From now on the production smoke uses recorded texts only, plus at most one live analysis.

**Correction (12 Dec ~03:00 IST): running total is now ≤ 22.** My mistake: the production smoke after `5957b24` included `e2e/email.spec.ts`, whose email-thread text has no recorded fixture. Production is replay-first, so it went to live Gemini (≤ 2 calls, one per viewport). That broke my own rule above. `email.spec.ts` stays out of the production smoke until its text is recorded.

## What landed

| Commit | What |
|---|---|
| tag `round2-final` → `4562594` | Round 2 final code commit (pushed). The 4 later commits on 8 Dec are docs-only (Round 2 PDF, screenshots). |
| `59ab7fb` | `.vitest/` gitignored |
| `12676d6` | `plans/` committed |
| `5fb38ec` | GitHub Actions CI (check, e2e, eval:offline, reproducibility diff) |
| `5991d62` | Round 2 baseline outputs, judge-proofing bug list, phase 1 plan, this log |
| `df7fa8d` | Contract: session v2 (scope agreement, project types, quoted speaker), v1 files still open |
| `29664aa`, `edfb337` | I3.d: work saved on this device; Resume / Delete / on-off switch; full, blocked, corrupt storage and two tabs handled |
| `e3350ee` | I3.e/f + J: busy free tier vs our limit vs timeout; Retry with AI (waits out retry-after); 35 s client budget; late answers ignored; same reply twice changes nothing |
| `5518495` | docs: phase 1 results (pushed; CI green; production smoke 14/14) |
| `57993e8` | I1 plan |
| `6043aca` | I1.b: rules-only detector for the client's plain yes |
| `36bfe54` | I1.d: after agreement, new or different reply values become change requests (merge) |
| `6004bf0` | I1.a/d/e core: sign-off message, polite change-request reply, accept into scope + undo |
| `f1a1655` | I1 UI: Brief-tab agreement card, Reply-tab change requests, saved in the session; eval r06–r10; e2e |
| `a990bef` | I1 docs, decisions, screenshots (I1, I3.d, I3.e/f) |
| `4d6a5d3` | Overnight log after I1 (pushed; Vercel deploy success; production smoke **20/20**) |
| `3bcd074` | I2.a/b core: every deliverable's checklist, size per deliverable, eval d16–d18 |
| `0e07f02` | I2 UI: "Also in this request" types with remove / add back; size question for the deliverable left open |
| `4d82977` | I2.c: paid third-party services → question 3 + Before you quote; message preview keyboard-scrollable |
| `343cd9a` | I2 docs (pushed; Vercel success; production smoke **17/17**, 1 live analysis) |
| `5004d1e`, `43dcb77` | I3.a: email quoted history → `quoted` speaker, rejected with a trust-panel reason; dimmed "Earlier message (quoted) — not counted"; eval d19–d21 |
| `213ada8` | I3.b: Open a WhatsApp export (.txt), read on this device; long chats keep the latest messages |
| `25894a8` | I3.a/b docs |

## Decided without you

See `docs/DECISIONS.md` → "Decided while the user was away". Short list:
1. Tagged `4562594` (not `d6ccf5b`) as `round2-final`: it is the last code commit; the later ones only add the Round 2 PDF and screenshots.
2. e2e runs in a git worktree outside OneDrive (Node 26 + OneDrive Files On-Demand makes Playwright find no tests).
3. `.claude/agents/` and `.claude/skills/` left untracked (personal tooling, not part of the product).
4. Autosave is **on by default** (logged with the shared-phone trade-off).
5. Retry with AI is offered for the first analysis only; a reply that fell back to rules is kept as merged (retrying a reply would need its merge undone first). If the user has edits, Retry asks first ("Retry with AI and lose your edits?").
6. W2 uptime probe and W9 timeline cut (ROUND3_EXECUTION §1).
7. **I1.b kill point decided early: the "yes" detector ships** (0 false "agreed" in its tests; consulted only while the scope is sent, on client words, when the reply changes nothing).
8. A different budget after agreement is a **change request**, not a Conflict; accepting replaces the agreed value.
9. Polite change reply quotes the client's whole sentence (no-invention rule), slightly awkward for chatty sentences.
10. **I2 H40 kill point decided early: per-unit size scoping kept** (0 false conflicts); the open per-deliverable size is asked in the size question, not as a second Missing item (declared: one Size section in the brief).
11. Bare "app" never adds a second type; removing an "Also" type = dismissing the open points only it brought.
12. Paid-services question is #3 (P1) within the 7 cap.
13. Forwarded / quoted email content is not counted as the client's words (listed in the trust panel); "Regards, Name" signatures are not detected.
14. Long WhatsApp exports keep the most recent messages that fit.
15. Clock note: Git Bash `date` on this machine prints UTC even with TZ set; times in this log are IST from PowerShell.

## Blocked / needs you

| Item | Why | What I did instead |
|---|---|---|
| Cold-user sessions (U.4, ≥ 5 people) | Needs real people | BLOCKED; any Playwright walkthrough is labelled AI-run, never feedback |
| Real Android phone check (I3.c kill point H48) | Needs the phone | BLOCKED until you test; see I3.c status |
| Blind set writers (E3), second labeller (E2), Hinglish review (E4) | Need people | BLOCKED |

## Phase reports

### Step 0 (H0–H1) — done
- Changed: tag, CI, plans, gitignore; baselines saved in `docs/round3/baseline-round2/`; J bug list in `docs/TESTING.md`.
- Verified: baselines are the raw outputs above; the CI reproducibility check was tested locally (ignores only volatile lines; fails on a real change).
- Uncertain: CI has not run on GitHub yet (first run happens on the next push).

### Phase 1 (H1–H2) — session v2, I3.d, I3.e/f, J-1…J-4 — merged
- Changed: see "What landed".
- Verified: `pnpm check` (604), `pnpm e2e` (133/0/3), `pnpm eval:offline` (unchanged) on `e3350ee`, in the worktree outside OneDrive.
- Uncertain: before/after screenshots for I3.d/f not taken yet (planned with the I1 screenshots from production); the provider-429 path is tested with a mocked SDK error and a rewritten server response, not a real Gemini 429 (deliberately not provoked).

### I1 (H2–H5) — agreed scope and change requests — merged
- Changed: see "What landed"; plan in `docs/superpowers/plans/2026-12-12-r3-i1-agreed-scope.md`.
- Verified: `pnpm check` (670), `pnpm e2e` (139/0/3), `pnpm eval:offline` (unchanged; replies 20/20), repro diff clean, on `a990bef`; `impeccable detect` 0 anti-patterns; screenshots looked at.
- Uncertain: the 5 new reply eval cases have no recorded AI fixtures yet (rules-only offline); the 60-second path for I1 is written in the e2e but not yet in the README; no real client has said "yes" through it (needs testers).

### I2 (H5–H8) — bundled requests and money-trap questions — merged
- Changed: see "What landed".
- Verified: `pnpm check` (708), `pnpm e2e` (143/0/3), `pnpm eval:offline` (dev n=18; repro clean) on `4d82977`; impeccable 0 anti-patterns; screenshots looked at. The docs commit on top is verified by CI on push.
- Uncertain: d16–d18 and the I1 reply cases still need recorded AI (one late live session); I2.d ("like X") and I2.e (voiceover / user roles) not started — optional, will be declared if not done; Hinglish wording of the new questions not reviewed by a native speaker (E4 blocked).

### I3.a + I3.b (H1:20–H2) — email threads, WhatsApp export — merged
- Changed: see "What landed".
- Verified: `pnpm check` (724), `pnpm e2e` (149/0/3), `pnpm eval:offline` (dev n=21, repro clean) on `25894a8`; email cases Round 2 code 23/33 → 32/33 (rules only).
- Uncertain: blind-set email cases (E3) blocked on human writers; real WhatsApp exports from other phone locales (date formats like `12/12/26, 10:00 pm` are covered by the existing parser tests, others are not tested).

### CI red on main for three pushes — found and fixed (12 Dec ~02:15 IST)
- **What happened:** GitHub Actions e2e failed on `4d6a5d3`, `343cd9a` and `cf77ada` (corrected: an earlier version of this entry said two pushes and left out `cf77ada`) (2 tests × mobile in `judge.spec.ts`, "body.notices is not iterable" / rules-only after Retry). Local gates were green on those commits; I checked Vercel and the production smoke after each push but **did not check the CI result before pushing the next commit**. Production was not affected (production smoke passed each time).
- **Cause:** every e2e test comes from one IP; with Round 3's added tests the CI runner passed the real 30-analyses-a-minute limit and the server answered 429.
- **Fix:** `E2E_ANALYZE_LIMIT` for the e2e server only (ignored on Vercel); unit test pins it. From now on: wait for the CI result of each push before the next one.

### I3.c share target — built on a branch, BLOCKED on the Android check (12 Dec ~02:50 IST)
- Branch `r3/i3c-share` (`d258ec0`, `caefde7`), pushed; Vercel preview built (find its URL in the Vercel dashboard under the branch). **Not merged to main.**
- **To test (needs the Android phone):** open the preview in Chrome → menu → Install app → open WhatsApp, long-press a client message → Share → BriefReady. Expected: BriefReady opens with the text in the box and "Opened what you shared. Nothing has been sent yet…". Also share an exported chat (.txt). If it works, merge the branch (gates are green on it); if not, or if nobody tests by H48, declare it not shipped with the plan's wording.
- Security review finding (cross-site form post) fixed with a referrer check; the gap that remains is in DECISIONS.
- **Gates on the branch (re-run 12 Dec ~06:00–06:45 IST on `caefde7`, local only):** GitHub Actions has **not** run on this branch (`ci.yml` triggers only on push to `main` and PRs to `main`); it will run when a PR is opened or the branch is merged. The earlier "e2e 155 passed" was from before `caefde7`, which added 1 test × 2 viewports; the full suite on `caefde7` (160 tests): **156 passed, 1 failed, 3 skipped**. The failure (`[mobile] edits.spec.ts:94` axe with an editor open) is not in share code and passed 3/3 when re-run alone, so it is flaky, not a regression. `pnpm exec vitest run --maxWorkers=4`: **730 passed**. With default workers on a laptop running on battery, fast-check property tests intermittently hit the 5 s timeout, on `main` too (passes alone in ~2 s); environment, not code.

### OneDrive placeholders hid 6 e2e spec files from Playwright — found and worked around (12 Dec ~08:40 IST)
- **What happened:** a local `pnpm e2e` on `caefde7` reported **46 passed, 0 failed** and looked green, but it had run only 6 of the 12 spec files. `edits`, `outputs`, `reply`, `review`, `smoke` and `trust-evidence` (and `global-setup.ts`) had become OneDrive online-only placeholders (reparse tag `0x9000a01a`). Playwright's test discovery skipped them without any warning. Vitest was not affected (47/47 test files ran). CI and Vercel are not affected (fresh checkouts, no OneDrive).
- **Cause (likely, not confirmed):** Node appears to list OneDrive placeholders as links rather than files, so Playwright leaves them out. About 300 tracked files in this checkout are placeholders, and OneDrive can turn local files back into placeholders at any time to free disk space.
- **Workaround:** the 7 placeholder files in `e2e/` were rewritten as ordinary local files with the same bytes (SHA-256 checked before and after; `git status` clean). Then `playwright test --list` found all tests.
- **Re-run with the laptop on AC power:** `main` (`f427be8`): `pnpm check` clean, **725/725** three runs in a row with default workers; e2e **149 passed / 0 failed / 3 skipped** (152 tests). `r3/i3c-share` (`caefde7`): `pnpm check` clean, **730/730**; e2e **157 passed / 0 failed / 3 skipped** (160 tests), including the mobile `edits.spec.ts:94` axe test that failed at 06:00.
- **From now on:** before trusting a local green e2e run, check that the total is 152 on `main` or 160 on `r3/i3c-share` (`pnpm exec playwright test --list`). Lasting fix (not done; owner's choice): set the `Brief_Ready` folder to "Always keep on this device", or keep working in a checkout outside OneDrive.
- **Side note:** git reports `r3/i3c-share` as diverged from `origin/main`, so the branch seems to track `main` rather than its own remote branch. Check the upstream before a plain `git push` from it.
