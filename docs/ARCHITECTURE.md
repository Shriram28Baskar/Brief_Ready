# Architecture

BriefReady turns one pasted client request into a ledger of **Confirmed / Unclear / Missing** points, a brief built from Confirmed points only, and ranked questions. The design goal is one guarantee: **every line in the brief is the client's own words, fixed template text, or text the user typed and that is labelled as theirs.** The AI can point at words; code decides everything else.

Round 2 spec: [`docs/BUILD_SPEC.md`](https://github.com/Shriram28Baskar/Brief_Ready/blob/round3-working-docs/docs/BUILD_SPEC.md) (§6 domain rules, §7 server and reply flow; kept at the tag `round3-working-docs`; the § numbers on this page refer to it). Every decision with its alternatives: [DECISIONS.md](DECISIONS.md).

## In one minute

1. **The browser masks** phone numbers, emails and links before anything leaves the device. The server only ever sees masked text.
2. **The server splits the text into numbered segments** and works out who said each one (client or freelancer, in a chat).
3. **Rules and the AI both propose candidates.** The AI may only return `{field, segmentId, quote, value}`: it points at words; it cannot write them.
4. **Four layers check every candidate.** (1) The quote and value must exist in that segment and the client must have said them. (2) The value must parse, and a batched AI verifier must agree that the quote supports it. (3) Vague words, hedges, relative dates, negations and conflicts are flagged. (4) Code assigns the status from a fixed table.
5. **Anything that fails is rejected** and listed in the trust panel, with the layer that rejected it.
6. **The browser maps offsets back** to the original text and builds the brief, checklist and questions from Confirmed client words, fixed templates and labelled user text only.

If the AI is slow, down or returns bad JSON, the same pipeline runs with rules only, in the browser if needed, and the user sees a notice.

## Pipeline

```mermaid
flowchart TD
  subgraph BROWSER["Browser"]
    P["Paste request"]
    M["Mask phones, emails, links<br/>(money and dates protected)<br/>core/text/masking.ts"]
    MB["Map masked offsets back to the original<br/>core/mapback.ts"]
    R["Review: ledger, highlights, brief,<br/>questions, reply, trust panel"]
    RO["Rules-only fallback<br/>same core/pipeline.ts, no AI"]
    P --> M
    MB --> R
    RO --> MB
  end

  subgraph SERVER["POST /api/analyze (masked text only, never logged)"]
    API["Zod input guard, length cap, rate limit"]
    SEG["Segment S1, S2, ... with speaker<br/>core/text/segment.ts"]
    Q{"Instruction-like segment?<br/>core/text/injection.ts"}
    RULES["Rule extractors (always run)<br/>core/rules/extractors.ts"]
    AI["Gemini proposer<br/>returns field, segmentId, quote, value only"]
    L1["Layer 1: find quote and value in the source,<br/>client speaker only, slice by offsets"]
    REJ[("Rejections, shown in the trust panel")]
    MERGE["Merge rule + AI candidates"]
    L2A["Layer 2a: parse value as count, date, money or text"]
    L2B["Layer 2b: one batched Gemini verifier call<br/>supported, partial or unsupported"]
    L3["Layer 3: vague terms, hedges, relative dates,<br/>negation, references, conflicts"]
    L4["Layer 4: status assigned in code only<br/>core/rules/status.ts"]
    CL["Checklist Missing items per project type<br/>core/checklists/"]
    QS["Questions: templates, ranked, max 7<br/>core/questions.ts"]
    API --> SEG
    SEG --> Q
    SEG --> RULES
    SEG --> AI
    RULES --> L1
    AI --> L1
    Q -->|"quarantine"| REJ
    L1 -->|"not found or wrong speaker"| REJ
    L1 --> MERGE
    MERGE --> L2A
    L2A --> L2B
    L2B -->|"unsupported"| REJ
    L2B --> L3
    L3 --> L4
    L4 --> CL
    CL --> QS
  end

  M -->|"masked text only"| API
  QS --> MB
  API -.->|"error, 429, bad response, Simulate AI down"| RO
  AI -.->|"timeout or bad JSON"| RULES
```

The browser keeps the original text and its index map. The server receives masked text and returns masked offsets; `core/mapback.ts` re-slices every quote and value from the original text, which a property test checks over 200 random runs.

**Brief, checklist and questions** (`core/brief.ts`, `core/questions.ts`) are built in the browser from the mapped-back ledger. They hold template text, Confirmed client words (sliced by offset) and user text labelled "Edited by you" / "Added by you". A fast-check property test asserts that no Unclear, Missing or rejected value ever appears as a fact.

**Client reply** (`core/ledger.ts mergeReply`): the reply is masked and analysed like a request (doc `reply-n`), then merged into the existing ledger in the browser with the §7.5 transition table, a "What changed" diff and undo.

## Round 3 additions

Round 3 extends the same pipeline at both ends; the AI contract and the four layers did not change.

- **Before the pipeline: more ways in, all on the device.** Screenshots (tesseract.js) and voice notes (Whisper base via transformers.js) are read in web workers in the browser; nothing is uploaded. Their text joins the request only after "I checked the wording", between visible marker lines (`core/transcripts.ts`); points quoted from inside the markers carry a "Transcribed — verify wording" tag into the brief and the Sign-Off. WhatsApp `.txt` exports are read in the browser (`ui/chat-import.ts`). Pages are cross-origin isolated (COOP `same-origin`, COEP `credentialless`) so Whisper can use threads.
- **Inside segmentation: who really said it.** Email quoted history (`>` lines, "On … wrote:", forwards, Outlook headers) and our own client-link question lines are given a non-client speaker in `core/text/segment.ts`, so Layer 1 rejects them like a freelancer's line. Bundled requests get one checklist per deliverable type, de-duplicated (`core/checklists/`).
- **After the pipeline: the rest of the conversation, in the browser.** A reply that is a plain "yes" is read by rules only (`core/rules/agreement.ts`) and locks the agreed scope; later new or changed values become change requests the user accepts or not (`core/scope.ts`). Each reply is a step in the timeline (`core/timeline.ts`), and a property test checks that replaying and undoing steps always agree. The Sign-Off (`core/signoff.ts`) is built only from the agreed scope, with a SHA-256 lock code. The client link (`core/fill.ts`, `ui/fill-link.ts`) carries its questions after the `#`, so `/fill` is a static page with no server code.
- **Around the AI call: a zero-retention option.** `src/ai/gateway.ts` sends the same prompt and schema through Vercel AI Gateway with `zeroDataRetention: true`, falling back to a Claude model under the same Zod schema and then to rules. It is built and unit-tested with mock models, and switched off until Gateway credits are bought.
- **Saved work.** The session (text, result, ledger, replies, agreement) is saved in this browser's `localStorage` (`ui/autosave.ts`; on/off switch, 7-day expiry) and can still be saved as a file (`ui/session.ts`); both are checked on load, and quotes must still match the saved text at their offsets.

## Why the AI cannot invent a fact

| Guarantee | Where it is enforced |
|---|---|
| The model's schema has no `status`, `claim`, `speaker` or prose field | `core/schemas.ts` (flat proposer schema), `src/ai/gemini.ts` |
| Quote and value must exist in the cited text; what is stored is sliced by offset, never the model's string | `core/rules/layer1.ts`, `core/text/match.ts` |
| Only the client speaker can confirm; the speaker comes from segmentation, not the model | `core/text/segment.ts`, Layer 1 |
| Text that addresses the tool ("SYSTEM: …", "ignore previous instructions") never becomes a fact | `core/text/injection.ts`, quarantined before Layer 1 |
| Status is assigned by a fixed precedence table | `core/rules/status.ts` |
| Display text is a template over `field` + verbatim `value` | `core/display.ts` |
| Brief contains no Unclear/Missing/rejected value | property test `tests/core/brief.property.test.ts` |
| Accepted quotes are verbatim at their offsets | eval hard assertion (100% on every run) |

## Key decisions

| Decision | Rejected alternative | Why |
|---|---|---|
| Text is split into numbered segments; the AI cites a `segmentId` | AI copies a free quote from the whole text | Fewer quote mismatches; the AI cannot attribute a freelancer line to the client (spec §0.1 #1) |
| AI returns `field` + `quote` + `value`; display text comes from templates | AI writes a `claim` sentence | Makes "no invention" true by construction, not only by testing (§0.1 #2) |
| Rules always run; AI items are merged in with `foundBy` | Rules only when AI fails | Rules-only mode is a subset of the normal path, so it is exercised on every run (§0.1 #13) |
| Vague terms affect only the fields their lexicon entry lists | Any vague word near a value makes it Unclear | "Build a modern website" must keep "website" Confirmed (§0.1 #3) |
| Server sees masked text only; the browser maps offsets back | Server maps back | The server never receives the original (§0.1 #6) |
| Gemini → rules-only fallback chain; "Simulate AI down" toggle | Groq as a required backup | Rules-only is always available and honest; Groq structured output was unreliable in public reports (§0.1 #10) |
| Instruction-like segments quarantined before Layer 1 | Treat injected text as client words | Spec §9: no Confirmed items from injected instructions |
| Samples run the real pipeline on recorded AI responses (replay) | Precomputed results | Honest, instant, and the samples test the real code (§0.1 #14) |
| No database. Work is saved in the user's own browser (`localStorage`, on/off switch, 7-day expiry) and can be exported as a file (Round 3; supersedes the Round 2 file-only decision) | File export only; a server-side store | A reload or a reply days later must not lose work, and nothing may be stored on a server (DECISIONS.md, 2026-12-12) |
| Thinking level `minimal`, temperature left at default, flat schema, limits enforced in code | Low temperature, constrained schema | Google's Gemini 3 guidance; schema complexity limits |

## Module map

| Path | Role |
|---|---|
| `src/core/` | Pure TypeScript domain logic. No React, Next or AI SDK imports, enforced by `tests/core/boundary.test.ts`. AI is injected through the `Proposer` / `Verifier` ports (`core/ports.ts`). |
| `src/core/types.ts`, `schemas.ts` | The contract (spec §6.1) and its Zod schemas, used on both ends. |
| `src/core/text/` | Normalise, mask, segment (incl. chat speakers and email quoted history), match, injection quarantine. |
| `src/core/rules/` | Extractors, parsers (count/date/money, incl. Devanagari), Layers 1, 2a, 3, 4; Round 3: `agreement.ts` (the client's "yes"), `third-party.ts` (paid-service questions), `deliverables.ts`. |
| `src/core/lexicon/` | Vague terms (315: 142 English, 87 Hinglish, 86 Devanagari), hedges, negations, supersede markers. |
| `src/core/checklists/`, `questions.ts`, `brief.ts`, `ledger.ts`, `trace.ts`, `risk.ts` | Missing items per project type, questions, brief, reply merge and user edits, per-note "How checked" trace, "Before you quote" risks. |
| `src/ai/` | Gemini proposer/verifier (`ai` 7 + `@ai-sdk/google`), versioned prompts, replay/record store keyed by sha256(prompt version + model + prompt). |
| `src/app/api/analyze/` | The one server route: input guard, rate limit, pipeline, Zod-validated response. |
| `src/core/scope.ts`, `rules/agreement.ts`, `timeline.ts`, `signoff.ts` | Round 3: the client's "yes" (rules only), agreed scope and change requests, Request → Reply timeline, Sign-Off with a SHA-256 lock code. |
| `src/core/fill.ts`, `transcripts.ts` | Round 3: the client link's payload and reply matching; transcribed-text markers and their "verify wording" tag. |
| `src/ai/gateway.ts` | Round 3: zero-retention Vercel AI Gateway route with a schema-checked backup model (built, not switched on). |
| `src/app/page.tsx`, `src/ui/` | Paste, Review (Brief, Questions, Reply tabs) and Sign-Off screens; `src/ui/autosave.ts` saves work on the device; `src/ui/fill-link.ts` builds and reads client links. |
| `src/ui/transcribe/` | Round 3: on-device screenshot OCR (tesseract.js) and voice transcription (Whisper in a worker). |
| `src/app/fill/` | Round 3: the static client-link page (`/fill#…`); no server code. |
| `src/app/evidence/` | Renders `eval/results.json` and the plain-AI comparison. |
| `eval/` | Labelled dev/held-out/reply sets and the scorer; writes `eval/results.json` and `docs/EVALUATION.md`. |
