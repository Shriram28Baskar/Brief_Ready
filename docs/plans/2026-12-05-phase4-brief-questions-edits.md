# Phase 4 — Brief, Checklist, Questions and Edits Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship MUST items M6 (brief + deliverables checklist), M7 (ranked questions with copy formats) and M8 (edit / dismiss / downgrade) in the "Marked Answer Sheet" design, and settle the two open DESIGN.md inconsistencies.

**Architecture:** Three pure core modules: `questions.ts` (templates, ranking, copy formats), `brief.ts` (brief sections, checklist, copy formats, no-invention invariant) and `ledger.ts` (user edits). The pipeline fills `questions`. The browser regenerates questions, brief and checklist from the *mapped-back* items on every user edit. Those items hold original text, so masked placeholders never reach output. The UI adds Brief and Questions tabs beside Review, plus edit actions on each margin note.

**Tech Stack:** TypeScript strict, Vitest 5, fast-check 4, React 19.3, Next 16.5, Tailwind 4.3, Playwright 1.65 + axe.

**Spec:** `docs/BUILD_SPEC.md` §3.1, §3.2 (M6–M8, S3), §4.1–4.3, §6.6, §6.7. Design: `DESIGN.md`, `PRODUCT.md`. Decisions: `docs/DECISIONS.md`.

## Global Constraints
- `src/core` is pure TypeScript: no React, Next or AI SDK imports (enforced by `tests/core/boundary.test.ts`).
- Status is assigned only in `src/core/rules/status.ts`. `ledger.ts` imports the downgrade decision from there.
- Brief/checklist lines contain only template text, Confirmed client `value`/`quote` (sliced by offsets), or `userText` labelled "Edited by you" / "Added by you". Unclear, Missing, dismissed and rejected values never appear as facts.
- Questions are template-generated in EN + Hinglish. No AI. Max 7 questions, P1 = top 3. Masked placeholders (`[EMAIL_n]`, `[LINK_n]`, `[PHONE_n]`) never appear in any copy output.
- Regexes over user text use the `u` flag; no `\b`.
- UI: status is always word + mark + colour. Touch targets ≥ 44 px. WCAG 2.2 AA in light and dark. Respect `prefers-reduced-motion`. Red (`--pen`) is reserved for the tally box, the margin rule and focus rings.
- UI work goes through the Impeccable skill (`/impeccable`), inside the existing direction (`DESIGN.md`). Run `npx impeccable detect src/` at the end and record the result in `docs/TESTING.md`.
- Before every commit: `pnpm check`. Commits carry no Claude attribution (user memory).

## Review Focus
1. **A Unclear value never leaks into the brief or the checklist,** whatever mix of edits, dismissals and downgrades the user makes. The property test in Task 2 generates user states too.
2. **A dismissed Missing item** removes that field's "To be confirmed" line and its question. A dismissed client item drops its highlight and question, and is never counted in the tally (Tasks 1–3 and 6).
3. **An edit to whitespace only** (or an empty edit) is refused, so it never makes an "Edited by you" line with no text (Task 3 test).
4. **A question whose value contains a mask placeholder** (server path before mapback, or an eval run) falls back to the field's generic question (Task 1 test).
5. **Question user edits and selection survive regeneration** after an item edit. They are keyed by question id `q:<field>` (Task 5 e2e).

---

### Task 1: Questions (`src/core/questions.ts`)

**Files:** Create `src/core/questions.ts`, `tests/core/questions.test.ts`. Modify `src/core/pipeline.ts` (call `attachQuestions` after the Missing items; update the `questions: []` test in `tests/core/pipeline.test.ts`).

**Interfaces (produces):**
```ts
export type Lang = 'en' | 'hinglish';
export type CopyFormat = 'whatsapp' | 'email' | 'plain';
export const MAX_QUESTIONS = 7; // re-export the one in schemas.ts; do not define twice
/** Questions for every open field; ignores dismissed items. Pure, deterministic. */
export function buildQuestions(items: readonly LedgerItem[], projectType: ProjectType): Question[];
/** Same, and returns items with questionIds filled (item.questionIds = ids of questions listing it). */
export function attachQuestions(items: readonly LedgerItem[], projectType: ProjectType): { items: LedgerItem[]; questions: Question[] };
/** Re-applies user selection/userText from `prev` (matched by id) onto freshly built questions. */
export function keepUserChoices(next: readonly Question[], prev: readonly Question[]): Question[];
export function formatQuestions(questions: readonly Question[], format: CopyFormat, lang: Lang): string; // selected only; userText wins
```

