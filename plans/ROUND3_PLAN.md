# BriefReady — Round 3 ("The Finish") master plan

| | |
|---|---|
| **Written** | 2026-12-10, against commit `4562594` (`main`) |
| **Status** | Plan only. No code has been written for Round 3 yet. |
| **Who it is for** | The four team members, and every Claude Code session that builds Round 3 |
| **Source of truth for the product** | `docs/BUILD_SPEC.md` (unchanged). This plan adds Round 3 work on top of it; where they disagree on Round 3 scope, this plan wins and the change is logged in `docs/DECISIONS.md`. |
| **Hard constraint** | **Free Gemini tier only.** No paid key, no paid services. |

---

## 0. Read this first: five inputs this plan still needs

These are decision gates. Work that depends on a gate does not start until the gate is answered. Record each answer here (edit the "Answer" column) and in `docs/DECISIONS.md`.

| Gate | Question | Why it matters | Blocks | Answer |
|---|---|---|---|---|
| **G1** | What are the **three improvements** named in our Round 2 submission form for Round 3? | Worth **20 points**. If they were fixed in the form, we must deliver exactly those. | §4 mapping, demo, report | _unanswered_ |
| **G2** | When does the build window open and close, and when is the submission due? | Decides how far down the cut line (§7) we get. | Schedule | _unanswered_ |
| **G3** | Free-tier limits for `gemini-3.5-flash-lite` (and any other free model we may use), read from **AI Studio → our project → Rate limits**: RPM, TPM, RPD. | Google's public docs do not list them; AI Studio does. Every reliability number depends on them. | W1 | _unanswered_ |
| **G4** | The organisers' required format for participant and contribution details. | Required submission item; easy points to lose. | W13 | _unanswered_ |
| **G5** | Format of the final presentation (live pitch? recorded video? length? Q&A?). | Decides the slide count and demo cut. | W11, §9 | _unanswered_ |

**If G1 is still open when building starts:** build the workstreams in the order of §7 anyway; they are the right work under any answer. Our recommended three (if we are free to name them) are in §4.

---

## 1. The thesis: how Round 3 is won

### 1.1 The rubric

| Criterion | Points |
|---|---|
| Completeness of the product | 25 |
| The three improvements delivered | 20 |
| Reliability under normal use | 20 |
| Usability and real-world fit | 20 |
| Documentation and roadmap | 15 |

Required submission: the final product and repository; a concise presentation or report (problem, users, solution, workflow, technology, impact); evidence of testing, reliability improvements and changes made during development; a privacy, security, accessibility and responsible-design explanation; known limitations and a realistic roadmap; participant and contribution details in the required format.

### 1.2 What the rubric tells us

1. **There are no points for novelty.** Every point is for *finishing*, *working*, *fitting real users* and *explaining*. A big new product idea earns nothing by itself, and every new moving part is a new way to lose "reliability under normal use".
2. **Our technical depth is already top-tier** (4-layer verification, code-only status, 568 unit + 111 e2e tests, eval with *n* on every number, a same-model baseline, rules-only fallback, WCAG 2.2 AA). Round 3 will not be won by adding more depth. It will be won by closing the gaps judges can see.
3. **The visible gaps today** (all from our own docs, all verified in the code on 2026-12-10):
   - The workflow stops at *"Draft — not agreed scope"*. There is no "agreed" state, and nothing protects the agreed scope when the client asks for more later.
   - Work is lost on refresh: nothing is saved on the device (no `localStorage` anywhere in `src/`). A client replies hours later; the freelancer has lost the session unless they saved a file by hand.
   - One project type per request (`core/checklists/index.ts`, `detectProjectType`). Real requests bundle "logo + Instagram posts + website".
   - Quoted email history is not recognised (`core/text/segment.ts` has no handling for `>`, `On … wrote:`, forwarded blocks). An old quoted line can count as the client's current words.
   - Rate-limited requests drop silently to rules-only (`ui/run-analysis.ts:79`) with no way to retry with AI. Free-tier limits were never read (`docs/SERVICES.md`).
   - No CI (no `.github/`).
   - User evidence is thin: 3 timed sessions, invented prompts (`docs/USER_FEEDBACK.md` §4). Labels have no second labeller. Hinglish wording is self-reviewed only. Held-out cases h06 and h07 were seen during fixes.
   - No roadmap document; privacy/security/accessibility is spread across files; no concise report.

### 1.3 The Round 3 story (one sentence)

> **From the first WhatsApp message to the agreed scope — and every "small change" after it — every line is the client's own words, or it says *To be confirmed*.**

Round 2 BriefReady helped *before the quote*. Round 3 BriefReady carries the same guarantee **through agreement and change requests**, works on the messages freelancers really get (bundled deliverables, email threads, WhatsApp exports, shared from the phone), never loses work, stays up on the free tier, and is proven with real freelancers.

### 1.4 Non-negotiables (unchanged from `CLAUDE.md`, plus Round 3 rules)

- The AI returns only `{field, segmentId, quote, value}`. Status is assigned only in `core/rules/status.ts`. Displayed text is sliced from the source by offsets.
- Brief/checklist/messages = template text + Confirmed client words + labelled user text. Keep the no-invention property test green, and **extend it to every new output** (sign-off message, change-request reply, agreed-scope section).
- `src/core` stays pure TypeScript. Server sees masked text only. No database, no accounts, no logging of request text, no secrets in the repo.
- **Round 3 rule R1 — zero extra AI calls.** No new feature may add a Gemini call. New features reuse the existing analysis (≤ 2 calls) or are pure rules.
- **Round 3 rule R2 — free tier only.** No paid keys, no paid plans, no paid add-ons (this includes Vercel Pro-only features such as Custom Metrics).
- **Round 3 rule R3 — no overclaims.** Every claim in the UI and docs must be literally true (see §10, the rejected "tamper-proof hash").
- **Round 3 rule R4 — the eval set is frozen before it is run.** The new blind set (E3) is committed before any code sees it, and no rule is tuned on it.
- Commits: small, clear messages, made by the team member who owns the area (spec §12.1). Do not add Claude as author, co-author or contributor in commits.
- Before finishing any task: `pnpm check`. Before finishing any UI phase: `pnpm e2e` and `npx impeccable detect src/`.

