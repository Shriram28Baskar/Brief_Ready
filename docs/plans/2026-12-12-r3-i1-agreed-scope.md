# I1 — Agreed scope and change requests

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** "the client's own 'yes' closes the brief; later 'small changes' are caught and answered politely" (ROUND3_EXECUTION.md §2, I1.a–e).

**Architecture:** Three pure modules in `src/core` (TDD): `rules/agreement.ts` (affirmation detector), `scope.ts` (sign-off message, change-request reply, accept/undo), and a `baseline` option on `mergeReply` in `ledger.ts`. The UI keeps `ScopeAgreement` in `ReviewScreen` state (saved in session v2, already in the contract) and adds the Brief-tab flow and the Reply-tab change-request section. Zero AI calls added: an agreement reply is analysed like any reply.

**Spec:** `docs/plans/ROUND3_EXECUTION.md` §2 I1; `docs/plans/ROUND3_PLAN.md` W5.

## Global Constraints
- Agreement is decided by code (rules) or by the user — never by the AI. Agreement only from a **client** segment of a reply, only when state is `sent`.
- Conservative: a "yes" is recorded only if no client segment of the reply has a question mark, negation, hedge, condition, "but", or an add/change word, the client text is ≤ 20 words, and merging the reply changes nothing. Otherwise: "Couldn't tell if the client agreed — mark it yourself?".
- Manual mark is always available and always reads "Marked agreed by you on {date}" — never as client-confirmed.
- After agreement, any reply value for a field that has a baseline item, and any new "Not wanted" item, is a `change_request`: not merged. Only "Accept into scope" (labelled, undoable) changes the agreed scope.
- Messages = template text + Confirmed client words (display/quote) + user text labelled "(added by me)". Dates are passed in as display strings (core stays timezone-free).
- Copy (EN): sign-off opener `Hi! Before I start, here is what I have from your messages:`; sections `Not included:` and `Still to agree:`; closer `Please reply YES if this is right, or tell me what to change.`; change-request reply `Happy to help with {client words}. It wasn't in the scope we agreed on {date}, so it's extra work. Shall I send a price and time for it, or swap it for something already planned?` Hinglish equivalents in `scope.ts`.

## Review Focus
1. A freelancer's "ok" in a chat reply → never agreement (speaker check). Test in agreement tests.
2. "yes but add a blog" / "haan lekin…" / "ok?" / "yes, will confirm tomorrow" → not agreed. Tests.
3. A reply after agreement restating an agreed value ("5 pages is fine") → in scope, no change request. Test in ledger tests.
4. Accept into scope then Undo → ledger and baseline back exactly. Test in scope tests.
5. Sign-off with no Confirmed items → still a valid message whose "Still to agree" lists every open field. Test.

### Task 1: `rules/agreement.ts` — `detectAgreement(segments, clientSpeaker): AgreementCheck`
`AgreementCheck = { kind: 'agreed'; segment: Segment } | { kind: 'unsure' } | { kind: 'none' }`. Lexicon of affirmations and blockers with `u` flag and Unicode boundaries. Tests: positives (`yes`, `Yes, go ahead`, `ok`, `okay done`, `haan theek hai`, `thik hai`, `sounds good`, `confirmed`, `👍`, `✅ go ahead`), unsure (`yes but add a blog`, `ok but`, `haan lekin`, `maybe`, `ok?`, `yes, will confirm tomorrow`, `yes also add Hindi version same price na?`, a 30-word yes), none (`what about hosting`, freelancer-only `ok`).

### Task 2: `mergeReply(..., { baseline })` — change requests
Tests: baseline Website + reply "also need a logo" → `change_request`, items unchanged; baseline budget ₹25,000 + reply "₹30,000" → `change_request`; same value restated → no change; open field (Missing at agreement) answered → normal `confirmed_by_reply` with note `Added after agreement`; new "Not wanted" → `change_request`; property: for random replies, every baseline item is still in `items` unchanged.

### Task 3: `scope.ts`
`buildSignOff(items, projectType, format: CopyFormat, lang: Lang): string`; `buildChangeReply(changes: ReplyChange[], agreedOn: string, lang: Lang): string`; `acceptChange(items, baseline, change, at): { items; baseline; applied: ReplyChange[] }`; `undoAccept(items, baseline, applied, change): { items; baseline }`; `agreementBanner(a: ScopeAgreement, dateLabel): string`. Property test: every line of the sign-off and change reply is template text, a Confirmed item's display/quote/value, or user text with "(added by me)".

### Task 4: UI
Brief tab: banner; primary action by state (Draft → **Ask the client to confirm** (format + language, copy → state `sent`); Sent → "Paste their reply" → Reply tab; Agreed → banner with the client's yes); "Mark as agreed" link always; Undo agreement. Reply tab: after a reply, the agreement outcome line; "Change requests since agreement" with Accept into scope / Undo and the copyable polite reply. e2e: the whole I1 path in replay mode.