**Decisions the implementer cannot make alone:**
- Open field = has a non-dismissed item with status `unclear` or `missing`. One question per field, id `q:${field}`, `itemIds` = those items. A field that also has a Confirmed item still gets a question for its Unclear item (list fields like `features`).
- Score = `WEIGHT[field] × max(FACTOR[reason])`. FACTOR: `conflict` 1.1, missing 1.0, any other Unclear 0.8. WEIGHT: budget 10, deliverable 10, size 9, features 9, deadline 9, data_source 8, platform 7, content_provider 7, revisions 6, definition_of_done 6, design_style 5, references 5, technical_setup 5, audience 4, others 3. Ties break on `TIE_ORDER = ['deliverable','size','features','deadline','budget','content_provider','revisions','definition_of_done']`, then `FIELD_KEYS` order. Cap 7. P1 = first 3. `why`: budget→price, deadline→deadline, size/features/deliverable→scope, content_provider/responsibilities→responsibility, else scope.
- Text = `ASK[field]` for Missing. Unclear = `lead + ' — ' + ask`. `lead` en `You said "{v}"` / hinglish `Aapne "{v}" likha`. For conflict: `You mentioned "{a}" and "{b}"` / `Aapne "{a}" aur "{b}" dono likha`. `ask` is `ASK[field]` lower-cased at its first letter, except `unresolved_reference`, which uses `could you send it or describe it here?` / `kya aap woh bhej sakte hain ya yahan bata sakte hain?`. If any `{v}` contains `/\[(?:EMAIL|LINK|PHONE)_\d+\]/u`, use the Missing form (`ASK[field]` alone).
- `ASK` is one `{en, hinglish}` pair per FieldKey (16 entries). It is project-type aware for `size` (website "How many pages do you need?", mobile_app "How many screens…"). `design_style` en is `Could you share 2–3 websites whose look you like?`, hinglish `2–3 websites bhej sakte hain jinka look aapko pasand hai?` (spec §6.6). Write the remaining entries in the same short, friendly register. Log in DECISIONS.md that the Hinglish needs a native review (spec §6.4).
- Copy formats (exact copy). Lines are numbered `1.` … over *selected* questions in rank order.
  - WhatsApp: line 1 `Hi! A few quick questions before I quote:` (hinglish `Hi! Quote dene se pehle kuch quick sawaal:`), blank line, numbered lines, blank line, `Rough answers are fine 🙂`. No markdown characters.
  - Email: `Subject: A few questions before I quote`, blank, `Hi,`, blank, `Before I quote, could you help me with these?` (hinglish `Quote dene se pehle, kya aap in sawaalon mein help kar sakte hain?`), blank, numbered, blank, `Thanks,`, `[Your name]`.
  - Plain: numbered lines only.
  - Zero selected → `''`.

- [ ] **Step 1: Write failing tests** (`tests/core/questions.test.ts`), building items with `analyze()` from the pipeline so they're realistic:
  - `'Build a modern website quickly.'` (website): exactly 7 questions, fields in order `['budget','size','features','deadline','content_provider','revisions','definition_of_done']`. Scores: 10, 9, 9, 7.2, 7, 6, 6. `size` beats `features` on TIE_ORDER, and `revisions` beats `definition_of_done` on TIE_ORDER. `design_style` (5×0.8=4), `references` and `technical_setup` (5) are cut by the cap of 7. P1 = the first 3. The deadline question en equals `You said "quickly" — ` + the lower-cased deadline ASK.
  - The design_style template, on a hand-built ledger where it makes the cut: en equals `You said "modern" — could you share 2–3 websites whose look you like?`, hinglish `Aapne "modern" likha — 2–3 websites bhej sakte hain jinka look aapko pasand hai?`.
  - Dismissed items produce no question; all-dismissed → `[]`.
  - Conflict (`'Budget 20k. Actually no, budget ₹30,000 or ₹25,000.'`, or build two items by hand with `reasonCode: 'conflict'`): one question for the field, with both values in the text.
  - A placeholder value `'[PHONE_1]'` → text equals the field's ASK.
  - `attachQuestions` sets `questionIds` both ways consistently.
  - `keepUserChoices`: `selected:false` and `userText` carry over by id; dropped ids are not resurrected.
  - `formatQuestions` WhatsApp snapshot for 2 selected questions (exact string). Email starts with `Subject: A few questions before I quote` and ends with `[Your name]`. Plain has no greeting. Hinglish uses `text.hinglish`. `userText` replaces text. The output never contains `*`, `#` or `_` in WhatsApp format.