---

## 2. Rubric map: where every point comes from

| Criterion | What a judge will check | Where we stand | Workstreams that earn it |
|---|---|---|---|
| **Completeness (25)** | Can a freelancer go from first message to agreed scope to later changes without a dead end? Do all features work together? Is anything half-built? | Strong up to the reply; stops at draft; no persistence; single project type | W3 autosave · W5 agreed scope + change requests · W6 multi-deliverable · W7 sharper questions · W8 share/import |
| **Three improvements (20)** | Each improvement: visible, demonstrable in < 60 s, with a metric and tests; a clear before/after | Depends on G1 | §4 mapping; each workstream ships a before/after + metric |
| **Reliability under normal use (20)** | Many people at once, long messy real text, live AI, phones; does it stay correct and up? | Excellent on tests; unknown under load on the free tier; no CI | W1 free-tier resilience · W2 CI + uptime probe · W4 email hygiene · E3 blind set · E5 real devices |
| **Usability and real-world fit (20)** | Real freelancers, their own requests, their phones; would they use it; does it fit WhatsApp life | n = 3, invented prompts | E1 user study (n ≥ 12) · E4 Hinglish review · W8 share from WhatsApp · W6 bundled requests · W3 resume |
| **Documentation and roadmap (15)** | Concise report; testing/reliability evidence; privacy/security/accessibility/responsible design; limitations; realistic roadmap; contributions | Excellent technical docs, but long; no roadmap; no single responsible-design doc | W11 report + slides · W12 responsible-design doc · W13 changelog, roadmap, limitations, contributions |

---

## 3. Workstreams

Each workstream lists: goal, rubric points, design, files, tests and acceptance, effort (S ≤ ½ day, M ≈ 1 day, L ≈ 2 days of one person with Claude Code), owner (spec §12.1), risks and STOP conditions. Before building any workstream, write its detailed implementation plan with the `superpowers:writing-plans` skill into `docs/superpowers/plans/` (the existing convention), then build `src/core` code test-first (`superpowers:test-driven-development`).

### W1 — Free-tier resilience (Reliability)  · Effort M · Owner: Shriram

**Goal:** under judging-week load, every user gets a correct result fast; when Gemini is rate-limited, the app says so honestly and lets the user retry; we can *prove* how it behaves at the free-tier limit.

1. **Record the real limits (G3)** in `docs/SERVICES.md`: RPM / TPM / RPD per model, the date read, and that RPD resets at midnight Pacific (Google docs). Compute our capacity: each live analysis = up to 2 calls (proposer + verifier), each reply = up to 2 calls.
2. **Tell rate limits apart.** Today `ui/run-analysis.ts` maps any 429 to `LOCAL_NOTICES.rateLimited`. Distinguish (a) our own per-IP limiter (`app/api/analyze/rate-limit.ts`, 30/min) from (b) Gemini quota exhaustion (the route should return a distinct error code, e.g. `ai_busy`, when the AI stage fell back because of a provider 429). Wording: *"The AI is busy right now (free tier). This result used rules only. [Retry with AI]"*.
3. **"Retry with AI" button** on any rules-only result caused by a 429/timeout (not on "Simulate AI down"). It re-runs the same masked text through the server. The rules-only result stays on screen until the AI result arrives; if the retry also fails, keep the rules-only result and say so. Disable the button for the `retry-after` seconds the server returns.
4. **Second free model on provider 429 (only if G3 shows a second free-tier model with its own quota).** Limits are per model per project, so a fallback model roughly doubles capacity at no cost and with no new data terms (same provider, same masked text).
   - Config: `GEMINI_FALLBACK_MODEL` env var, empty = disabled. Primary stays `gemini-3.5-flash-lite`.
   - In `src/ai/gemini.ts`: on a provider 429 from the primary (check the AI SDK error type with Context7 — `APICallError` / status code — do not guess), call the fallback model once. Respect the existing timeouts (20 s proposer, 10 s verifier) as the *total* budget.
   - **Gate before shipping:** run `pnpm eval` live with the fallback model forced on the dev set. Ship only if status accuracy ≥ 95% and quote fidelity = 100%. Record the numbers in `docs/EVALUATION.md` and the decision in `DECISIONS.md`.
   - The engine badge must say which model answered.
   - Fixtures: the replay key includes the model id; record fallback fixtures only via `pnpm record`. Never edit `fixtures/ai/*.json` by hand.
5. **Check the verifier is skipped when there is nothing to verify** (no AI candidates passed Layer 1). If it is already skipped, note it in `SERVICES.md`; if not, skip it (saves quota, no accuracy change — confirm with `pnpm eval:offline`).
6. **Load test at the limit.** `scripts/load-test.ts` (new, dev-only): sends N analyses of **invented** requests to a given URL with configurable concurrency; records status, engine, latency; writes `eval/load-test.json`. Run once against production at a quiet hour with N = 20 at concurrency 5, then N = 20 at concurrency 20. Report in `docs/TESTING.md`: share of results with AI, share rules-only, p50/p95 time to a usable result, zero blank screens. Budget: ≤ 80 Gemini calls per run; check G3 RPD first.

