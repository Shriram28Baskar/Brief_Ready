# Overnight log — Round 3 build (started 2026-12-11 23:59 IST)

Kept current after every phase and before every push. Numbers are copied from command output, never typed from memory.

## Current numbers

| Gate | Latest result | Commit | When |
|---|---|---|---|
| `pnpm check` | typecheck + lint clean; **604 unit tests passed** (39 files) | `e3350ee` | 12 Dec ~01:30 |
| `pnpm e2e` | **133 passed, 0 failed, 3 skipped** (136) | `e3350ee` | 12 Dec ~01:35 |
| `pnpm eval:offline` | unchanged from Round 2: dev AI 97.7% / rules 90.2%; held-out AI 98.1% / rules 90.7%; replies 11/11; quote fidelity 100%; only timings differ | `e3350ee` | 12 Dec ~01:36 |
| Round 2 baseline | 568 unit; e2e 110 passed, 1 failed (load timeout; 6/6 alone), 3 skipped; eval as above | `4562594` | 12 Dec 00:00 |

Live Gemini calls used today (limit 500 RPD, my stop line 400): **≤ 6** (3 production requests while exploring: 1 analysis + 2 replies, up to 2 calls each).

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

## Decided without you

See `docs/DECISIONS.md` → "Decided while the user was away". Short list:
1. Tagged `4562594` (not `d6ccf5b`) as `round2-final`: it is the last code commit; the later ones only add the Round 2 PDF and screenshots.
2. e2e runs in a git worktree outside OneDrive (Node 26 + OneDrive Files On-Demand makes Playwright find no tests).
3. `.claude/agents/` and `.claude/skills/` left untracked (personal tooling, not part of the product).
4. Autosave is **on by default** (logged with the shared-phone trade-off).
5. Retry with AI is offered for the first analysis only; a reply that fell back to rules is kept as merged (retrying a reply would need its merge undone first). If the user has edits, Retry asks first ("Retry with AI and lose your edits?").
6. W2 uptime probe and W9 timeline cut (ROUND3_EXECUTION §1).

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