- [ ] **Step 2:** `pnpm vitest run tests/core/questions.test.ts` → FAIL (module missing).
- [ ] **Step 3:** Implement `src/core/questions.ts`. Then in `pipeline.ts`, replace `items`/`questions: []` with `attachQuestions(items, projectType)`. Update the pipeline test, `questions are empty until Phase 4`, to assert `r.questions.length > 0 && r.questions.length <= 7`.
- [ ] **Step 4:** `pnpm check` → green.
- [ ] **Step 5:** Commit `feat(core): rank template questions and format them for WhatsApp, email and plain text`.

### Task 2: Brief and checklist (`src/core/brief.ts`)

**Files:** Create `src/core/brief.ts`, `tests/core/brief.test.ts`, `tests/core/brief.property.test.ts`.

**Interfaces:**
- Consumes: `FIELD_LABELS`, `TO_BE_CONFIRMED`, `missingDisplay` (`display.ts`), `CHECKLISTS` (`checklists`), `Question`.
- Produces:
```ts
export type BriefLineKind = 'client' | 'edited' | 'added' | 'tbc';
export interface BriefLine { kind: BriefLineKind; text: string; quote: string | null; itemIds: string[]; questionNumber: number | null }
export interface BriefSection { title: string; lines: BriefLine[] }
export interface Brief { banner: string; sections: BriefSection[] }
export const DRAFT_BANNER = 'Draft — not agreed scope';
export function buildBrief(items: readonly LedgerItem[], projectType: ProjectType, questions: readonly Question[]): Brief;
export type BriefFormat = 'markdown' | 'plain' | 'whatsapp';
export function formatBrief(brief: Brief, format: BriefFormat, notes: string): string;
export interface ChecklistLine { text: string; open: boolean; userLabel: 'Edited by you' | 'Added by you' | null }
export function buildChecklist(items: readonly LedgerItem[], projectType: ProjectType): ChecklistLine[];
export function formatChecklist(lines: readonly ChecklistLine[]): string; // "[ ] text" per line
```

**Decisions:**
- Section → fields: Project ← [platform, audience, data_source] plus a first template line `Type: {TYPE label}`. Deliverables ← deliverable; Size ← size; Features ← features; Content ← content_provider; Style & references ← design_style, references; Timeline ← deadline; Budget ← budget; Revisions ← revisions; Definition of done ← definition_of_done; Technical setup ← technical_setup; Responsibilities ← responsibilities; Constraints ← constraints, plus every Confirmed item with `polarity: 'excluded'` from any field (its display is already `Not wanted: …`). Omit a section with no lines. The type labels live in core (`PROJECT_TYPE_LABELS` in `display.ts`). `src/ui/labels.ts` `TYPE_LABEL` re-exports it, so there is one source.
- Per field, ignoring dismissed items:
  - Confirmed `required` item without userText → `client` line, text `item.display`, `quote` = `item.quote`.
  - Item with `userState 'edited'` → `edited` line, text `${FIELD_LABELS[field]}: ${userText}`.
  - Missing item with `userState 'added'` → `added` line, same text shape.
  - A field that is applicable (in `CHECKLISTS[type]` or has any item) and has no line → `tbc` line, text `missingDisplay(field, type)`, `questionNumber` = 1-based index of `q:${field}` in `questions`, else null.
  - Fields whose only non-dismissed items are Missing-dismissed get no line.