**Acceptance:** unit tests for the error mapping and the fallback path (mock model, no network); e2e: forced provider-429 → rules-only result + "Retry with AI" → AI result (replay mode); load-test numbers published; `SERVICES.md` has the real limits.
**STOP if:** the fallback model fails the 95% gate (ship without it, document); the SDK cannot distinguish provider 429 cleanly (report, don't parse error strings).

### W2 — CI and an uptime probe (Reliability)  · Effort S · Owner: Shriram · **Ask the team before adding CI config (CLAUDE.md safety rule)**

1. **GitHub Actions `ci.yml`** on push and PR to `main`: `pnpm install --frozen-lockfile` → `pnpm check` → `pnpm exec playwright install --with-deps chromium` → `pnpm e2e` (replay mode, no key) → `pnpm eval:offline` → fail if `eval/results.json` changed (git diff --exit-code), which proves the committed numbers are reproducible. README badge.
2. **Hourly uptime probe** (scheduled workflow): POSTs one fixed, invented request to production `/api/analyze`, records time, HTTP status, `engine`, latency and fallback notice — **never** any response text beyond those fields. Appends one line to `monitor/probe.jsonl` on a separate branch `monitor-data` (so `main` history stays clean; judges read it). ≈ 48 Gemini calls/day — check against G3 RPD and halve the frequency if needed.
3. A small script `scripts/probe-summary.ts` turns the log into: uptime %, AI-answered %, p50/p95 latency, per day. Shown in `docs/TESTING.md` and on `/evidence` as "Production, last 7 days".

**Acceptance:** CI green on `main`; probe has run ≥ 3 days before submission; summary numbers in TESTING.md come from the script.
**STOP if:** the repo is not on GitHub Actions-capable hosting or the team declines CI changes.

### W3 — Never lose work: save on this device and resume (Completeness, Real-world fit)  · Effort M · Owner: Sherin (UI) + Shriram (session format)

**Why:** Improvement "client-reply re-run" only works in real life if the session survives the hours until the client replies.

- Reuse the existing session format (`ui/session.ts`: `serializeSession`, `parseSession`, `SESSION_VERSION`). Autosave the current session to `localStorage` (key `briefready:last-session`) after each analysis, edit, reply or undo (debounced ~500 ms).
- **On the paste screen:** if a saved session exists and is < 7 days old: a card *"Resume your last request — saved on this device, <relative time>. [Resume] [Delete]"*. Older sessions are deleted on load.
- **Controls:** in "About your data": *"Save my work on this device"* toggle (default **on**; decision to log in DECISIONS.md with the shared-phone trade-off), and *"Delete saved work now"*. Start over also offers "Delete saved work".
- **Errors handled explicitly** (no silent catch): `QuotaExceededError`, storage disabled (private mode), corrupt JSON (use `parseSession`'s errors) → a one-line notice, the app keeps working.
- **Privacy text:** "Saved only in this browser on this device. Never sent anywhere. Anyone using this browser can see it."
- If W6 changes the session shape, bump `SESSION_VERSION` and migrate v1 files (old session files must still open).

**Acceptance:** unit tests for save/load/expiry/corrupt/quota; e2e: analyse → reload → Resume → same ledger, edits and reply history; toggle off → nothing in storage; Delete works; axe clean.

### W4 — Real conversations: email threads and quoted history (Reliability, Real-world fit)  · Effort M · Owner: Shriram (segmentation)

**Why:** emails are a stated input (PRODUCT.md). Today a quoted earlier message (`> budget 20k`) or a forwarded block can be read as the client's current words — a correctness risk, not just friction.

- In `core/text/segment.ts`, detect and mark as a non-client speaker `quoted` (like the existing `system` speaker, so Layer 1's speaker check rejects them as Confirmed sources):
  - lines starting with `>` (any depth);
  - reply headers: `On <date>, <name> wrote:` (English), Gmail/Outlook forms; everything after the header in the same block;
  - `-----Original Message-----`, `---------- Forwarded message ---------`, Outlook `From: … Sent: … To: … Subject:` blocks;
  - signatures: a line that is exactly `-- ` / `--`, and mobile footers (`Sent from my iPhone`, `Sent from my Android`, `Get Outlook for …`).
- Unicode-aware regexes with the `u` flag; no `\b`. Offsets must still map back exactly (masking round-trip property test stays green).
- **UI:** quoted blocks render dimmed in the Original pane with a label *"Earlier message (quoted) — not counted"*. The trust panel lists values found only in quoted text as *"From quoted history — not the client's current words"*.
- **Do not** try to detect generic signatures like "Regards, Name" (too risky: it would eat real content). Log this limit.
- Add 3 email-thread cases to the **dev** set (not held-out), and 2 to the blind set E3 written by someone else.

**Acceptance:** unit tests per pattern incl. Hinglish body + English header; property test: no Confirmed item's quote span lies inside a `quoted` segment; e2e with an email-thread sample; eval numbers unchanged or better on existing sets.
**STOP if:** any existing eval case changes status unexpectedly — investigate before continuing.

### W5 — Agreed scope and change requests (Completeness, Improvements, Real-world fit)  · Effort L · Owners: Sharvesh (`ledger.ts`, `brief.ts`, `questions.ts`) + Shriram (`types.ts`) + Sherin (UI)

**Why:** this finishes the workflow (Draft → Agreed) and answers the most expensive real problem — "small changes" after the price is agreed — by **extending Improvement 3 (client-reply re-run)**, not by building a second product. Zero extra AI calls (R1): every client message is analysed exactly like a reply today.

**5a. Ask the client to confirm the scope.**
- New action on the Brief tab: **"Ask the client to confirm"** → a copyable message (WhatsApp / Email / Plain, English / Hinglish), built only from template text + Confirmed client words + labelled user text:
  > Hi! Before I start, here is what I have from your messages: • Website, 5 pages ("5 pages") • Content from you ("I will send the content") • Delivery 20 Dec ("by 20 Dec") • Budget ₹25,000 ("₹25,000"). Not included: <scope boundaries>. Still to agree: <open fields>. Please reply YES if this is right, or tell me what to change.
- Open P1 fields are listed under "Still to agree", never hidden. The scope state becomes `sent` (with the time).

**5b. Record agreement — decided by code, conservatively.**
- When the client's next message is pasted into Reply, a rules-only detector `core/rules/agreement.ts` checks client segments for a plain affirmation: `yes`, `ok`, `okay`, `confirmed`, `agreed`, `sounds good`, `go ahead`, `haan`, `ha`, `theek hai`, `thik hai`, `done`, `👍`, `✅` (lexicon file, `u` flag).
- **Agreement is recorded only if** the affirmation is not negated, hedged or conditional (`yes but`, `ok but add`, `haan lekin`, `maybe`, `?`) **and** the same reply adds or changes nothing. If the reply also adds or changes something, it is "Agreed with changes" → those become change requests (5c), and the agreement is recorded on the rest only if the affirmation clause is clean — when in doubt, **do not** record agreement; show *"Couldn't tell if the client agreed — mark it yourself?"*.
- The agreement stores: time, the reply doc id, and the **quote span of the client's "yes"** (sliced by offset like every other quote), plus a **baseline snapshot** (ids, fields, values, spans of every Confirmed item at that moment).
- **Manual mark:** "Mark as agreed" is always available, labelled **"Marked agreed by you"** — never shown as client-confirmed (same principle as "Edited by you").
- Brief banner changes from *"Draft — not agreed scope"* to *"Agreed with the client on <date> (client: "<their yes>")"* or *"Marked agreed by you on <date>"*.

**5c. After agreement, new messages are checked against the agreed scope.**
- Add an option to `mergeReply` (`core/ledger.ts`): `{ baseline?: Baseline }`. When a baseline exists, each reply item is classified by code into:
  - **In agreed scope** — same field and value as a baseline item (fold/`compareNorms` = same) → no change, shown as "already agreed".
  - **Fills an open point** — field was Missing/Unclear at agreement → merged as today, labelled *"Added after agreement"*.
  - **Change request** — a new deliverable or feature, or a different value for a baseline field (any `superseded` or `conflict` transition, any `created` item on `deliverable`/`features`/`size`/`platform`) → **not merged into the agreed scope**. Recorded as a new `ReplyChangeKind` `change_request` with the client's quote, shown in a "Change requests since agreement" section of the brief and Reply panel. The agreed section of the brief never changes without an explicit user action ("Accept into scope", labelled, with undo).
- **Change-request reply:** a copyable template per batch: *"Happy to help with <client words>. It wasn't in the scope we agreed on <date>, so it's extra work. Shall I send a price and time for it, or swap it for something already planned?"* (EN + Hinglish). Template + client words only.
- Undo works for every new transition (reuse `undoChange`).

**Data contract (types.ts PR by Shriram, announced to the team):** `ScopeAgreement = { state: 'draft' | 'sent' | 'agreed'; by: 'client' | 'user'; sentAt?; agreedAt?; agreedSpan?: Span; baseline?: BaselineItem[] }`; new `ReplyChangeKind` `'change_request'`; new `HistoryEvent.kind` values as needed. Session format: bump `SESSION_VERSION`, migrate v1.

**Tests:**
- Unit (TDD): affirmation detector (positives, negatives, hedges, conditionals, Hinglish, emoji); every classification branch of `mergeReply` with a baseline; undo of each.
- **Property tests (fast-check):** (1) after agreement, no baseline item's field/value/span changes unless an explicit user "Accept into scope" event exists; (2) the sign-off message and change-request reply contain only template text, Confirmed client words and labelled user text (extend `tests/core/brief.property.test.ts`'s approach); (3) agreement is never recorded from a non-client segment.
- Eval: new scripted reply cases in `eval/replies/` (e.g. plain "yes", "haan theek hai", "yes but add a blog", "ok", "also add Hindi version same price na?", a freelancer "ok" in a chat — must not count). Report "agreement and change-request checks: x/y pass".
- e2e (replay): sample → Ask to confirm (copy asserted) → reply "yes, go ahead" → Agreed banner with quote → reply "also add a blog, same price na?" → change request + copied reply → Accept into scope → Undo.

**STOP if:** the affirmation detector cannot reach zero false "agreed" on the test cases — fall back to manual "Mark as agreed" only (still labelled) and document; never ship a detector that can mark agreement wrongly.

### W6 — Requests with several deliverables (Completeness, Real-world fit)  · Effort L · Owners: Sharvesh (`checklists/`, `questions.ts`) + Shriram (`types.ts`, `pipeline.ts`)

**Why:** "logo + Instagram posts + website" and "app + admin dashboard" are normal requests; today one `ProjectType` wins and the others' checklist fields are dropped (README §14 limitation).

- `detectProjectType` → `detectProjectTypes`: returns a **primary** type plus **secondary** types, each backed by a Confirmed or Unclear deliverable item (never guessed). The user's type chip still overrides the primary; detected extras show as removable chips *"Also: Logo · Instagram posts"*.
- Checklist = union of the `CHECKLISTS` fields of all active types, de-duplicated; commercial fields (budget, deadline, revisions, definition_of_done, content_provider) appear once.
- **Per-deliverable size.** `size` is in `SINGLE_VALUED` (`core/types.ts:30`), so "5 pages" and "30 seconds" could be read as a conflict. Scope `size` by deliverable kind using the `Norm` unit (pages/screens vs seconds/dimensions vs posts) so different units never conflict; same unit + different number still conflicts. Check the existing creative-size handling first (`parseCreativeSpec` in `core/rules/parsers.ts`, used by `core/rules/layer2a.ts`; and how `mergeReply` in `core/ledger.ts` compares sizes via `compareNorms`) — reuse it.
- Questions: one per field as today, but type-specific hints per active deliverable (e.g. "How many pages for the website, and how long should the video be?"). Keep the max of 7; ranking unchanged.
- Add the two open feedback items while here: name **voiceover** in the creative content question; ask about **user roles** for apps/web apps (`USER_FEEDBACK.md` §1).
- Contract: `AnalysisResult.projectType` stays (the primary) for compatibility; add `projectTypes: ProjectType[]`. Session migration as in W3/W5 (one version bump for all Round 3 changes if they land together).

**Tests:** unit for detection, union, per-deliverable size and the new hints; property test: a field never appears twice in the checklist; eval: add 3 multi-deliverable cases to the dev set and report per-field accuracy before/after; existing numbers must not drop by more than one item (investigate any drop).
**STOP if:** per-deliverable size needs a redesign of `Norm` comparison beyond units — report back with options.

### W7 — Questions that catch real money traps (Real-world fit)  · Effort S–M · Owner: Sharvesh

Pure rules, zero AI calls, each output a fixed sentence plus the client's own words (keeps DECISIONS #106: no scores, no verdicts).

1. **Third-party costs and accounts.** A lexicon (`core/lexicon/`) of paid third-party items: payment gateways (Razorpay, Stripe, PayU, Paytm, UPI gateway), app stores (Play Store, App Store, developer account), domain, hosting, SSL, WhatsApp Business API, SMS/OTP, Google Maps API, stock photos/footage/music, fonts, email service. If the client's words mention one and no item states who pays/owns it → a "Before you quote" risk and a question: *"You mentioned <client words>. Who will pay for and own the <item> account?"* (EN + Hinglish).
2. **"Like X" references.** When an item is Unclear with reason `reference` and the quote matches `like/jaisa/jaisi <Name>`: question *"You said 'like <Name>'. Do you mean the look, the features, or both? Which 2–3 parts matter most?"*
3. **Optional — tight deadline for app-type work:** only if an absolute deadline is Confirmed, the deliverable is `mobile_app` or `web_app`, and the deadline is ≤ 7 days after the analysis date → a question (never a verdict): *"Is a first version by <date> okay, with the rest after?"* Build only if time allows; drop first.

**Tests:** unit per lexicon entry (incl. Hinglish and Devanagari spellings), no-invention property test covers the new questions; eval: question keep-rate in E1 sessions.

### W8 — Get the message in from the phone (Real-world fit)  · Effort M · Owner: Sherin (+ Shriram review for privacy)

1. **Open a WhatsApp export.** On the paste screen: "Open a WhatsApp export (.txt)" — read locally with `FileReader`, size-capped, text only, then the same flow (chat auto-detection already exists: `isWhatsAppChat`). `.zip` exports with media: tell the user to export "Without media".
2. **Share → BriefReady (installable app).** Web app manifest (`app/manifest.ts`, Next.js App Router — check the version-matched docs in `node_modules/next/dist/docs/` first) with a `share_target` for `text/plain` text and files.
   - **Privacy requirement:** the shared text must **never reach the server unmasked** — not in a URL (server logs record URLs) and not in a POST body. Use a **service worker** that intercepts the share-target request locally and hands the text to the page; the server never sees it. Add a test that asserts no network request carries the shared text.
   - Service worker: network-first for the app shell, versioned, with a kill switch (unregister on a flag), so a bad worker can't strand users on an old build.
   - **Platform honesty:** the Web Share Target API is supported on Android Chrome; as far as we know iOS Safari does not support it — verify against current MDN/web.dev before writing any claim, and say "Android" in the UI/docs if confirmed.
3. Keep the existing **Share…** button (native share sheet) for sending questions back.

**Acceptance:** e2e for file import; unit/e2e for the service-worker hand-off (Playwright can test the SW route on Chromium); manual check on a real Android phone (E5); Lighthouse PWA/installability checked; privacy test green.
**Cut first** if time is short (after W7's optional item).

### W9 — Scope timeline (Completeness, nice to have)  · Effort M · Owner: Sherin

A chronological view of the conversation: Request → Reply 1 → "Ask to confirm" sent → Agreed → Change requests, each showing which fields it resolved, superseded or raised. Built from existing `HistoryEvent`s and `ReplyRecord`s — no new data. Build only after W1–W8. (Spec COULD C1.)

### W10 — Polish pass on what exists (Usability)  · Effort S–M · Owner: Sherin + Shakthi

- Run `/impeccable critique` and `/impeccable audit` on Paste, Review (all tabs), the new Agreed/Change-request UI and `/evidence`; fix material findings only; `npx impeccable detect src/` result into `docs/TESTING.md`.
- First-10-seconds check for the new story: the paste screen must now say, in one line, that BriefReady follows the scope through agreement and changes.
- axe in light + dark on every new screen/state; keyboard-only path through Ask-to-confirm → Agreed → Change request; touch targets ≥ 44 px; 390 × 844.
- Lighthouse on production after all UI work (3 runs each, mobile + desktop), recorded.

### W11–W13 — Submission documents: see §6.

---

## 4. The three improvements (G1)

**If our Round 2 form already named three improvements for Round 3**, map each to the workstreams above, and give each: a before/after screenshot pair, one metric produced by a script, its tests, and a "see it in 60 seconds" path on the live site (same pattern as README §4 today).

**If we may name them (recommended):**

| # | Improvement | Workstreams | Its metric (script-produced) | 60-second demo |
|---|---|---|---|---|
| **I1** | **Agreed scope and change requests** — the client's own "yes" closes the brief; later "small changes" are caught and answered politely | W5 (+ W9) | Agreement/change-request checks pass x/y (eval replies); property test "agreed scope never changes silently" | Brief → Ask to confirm → reply "haan theek hai" → Agreed → reply "also add a blog, same price na?" → Change request → copy reply |
| **I2** | **Bundled requests and money-trap questions** — "logo + posts + website" gets every deliverable's checklist; payment-gateway, store and hosting costs are asked about | W6 + W7 | Missing-recall and status accuracy on the new multi-deliverable cases; E1 question keep-rate | Paste a bundled request → three deliverables, per-deliverable sizes, "Who pays for the Play Store account?" |
| **I3** | **Works on real conversations, every time** — email threads, WhatsApp exports and Share from the phone; work saved on the device; stays up on the free tier with honest retry | W1–W4 + W8 | Load-test and uptime-probe numbers; blind-set accuracy (E3); email-thread cases | Share a WhatsApp export → analyse; reload → Resume; Simulate busy AI → Retry with AI |

---

## 5. Evidence program (Usability and real-world fit, Reliability) — starts on day 1, mostly non-code

Recruiting and labelling take calendar time, not build time. **Start these before or on the first day of the window.** None of them needs code, so they can start now.

### E1 — Real-freelancer study (target n ≥ 12; minimum 8) · Owner: Shakthi (+ Sharvesh runs sessions)

- **Who:** working freelancers, students doing paid gigs, small-agency staff. Start with the five freelancers in `USER_FEEDBACK.md` §1; ask each to bring one more. Mix: web, app, design, video, agency; ≥ half on their own phones.
- **Input:** a request *they* have really received, **retyped by them with names, numbers, companies and prices changed** (never paste a real client's message — the free tier may let Google use content; the paste screen already warns). Written consent (one paragraph: what is recorded, that nothing they paste is stored by us, that Gemini's free tier applies).
- **Task (same wording as §4 protocol today):** paste → check the marks → copy the questions you would send. Then, if they have a real follow-up, the Reply / Ask-to-confirm flow.
- **Record (team notes only, nothing from the app — it logs nothing):** time paste → copied questions; questions selected / edited / unticked; SUS questionnaire (10 items, standard scoring); "Would you send these unchanged?"; **"Would this have avoided a problem you actually had with a client? Which?"** (write their answer verbatim, anonymised); what confused them.
- **Report:** a table per session + medians; every confusion → an issue → fixed or logged; 2–3 short anonymised quotes (with permission). Label honestly what was invented vs real.

### E2 — Second labeller and agreement · Owner: Shakthi (finds the labeller) + Sharvesh

- Someone outside the build (a friend, a participant from E1) follows `eval/second-labels/README.md` (≈ 45 min) **without** opening `eval/held-out/`.
- Run `pnpm eval:agreement`; publish agreement (and Cohen's κ if the script reports it) in `EVALUATION.md` and on `/evidence`. Disagreements are listed, not hidden.

### E3 — A fresh blind test set (n = 20–30) · Owner: Shakthi

- Written by people who have **not** read the rules or lexicons (E1 participants, friends, Sherin if she hasn't): realistic messy requests — long WhatsApp exports, email threads, bundled deliverables, Hinglish typos, emoji, forwarded text. All invented or anonymised.
- **Labelled before any code runs on them, then committed (frozen) — R4.** Record the commit hash in `EVALUATION.md`.
- Run `pnpm eval` live (pace calls under the G3 limits; 30 cases ≈ 60 calls) and `pnpm eval:offline` after recording. Report with 95% intervals, n on every number. **No rule tuning on this set**; bugs found go into the dev set as new cases and are fixed there.

### E4 — Independent Hinglish review · Owner: Shakthi

Two bilingual reviewers who did not write the templates review every Hinglish question and the Hinglish lexicon. Record changes made; closes F9 in `USER_FEEDBACK.md`.

### E5 — Real devices · Owner: Sharvesh

Production site on: a real Android phone (Chrome), an iPhone (Safari), desktop Chrome/Firefox/Safari if available. Check copy, Share…, Share-target (Android), file import, Resume, dark mode. Record a table in `TESTING.md`.

### E6 — Final numbers · Owner: Shriram

After code freeze: `pnpm check`, `pnpm e2e`, `pnpm eval:offline`, `pnpm eval` (live), `pnpm eval:baseline`, load test, probe summary, Lighthouse, axe. Every number in README/report/slides is copied from these outputs — never typed from memory.

---

## 6. Submission package (Documentation and roadmap, 15 pts — and the frame for everything else)

| Required item | Deliverable | File | Owner |
|---|---|---|---|
| Final product + repository | Production deploy from `main`, CI green, README updated for Round 3 (new §: "For judges — Round 3 criteria map", like today's §3) | `README.md` | Shriram |
| Concise presentation or report: problem, users, solution, workflow, technology, impact | **W11:** a 2-page report + ≤ 12 slides with the same story; impact from E1 (time, keep-rate, SUS, "would have avoided" stories) and eval | `docs/ROUND3_REPORT.md`, `docs/slides/` (pptx/pdf) | Shakthi (+ Shriram numbers) |
| Evidence of testing, reliability improvements, changes during development | **W13a:** "Round 2 → Round 3: what changed and why", each change → evidence link; updated `TESTING.md` (load test, probe, devices, CI); `EVALUATION.md` (blind set, agreement) | `docs/CHANGES_ROUND3.md`, `docs/TESTING.md`, `docs/EVALUATION.md` | Shakthi + Shriram |
| Privacy, security, accessibility, responsible design | **W12:** one document: data flow (what leaves the device, masked, to whom); free-tier data terms; on-device saving; threat model table (prompt injection, quoted-history spoofing, false agreement, abuse/rate limits, service worker, supply chain); security reviews done; WCAG 2.2 AA evidence; responsible-AI principles (AI only points, code decides, human in control, nothing sent automatically, labelled user text, honest limits) | `docs/RESPONSIBLE_DESIGN.md` | Shriram (+ Shakthi prose) |
| Known limitations and realistic roadmap | **W13b:** limitations (updated README §14); roadmap now/next/later with effort, dependencies and *why*, and what we will **not** do | `docs/ROADMAP.md` | Shakthi |
| Participant and contribution details in the required format | **W13c:** exactly the organisers' format (G4); per-member Round 3 contributions with commit links | `docs/CONTRIBUTIONS.md` | Shakthi |
| Kept current throughout | `DECISIONS.md` (every deviation, dated), `AI_DISCLOSURE.md`, `SERVICES.md` (limits, fallback model), `DEMO_SCRIPT.md` (Round 3 path), `PRODUCT.md`/`DESIGN.md` consistent with the spec | — | everyone |

**Roadmap content (draft for `docs/ROADMAP.md`):**
- *Next (1–3 months):* voice-note and screenshot intake with a "transcript — check it" step before analysis; Tamil/Tanglish and other code-mixed languages with native-speaker review; per-agency custom checklists; proposal/quote export from the agreed scope.
- *Later (3–12 months):* optional encrypted sync across devices (opt-in, still no reading of content); a paid tier to fund AI capacity (paid Gemini removes the free-tier data terms); the `src/core` verification engine offered as a library/API to freelance platforms.
- *Will not do:* auto-sending messages to clients, accounts by default, storing client text on our servers, letting the AI write brief text.

---

## 7. Sequencing and cut lines

**Phase 0 — before the build window (no code; allowed now):** answer G1–G5; book E1 sessions; find the E2 labeller and E4 reviewers; E3 writers start writing; read the AI Studio limits (G3).

**Phase 1 — reliability foundation:** W1, W2, W3. *(Ends with: CI green, probe running, Resume works, real limits documented.)*
**Phase 2 — finish the product:** W4, W5, W6. *(Largest phase. W5 first: it is the headline.)*
**Phase 3 — real-world fit:** W7, W8. Run E1 sessions on the Phase 2 build as soon as W5 works on production. E3 frozen and run.
**Phase 4 — polish and proof:** W10, E4, E5, E6; fix everything E1 found.
**Phase 5 — documents and demo:** W11, W12, W13, README, DEMO_SCRIPT, slides. **Code freeze before this phase** except bug fixes.

**Dependency graph:**
```
G3 ──► W1 ──► (load test) ─────────────────────────────┐
W2 (CI) ── independent; probe needs G3 ─────────────────┤
W3 ──┐                                                  │
W5 ──┼──► one SESSION_VERSION bump + migration ─────────┤
W6 ──┘                                                  ├──► E6 final numbers ──► W11–W13
W4 ── before E3 is run (blind set contains email threads)│
W5 works on production ──► E1 sessions ──► fixes ───────┘
E3 written + frozen ──► run after W4/W6 land
```

**Cut lines (drop from the bottom when time runs out):**

| Keep at all costs | Keep if at all possible | Drop first (in this order) |
|---|---|---|
| W1 (at least 1–3 and 6), W2 CI, W3, W5, E1 (≥ 8), E6, W11, W12, W13 | W6, W4, W7 (1–2), E2, E3, E4, E5, W10, W2 probe | W9 timeline → W7.3 tight deadline → W8.2 share target (keep W8.1 file import) → W1.4 fallback model |

**Rough sizing (one person + Claude Code):** W1 M, W2 S, W3 M, W4 M, W5 L, W6 L, W7 S–M, W8 M, W9 M, W10 S–M, docs ≈ 2 days. With four people in parallel per §12.1 ownership, Phases 1–4 fit in roughly 6–8 working days; with fewer days, follow the cut lines.

---

## 8. Status tracker (update as work lands)

| ID | Workstream | Owner | Status | Detailed plan | Evidence |
|---|---|---|---|---|---|
| G1–G5 | Decision gates | Team | DONE: G1 (I1–I3), G2 (window 11–14 Dec), G3 (15 RPM / 250K TPM / 500 RPD) answered by the team; G4/G5 superseded by ROUND3_EXECUTION.md (PDF, no presentation) | — | §0, DECISIONS.md |
| W1 | Free-tier resilience | Shriram | IN PROGRESS: limits recorded; busy vs our limit; Retry with AI; client 35 s budget + cancel. Load test and fallback-model check still to do | [phase 1 plan](../docs/superpowers/plans/2026-12-12-r3-phase1-reliability.md) | `e2e/judge.spec.ts`, `tests/ai/ai.test.ts`, `tests/ui/run-analysis.test.ts` |
| W2 | CI + uptime probe | Shriram | CI DONE (`.github/workflows/ci.yml`); uptime probe CUT (nice-to-have per ROUND3_EXECUTION §1) | — | GitHub Actions |
| W3 | Save on device + resume | Sherin / Shriram | DONE (I3.d) | [phase 1 plan](../docs/superpowers/plans/2026-12-12-r3-phase1-reliability.md) | `tests/ui/autosave.test.ts`, `e2e/judge.spec.ts` |
| W4 | Email threads + quoted history | Shriram | DONE (I3.a): dev cases d19–d21; the 2 blind-set (E3) cases are BLOCKED (need writers who have not seen the rules) | — | `tests/core/email-thread.test.ts`, `e2e/email.spec.ts` |
| W5 | Agreed scope + change requests | Sharvesh / Shriram / Sherin | DONE (I1.a–e); I1.b detector kept at the H36 rule (0 false "agreed") | [I1 plan](../docs/superpowers/plans/2026-12-12-r3-i1-agreed-scope.md) | `tests/core/rules/agreement.test.ts`, `tests/core/scope*.test.ts`, `e2e/scope.spec.ts`, eval r06–r10 |
| W6 | Multi-deliverable requests | Sharvesh / Shriram | DONE (I2.a–b); H40 decided: per-unit size scoping kept (0 false conflicts); the open per-deliverable size is asked as a question, not a second Missing item | — | `tests/core/project-types.test.ts`, `e2e/bundled.spec.ts`, eval d16–d18 |
| W7 | Money-trap and reference questions | Sharvesh | W7.1 DONE (I2.c); W7.2 "like X" (I2.d) and W7.3 not started (optional, drop first) | — | `tests/core/rules/third-party.test.ts`, `e2e/bundled.spec.ts` |
| W8 | WhatsApp export + share target | Sherin | W8.1 DONE (I3.b WhatsApp .txt import); W8.2 share target BUILT on branch `r3/i3c-share` (`caefde7`; e2e 8/8, full suite green) — **BLOCKED: needs the real-Android check (E5) before merge**; H48 default if unchecked: declare not shipped | — | `tests/ui/chat-import.test.ts`, `e2e/chat-import.spec.ts` |
| W9 | Scope timeline | Sherin | CUT (ROUND3_EXECUTION §1: nothing new outside I1–I3) | | |
| W10 | Polish pass | Sherin / Shakthi | TODO | | |
| E1 | Freelancer study n ≥ 12 | Shakthi / Sharvesh | BLOCKED: needs real people (cold-user sessions, U.4); the team is asleep during the overnight build | | |
| E2 | Second labeller | Shakthi / Sharvesh | BLOCKED: needs a person outside the build | | |
| E3 | Blind set n = 20–30 | Shakthi | BLOCKED: must be written by people who have not seen the rules | | |
| E4 | Hinglish review | Shakthi | BLOCKED: needs a bilingual reviewer | | |
| E5 | Real devices | Sharvesh | BLOCKED: needs the team's Android phone and iPhone | | |
| E6 | Final numbers | Shriram | TODO | | |
| W11 | Report + slides | Shakthi | TODO | | |
| W12 | Responsible-design doc | Shriram / Shakthi | TODO | | |
| W13 | Changes, roadmap, limitations, contributions | Shakthi | TODO | | |
| J | Judge-proofing (ROUND3_EXECUTION §3) | Shriram | IN PROGRESS: bug list filed; J-1…J-4 fixed with e2e | — | `docs/TESTING.md` (Round 3), `e2e/judge.spec.ts` |

Statuses: TODO · IN PROGRESS · DONE (with evidence link) · CUT (with reason in DECISIONS.md) · BLOCKED (with what is needed).

---

## 9. Demo and presentation storyline (adapt to G5)

1. **The pain (15 s):** a real-style Hinglish WhatsApp chat: *"logo + insta posts + website chahiye, modern sa, jaldi, budget 20k approx"*. "Freelancers quote from this — and lose money."
2. **Share → BriefReady (10 s, Android):** from WhatsApp straight into the app.
3. **Marked in 2 seconds (20 s):** three deliverables, Confirmed / Unclear / Missing with the client's words; click a highlight. Trust panel: what the checks threw out.
4. **Questions (15 s):** 7 ranked, incl. "Who pays for the domain and hosting?"; copy as WhatsApp in Hinglish.
5. **Agreement (20 s):** reply → Ask to confirm → client: *"haan theek hai, go ahead"* → **Agreed with the client on 12 Dec (client: "haan theek hai")**.
6. **Three weeks later (20 s):** *"ek chhota sa blog bhi add kar do, same price na?"* → **Change request** with both quotes → polite change-order reply copied.
7. **Proof (20 s):** same model with a plain prompt vs BriefReady (vague-as-fact 1/24 vs 18–21/24); blind-set accuracy; n ≥ 12 freelancers: median time, questions kept, SUS, their own words; uptime on the free tier.
8. **Responsible by design (10 s):** masked in the browser, nothing stored on servers, AI only points, code decides, works with AI down.

---

## 10. Ideas considered and rejected (so nobody re-opens them mid-build)

| Idea | Why not |
|---|---|
| SHA-256 "tamper-evident / tamper-proof" sign-off receipt | A hash computed in the browser proves nothing: anyone can edit the file and recompute it, and there is no trusted timestamp. Claiming it is tamper-proof would be an overclaim (R3). The client's own "yes" in WhatsApp is the real evidence. A checksum that only detects file corruption is allowed if labelled exactly that. |
| Paid Gemini key / paid tier / Vercel Pro features (e.g. Custom Metrics) | Team decision: free tier only (R2). |
| Voice-note or screenshot transcription in Round 3 | Extra AI calls on the free tier (breaks R1), Hinglish transcription quality unproven, and transcribed text is not the client's typed words. Roadmap. |
| Model A/B and ₹ cost-per-brief benchmark | Not scored by this rubric; cost on the free tier is ₹0. One roadmap line on paid-tier cost is enough. |
| Business-model / B2B API section beyond a short roadmap entry | Not scored; long business sections read as filler next to "realistic roadmap". |
| Accounts, database, cloud sync, auto-sending to clients | Breaks the privacy and human-in-control promises that make the product trustworthy; adds reliability risk. |
| Multiple Google projects/keys to multiply free quota | Circumventing rate limits risks the provider's terms; not worth the risk. |
| Detecting generic "Regards, Name" signatures | Too likely to swallow real content; documented as a limit. |
| A second AI provider (Groq) as fallback | New data terms and structured-output reliability concerns (spec §2.3); the same-provider second model (W1.4) gives capacity without either. Revisit only if W1.4 is impossible. |

---

## 11. Risk register

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Free-tier quota exhausted during judging | Medium | High (quality drops to rules-only) | W1 (honest notice, Retry, fallback model, skip idle verifier), samples are replayed (cost nothing), load test tells us the limit in advance; probe frequency within RPD |
| False "agreed" from a "yes but…" | Medium | High (contradicts the core promise) | Conservative detector, zero-false-positive gate, manual labelled mark as fallback (W5 STOP) |
| W6 lowers eval accuracy (false size conflicts) | Medium | Medium | Per-unit size scoping; eval before/after; STOP rule |
| Service worker serves a stale or broken app | Low–Medium | High | Network-first, versioned, kill switch; W8.2 is cuttable |
| Not enough real participants | Medium | High (20-pt criterion) | Start recruiting in Phase 0; minimum 8; mix phone/laptop; honest n |
| Our own plan sprawls | Medium | High | Cut lines (§7); code freeze before Phase 5 |
| Eval numbers tuned on the blind set | Low | High (credibility) | R4 freeze; bugs go to the dev set |
| A new output leaks invented text | Low | High | Extend the no-invention property test to every new message and section |

---

## 12. Definition of done for Round 3

- [ ] Every "Keep at all costs" item in §7 is DONE with evidence, or CUT with a reason in DECISIONS.md.
- [ ] `pnpm check`, `pnpm e2e`, `pnpm eval:offline` green locally and in CI on the final commit; `eval/results.json` reproducible.
- [ ] No-invention property test covers brief, checklist, questions, sign-off message, change-request reply.
- [ ] Production deployed from the final commit; production smoke test of the full demo path on a real phone.
- [ ] Every number in README, report, slides and `/evidence` comes from a script output or the E1 session notes, with n.
- [ ] All six required submission items exist (§6), in the organisers' formats.
- [ ] `DECISIONS.md`, `AI_DISCLOSURE.md`, `SERVICES.md`, `TESTING.md`, `EVALUATION.md`, `USER_FEEDBACK.md`, `DEMO_SCRIPT.md`, `PRODUCT.md`, `DESIGN.md` all current.
- [ ] Demo rehearsed end to end on the production URL with AI live and with "Simulate AI down".