- `formatBrief`. Markdown: `# Project brief`, `> **Draft — not agreed scope**`, `## Title`, `- text (client: "quote")`; `- text _(Edited by you)_`; `- To be confirmed … (see question 2)`; then `## Your notes`, `- note line _(Added by you)_` per non-empty notes line. Plain: same without markup, `Title:` headings, `- ` bullets. WhatsApp: `*Project brief*`, `_Draft — not agreed scope_`, `*Title*`, `• ` bullets. Notes are omitted when blank.
- Checklist: one open=false line per Confirmed `required` deliverable and feature (text = display; edited → `${label}: ${userText}` with userLabel). One open=true line `${FIELD_LABELS[field]}: To be confirmed` per open checklist field. Order: deliverables, features, then open fields in `CHECKLISTS[type]` order.

- [ ] **Step 1: Example tests** (`brief.test.ts`):
  - Sample A → Deliverables has `Deliverable: Website (client: "Build a modern website quickly.")` in markdown. Timeline is `Deadline: To be confirmed (see question 4)` (deadline is Unclear "quickly"). Style is `Style: To be confirmed` with `questionNumber: null`, because its question is cut by the cap. The string `quickly` never appears in `formatBrief(…,'markdown','')`, and neither does `modern`.
  - Edited budget → line `Budget: ₹30k` kind `edited`, markdown has `_(Edited by you)_`.
  - Dismissed Missing `revisions` → no Revisions section.
  - `Not wanted: login` lands under Constraints.
  - Notes `"Call on Friday\n\n"` → one `Added by you` line. Blank notes → no notes section.
  - Checklist for sample A: `[ ] Deliverable: Website`, then open lines in checklist order.
- [ ] **Step 2: Property test** (`brief.property.test.ts`, fast-check, 300 runs). Generate ledgers of 0–12 items: random field, status, polarity and `userState` ∈ {none, edited, added (Missing only), dismissed, downgraded (Unclear only)}. Each item gets a unique sentinel value/quote such as `zq{n}x` (letters only, so no template can contain it). Each edited/added item gets a sentinel userText `ut{n}y`. Assert, for all three formats and the checklist text:
  - (a) every sentinel of an item that is not (Confirmed ∧ not dismissed ∧ no userText) is absent;
  - (b) every userText sentinel appears only on a line ending with its user label;
  - (c) after removing all allowed sentinels, every remaining line matches the template grammar. The simplest robust form: after deleting allowed sentinels and the quoted `(client: "…")` parts, the line contains no `zq`/`ut` substrings.
- [ ] **Step 3:** Run both → FAIL. Implement `brief.ts`. Run → PASS.
- [ ] **Step 4:** `pnpm check`. Commit `feat(core): build the brief and checklist from Confirmed items with a no-invention property test`.

### Task 3: User edits (`src/core/ledger.ts`, `src/core/rules/status.ts`)

**Files:** Create `src/core/ledger.ts`, `tests/core/ledger.test.ts`. Modify `src/core/rules/status.ts` (add the downgrade decision).

**Interfaces:**
```ts
// status.ts
export const DOWNGRADED = { status: 'unclear', reasonCode: 'user_edited' } as const satisfies { status: Status; reasonCode: ReasonCode };
export const DOWNGRADE_REASON = 'Marked Unclear by you.';
// ledger.ts
export type EditResult = { ok: true; item: LedgerItem } | { ok: false; error: 'empty' | 'not_allowed' };
export function editItem(item: LedgerItem, text: string, at: string): EditResult;   // trims; missing → 'added', else 'edited'; status unchanged
export function dismissItem(item: LedgerItem, at: string): EditResult;              // any status
export function downgradeItem(item: LedgerItem, at: string): EditResult;            // confirmed only, else not_allowed
export function revertItem(current: LedgerItem, original: LedgerItem): LedgerItem;  // original + history event 'undone'
export const isActive = (i: LedgerItem) => i.userState !== 'dismissed';
```
Each change appends a `HistoryEvent` (`edited` / `dismissed` / `status_changed` with from/to). `editItem` rejects text whose trim is empty, and caps it at 300 chars (`not_allowed` beyond that). `downgradeItem` sets `status`/`reasonCode` from `DOWNGRADED` and `reason` to `DOWNGRADE_REASON`. It is never called with `missing`.

- [ ] **Step 1:** Tests: edit Confirmed keeps status `confirmed` and sets `userState 'edited'`; edit Missing → `'added'`, status stays `missing`; whitespace-only → `{ok:false,error:'empty'}`; downgrade Unclear → `not_allowed`; downgrade Confirmed → unclear + reason; `revertItem` returns the original fields plus history; inputs are never mutated (`Object.freeze` the input).
- [ ] **Step 2:** FAIL → implement → PASS. `pnpm check`.
- [ ] **Step 3:** Commit `feat(core): add edit, dismiss, downgrade and revert for ledger items`.

### Task 4: Review screen — edit actions and design fixes

**Files:** Modify `src/ui/ItemCard.tsx`, `src/ui/ReviewScreen.tsx`, `src/ui/BriefReadyApp.tsx`, `src/ui/PasteScreen.tsx`, `src/app/globals.css`, `e2e/review.spec.ts`. Create `src/ui/use-ledger.ts`.

**Interfaces:**
```ts
// use-ledger.ts — client state for one analysis
export function useLedger(result: AnalysisResult): {
  items: LedgerItem[];                 // current, all user states
  active: LedgerItem[];                // not dismissed
  questions: Question[];               // keepUserChoices(attachQuestions(active…))
  setQuestion(id: string, patch: Partial<Pick<Question, 'selected' | 'userText'>>): void;
  edit(id: string, text: string): EditResult; dismiss(id: string): void; downgrade(id: string): void; revert(id: string): void;
};
```
Run every Impeccable step through `/impeccable` (the same Operate flow as the redesign) and keep the answer-sheet direction.
- ItemCard actions row under the reason, as small ink text buttons ≥44 px: **Edit**, **Dismiss**, and **Downgrade to Unclear** on Confirmed only. Missing → **Add answer** (same edit flow, label "What did the client say?"). Edit opens an inline labelled textarea with Save / Cancel. Errors show inline in `text-ink`, with an ink icon, not red.
- User text shows as a "pencil" annotation: a graphite (`--ink-muted`) dotted-underline line `Edited by you: …` / `Added by you: …`, with an **Undo** button.
- Dismissed items leave the groups and the tally. They go into a collapsed `<details>` "Dismissed (n)" at the end of the notes, each with **Restore**. SourceText receives only active items.
- Announce changes in the existing live region ("Dismissed Budget." / "Restored Budget." / "Saved your edit.").
- **Design fix 1:** the paste error and the over-limit counter use ink + an ink warning icon on `--quote-bg`, not `--pen`.
- **Design fix 2:** remove the `.flash` animation (CSS and the classList code in `ReviewScreen`). The jump target is shown by the existing static focused state, plus `mark.hl-focused` and the browser focus ring. The pen-draw stays the only animation.
- [ ] **Step 1: e2e first** (`e2e/review.spec.ts`, new describe "flow — edits"):
  - Sample A: Dismiss "Style: modern" → the counts become `1 Confirmed · 1 Unclear · 8 Missing` and the `modern` highlight is gone. Restore brings it back.
  - Downgrade "Deliverable: Website" → `0 Confirmed · 3 Unclear · 8 Missing`, and the card shows `Marked Unclear by you.`
  - Edit the Budget missing item: "Add answer", type `₹30k`, Save → the card shows `Added by you: ₹30k`; Undo removes it.
  - Saving an empty edit shows an error and keeps the editor open.
  - The axe scan of Review with an editor open passes.
- [ ] **Step 2:** `pnpm e2e` → the new tests FAIL.
- [ ] **Step 3:** Implement `use-ledger.ts` and the UI above through Impeccable. The tally and `numbers` use `active`.
- [ ] **Step 4:** `pnpm check && pnpm e2e` → green (desktop + mobile projects).
- [ ] **Step 5:** Commit `feat(ui): edit, dismiss and downgrade margin notes; keep red for the pen`.

### Task 5: Brief and Questions tabs

**Files:** Create `src/ui/BriefPanel.tsx`, `src/ui/QuestionsPanel.tsx`, `src/ui/copy.ts` (clipboard helper with a fallback and result), `e2e/outputs.spec.ts`. Modify `src/ui/ReviewScreen.tsx` (tabs), `src/ui/BriefReadyApp.tsx` (notes state if lifted).

Tabs: on desktop the right column has a tablist **Review | Brief | Questions**, and the sheet stays on the left. On mobile: **Original | Review | Brief | Questions**. Keep the existing roving-tabindex tablist code; the panel ids are `panel-brief` and `panel-questions`. Click-to-source from the Brief (a client line's quote) calls `goTo(itemId,'mark')`.

Design (through `/impeccable`, inside DESIGN.md):
- **Brief = the fair copy.** One sheet, unruled, typed in the UI sans, with serif section heads. The `Draft — not agreed scope` banner is a rotated rubber stamp in **shell navy** (not pen red). Client lines: ✓ mark + display + mono `(client: "…")`. `tbc` lines: ○ BlankMark + a dashed fill-in blank + "see question N" linking to the Questions tab. Edited/added lines: the graphite pencil style from Task 4, with the label text. Below: a "Your notes" textarea (label "Your notes — added by you"). Then a "Deliverables checklist" block of `[ ]` lines with open lines in the Missing style. Copy controls: a segmented **Markdown · Plain · WhatsApp** for the brief, and **Copy checklist**.
- **Questions = the question paper.** Two groups: "P1 — answer before I quote" and "P2 — helpful". Each row has a checkbox (include/exclude), the question number, the text, a `why` tag (price/deadline/scope/responsibility as a word), and **Edit** (inline textarea, "Edited by you" label once changed). A side/below **preview** shows the exact `formatQuestions` output in mono, in a message-like sheet. Controls: **WhatsApp · Email · Plain**, **EN · Hinglish** (S3), and **Copy message**.
- Copy success/failure is announced via the live region ("Copied WhatsApp message.") and the button label changes to "Copied" for 2 s (no animation). If `navigator.clipboard` is missing or rejects, select the preview text and say "Press Ctrl+C to copy."
- [ ] **Step 1: e2e first** (`e2e/outputs.spec.ts`; grant `clipboard-read`/`clipboard-write` on chromium):
  - Sample A → Brief tab: the stamp text `Draft — not agreed scope` is visible; `Deliverable: Website` is present; `Deadline: To be confirmed` is present; no text `quickly` inside `#panel-brief`.
  - Edit Budget (Task 4 flow) → the Brief shows `Budget: ₹30k` with `Added by you`.
  - Questions tab: ≤7 rows; the first 3 are under P1. Uncheck question 1 → the preview no longer contains its text. Edit question 2 → the preview contains the new text. Toggle Hinglish → the preview contains `Aapne "quickly" likha`. Copy WhatsApp → the clipboard text ends with `Rough answers are fine 🙂`.
  - Question edits survive a Dismiss in the Review tab (Review Focus 5).
  - axe passes on the Brief and Questions panels, in light and dark (`page.emulateMedia({ colorScheme: 'dark' })`).
- [ ] **Step 2:** `pnpm e2e` → FAIL.
- [ ] **Step 3:** Implement through Impeccable; run `/impeccable` critique on both panels and fix its material items.
- [ ] **Step 4:** `pnpm check && pnpm e2e` → green. Check manually at 390 px and 1440 px: no sideways scroll.
- [ ] **Step 5:** Commit `feat(ui): add Brief, checklist and Questions tabs with copy formats`.

### Task 6: Review pass and docs

**Files:** `DESIGN.md`, `docs/DECISIONS.md`, `docs/TESTING.md`, `PRODUCT.md` if needed.
- [ ] Run the `impeccable-finish-reviewer` agent on the Brief, Questions and edit states. Fix the material items; record any rejected suggestion with its reason.
- [ ] `npx impeccable detect src/` → record the result in `docs/TESTING.md` along with the test counts.
- [ ] DESIGN.md: remove the two resolved inconsistencies, and add the components (stamp, pencil annotation, question paper, preview sheet). Use the `impeccable-documenter` agent so the file stays derived from the shipped code.
- [ ] DECISIONS.md rows: questions regenerated in the browser from mapped-back items; the edited-items-still-get-questions rule; dismissed-excluded-from-tally; the stamp in navy (red reserved); the flash removed; Hinglish pending native review; Checklist inside the Brief tab (spec mobile tab list has no Checklist tab).
- [ ] `pnpm check && pnpm e2e` → green. Commit `docs: record phase 4 decisions, design system and test results`.
