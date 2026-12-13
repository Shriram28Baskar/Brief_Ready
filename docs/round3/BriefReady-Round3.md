<div class="cover">

<p class="kicker">CodeAstra India 2026 · Round 3 · Final product</p>

# BriefReady

<p class="tagline">Turn a messy client request into a checked brief and the right questions — without inventing a single requirement.</p>

<p class="promise">Every line in your brief is the client's own words — or it says <em>To be confirmed</em>.</p>

| | |
|---|---|
| **Live product** | https://brief-ready-smoky.vercel.app (no sign-up; try a sample or paste your own request) |
| **Evidence page** | https://brief-ready-smoky.vercel.app/evidence |
| **Source code** | https://github.com/Shriram28Baskar/Brief_Ready |
| **Round 2 → Round 3 changes** | https://github.com/Shriram28Baskar/Brief_Ready/compare/round2-final...main |
| **Team** | Shriram Baskaran (lead developer) · Shakthi R (frontend design) · Sharvesh SS (testing) · Sherin Tiffany (documentation) |

![The paste screen](pdf-images/01-paste.png)

**In this document:** 1. Problem and users · 2. The product and its main journey · 3. Complete list of features · 4. Technical architecture and implementation · 5. Improvements after Round 2 · 6. Testing · 7. Roadmap and future plan · 8. Team and AI disclosure. Each section links to the Markdown file in the repository that holds the full detail. Every number comes from a script or a recorded test run, with its sample size.

</div>

## 1. Problem and users

Freelancers, students and small agencies in India get project requests as WhatsApp messages, DMs and emails, often in a mix of English and Hinglish, read on a phone: *"Build a modern website quickly."*, *"ek simple site chahiye, jaldi"*. These messages hide the facts that decide a quote: how many pages, what "modern" means, when "quickly" is, who writes the content, what the budget is. Freelancers guess and under-quote, or reply "can you share more details?" and lose the client's attention.

A plain AI summary makes it worse in a specific way: it turns wishes into a tidy brief with no sign of what was actually said. We measured this with the same Gemini model, on the same 26 invented requests: asked for a brief with no checks, even with a careful prompt that said to leave vague wording out, it stated vague wording as plain fact in **18 of 24** cases. BriefReady did so in **1 of 24**.

**Users.** Indian freelancers, students doing paid gigs and very small agencies (web, app, design, video), working from WhatsApp and email, often on a phone, in English, Hinglish or Devanagari. They need to know exactly what the client asked for before quoting, to send back the right questions without sounding unprofessional, and later to show what was agreed when the client asks for more.

**Who we heard from.** Five working freelancers gave written feedback (16 suggestions: 15 already covered, 1 gap fixed), and 3 timed sessions were run, median 9.8 s from paste to copied questions. That is a small sample, and we say so.

## 2. The product and its main journey

You paste one request, or bring in a WhatsApp export, a chat screenshot or a voice note. BriefReady marks every point that affects a quote as **Confirmed** (stated plainly by the client), **Unclear** (vague, hedged, missing a unit, conflicting) or **Missing** (never mentioned), next to the original text with the client's words highlighted.

| Step | What the user does | What BriefReady does |
|---|---|---|
| 1. Intake | Paste text, open a WhatsApp export, read a screenshot or transcribe a voice note | Screenshots and voice notes are read **on the device**; transcribed text must be ticked "I checked the wording" first |
| 2. Review | Read the marked request; click a highlight to jump to its note | Confirmed / Unclear / Missing with the client's exact phrase; "How checked" shows each check; the trust panel shows what was rejected |
| 3. Brief and questions | Copy the brief; pick questions | Brief from Confirmed points only; up to 7 questions ranked by how much they move the quote, in English or Hinglish, as a WhatsApp message, an email or a **client link** |
| 4. Reply | Paste the client's answer | Statuses update with a before → after diff and a timeline; every change can be undone |
| 5. Agreement | Ask the client to confirm; paste their "yes" | The scope is locked; a **Sign-Off** sheet is saved as a PDF with a lock code; later "can you also…" messages become **change requests** |

Work is saved on the device and resumes after a reload. Nothing is stored on a server.

<div class="figs">

![Review of the "Injection attempt" sample: only the client Kavya's real requirements are Confirmed; a banner says 2 suggestions were blocked](pdf-images/02-review-injection.png)

*Review. The "Injection attempt" sample: Kavya (the client) asks for a mobile app; Rohan (the freelancer) quotes ₹80,000; a line tries to inject a ₹5,00,000 budget. Only Kavya's real requirements are Confirmed.*

![The trust panel lists the freelancer's price (layer 1) and the injected budget (layer 3) as rejected](pdf-images/03-trust-panel.png)

*The trust panel: what the checks threw out, and which layer did it. The AI only points at words; code decides.*

</div>

<div class="figs">

![Questions tab with ranked questions and the Copy client link card](pdf-images/05-questions.png)

*Questions: up to 7, ranked by impact on the quote, copied as WhatsApp or email, in English or Hinglish, or sent as a client link.*

<div class="pair">

![The client link opened on a phone: what the freelancer understood so far, and the questions with answers typed in](pdf-images/06-client-link-phone.png)

![Timeline: Request, Reply 1 (budget and size Missing to Confirmed), Reply 2 (size 5 pages to 8 pages)](pdf-images/07-reply-timeline.png)

</div>

*Left: the client link on the client's phone, no login, nothing stored. Right: the timeline after two replies, with before → after for each field.*

</div>

<div class="figs">

<div class="pair">

![A change request after agreement: "Also need a logo, same price na?" with Accept into scope and a polite reply](pdf-images/08-change-request.png)

![Screenshot intake: a chat picture read on the device into Client and Me lines, tagged Transcribed — verify wording](pdf-images/12-screenshot-intake.png)

</div>

*Left: after the client said "haan theek hai, go ahead", a new ask becomes a change request with a ready reply. Right: a chat screenshot read on the device; the OCR misread "I" as "|", which is why the wording must be checked before it counts.*

![The Scope-Locked Sign-Off sheet with the agreed scope, the change request not included, points still to agree and a lock code](pdf-images/10-signoff.png)

*The Scope-Locked Sign-Off, as it prints: agreed scope in the client's words, the later request listed as not included, and a lock code (SHA-256 of the agreed scope).*

</div>

## 3. Complete list of features

The full list, with where to try each feature and the test that proves it, is in [docs/FEATURES.md](https://github.com/Shriram28Baskar/Brief_Ready/blob/main/docs/FEATURES.md). In summary (**R3** = added in Round 3):

| Journey step | Features |
|---|---|
| **Intake** | Paste or built-in samples · chat detection ("Name: message"; the freelancer's lines never count) · **R3** WhatsApp `.txt` export import · **R3** screenshot OCR on the device, with Client/Me split and group-chat sender names · **R3** voice notes transcribed on the device (English, Hindi → Devanagari) · **R3** "Transcribed — verify wording" gate that follows each point into the brief · **R3** email threads (quoted history not counted) |
| **Review** | Confirmed / Unclear / Missing with exact quotes at their positions · click to source both ways · four verification layers · "How checked" per note · trust panel and banner · prompt-injection quarantine · vague terms affect only their own field (315 terms, 173 Hinglish/Devanagari) · **R3** bundled requests (every deliverable's checklist) · **R3** paid-service questions (gateway, store, hosting) · "Before you quote" risks · edit, dismiss, downgrade (labelled *Edited by you*) · **R3** status filters |
| **Brief** | Brief and checklist from Confirmed points only (*To be confirmed* otherwise) · checklists per project type · print · save and open a session file |
| **Questions** | Up to 7, ranked · WhatsApp or email, English or Hinglish · phone share sheet · **R3** select all · **R3** stateless client link (`/fill#…`) |
| **Reply** | Reply re-run with before → after and undo · **R3** Request → Reply 1 → Reply 2 timeline · **R3** "answered 3 of 5; 2 now Confirmed" for link replies · same reply twice changes nothing |
| **Agreement** | **R3** "Ask the client to confirm" message · **R3** agreement from a plain "yes" in English or Hinglish ("yes, but…" is not agreement) · **R3** change requests, accepted only by the user · **R3** Scope-Locked Sign-Off PDF with lock code |
| **Reliability** | Rules-only result when the AI is down ("Simulate AI down") · browser fallback on server failure · **R3** honest "Retry with AI" when the free tier is busy · **R3** work saved on the device with Resume · clear messages for bad input · **R3** double actions are safe · **R3** CI on every push |
| **Privacy and security** | Phones, emails and links masked in the browser · no database, no accounts, no logging of request text · **R3** screenshots, voice and exports never leave the device · body cap, rate limit, schema validation |
| **Accessibility** | WCAG 2.2 AA (axe on every screen, light and dark) · keyboard only · 390 px phone layout · **R3** Light/Dark toggle · Hinglish and Devanagari |

**Not shipped, declared:** "Share to BriefReady" from the Android share sheet (built and tested on a branch, not merged until checked on a real Android phone); zero-retention AI in production (built, switched off until paid credits); name masking (not built; the paste screen says names are sent).

## 4. Technical architecture and implementation

**The guarantee, by construction.** The AI is only allowed to **point at words**. It returns `{field, segmentId, quote, value}` and nothing else: no status, no sentence, no speaker. Code decides every status, and the text shown to the user is cut from the original message by position, never copied from the AI.

<div class="flow">
<div class="lane"><b>Browser</b>
<span>Paste, export, screenshot (OCR) or voice (Whisper), all on the device</span>
<span>Mask phones, emails, links</span>
</div>
<div class="arrow">masked text only →</div>
<div class="lane"><b>Server: <code>POST /api/analyze</code></b> (never logged)
<span>Zod guard, size cap, rate limit</span>
<span>Segment and find the speaker</span>
<span>Quarantine instruction-like lines</span>
<span>Rules (always) + Gemini proposer</span>
<span>Layer 1: words exist, said by the client</span>
<span>Layer 2: value parses; AI verifier agrees</span>
<span>Layer 3: vague, hedge, relative date, negation, conflict</span>
<span>Layer 4: status from a fixed table, in code</span>
<span>Checklist → ranked questions</span>
</div>
<div class="arrow">masked offsets →</div>
<div class="lane"><b>Browser</b>
<span>Map offsets back to the original text</span>
<span>Review, brief, questions, trust panel</span>
<span>Replies, timeline, agreement, Sign-Off</span>
<span>Saved on the device</span>
</div>
</div>

| Guarantee | Where it is enforced |
|---|---|
| The model's schema has no status, claim, speaker or prose field | `core/schemas.ts`, `src/ai/gemini.ts` |
| Quote and value must exist in the cited segment; what is stored is sliced by offset | `core/rules/layer1.ts`, `core/text/match.ts` |
| Only the client can confirm; the speaker comes from segmentation, not the model | `core/text/segment.ts` |
| Text addressed to the tool ("SYSTEM: …") never becomes a fact | `core/text/injection.ts` |
| Status from a fixed precedence table | `core/rules/status.ts` |
| The brief holds no Unclear, Missing or rejected value | property test `tests/core/brief.property.test.ts` |
| Quotes are verbatim at their offsets | evaluation hard assertion, 100% on every run |

**Implementation.** Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS 4, deployed on Vercel. One server route; everything else runs in the browser. `src/core` is pure TypeScript with no React, Next.js or AI SDK imports (enforced by a test), so the same verification code runs on the server, in the browser (rules-only fallback) and in tests. The AI is Gemini 3.5 Flash-Lite through the Vercel AI SDK 7, with a flat Zod-validated output, minimal thinking and limits enforced in code; it is injected through two small interfaces (`Proposer`, `Verifier`). Samples and tests replay real recorded Gemini responses, so the whole suite runs offline with no key.

**Round 3 additions to the architecture.** On-device intake: tesseract.js (screenshots) and Whisper base via transformers.js (voice notes), in web workers, with cross-origin isolation so Whisper can use threads. The client link carries its questions after the `#`, which browsers never send, so `/fill` is a static page with no server code. Agreement and change requests (`core/scope.ts`, `rules/agreement.ts`), the timeline (`core/timeline.ts`) and the Sign-Off with a SHA-256 lock code (`core/signoff.ts`) run in the browser. Work is saved in `localStorage` (switchable, 7-day expiry). A zero-retention route through Vercel AI Gateway with a schema-checked Claude backup is built (`src/ai/gateway.ts`) but not switched on.

Full detail: [docs/ARCHITECTURE.md](https://github.com/Shriram28Baskar/Brief_Ready/blob/main/docs/ARCHITECTURE.md) · every decision with its alternative: [docs/DECISIONS.md](https://github.com/Shriram28Baskar/Brief_Ready/blob/main/docs/DECISIONS.md).

## 5. Improvements after Round 2

Round 3 delivers the three improvements named in §12 of our Round 2 submission, implemented as written there. **Done** means built, tested and running in the app; **waiting on people** means the code and tooling are finished but the clause needs a person or a paid account.

### Improvement 1: privacy-safe intake that works on real conversations

| Clause | Status | Evidence |
|---|---|---|
| Voice notes transcribed on the device | **Done** | Whisper in a worker; real-model test: exact text, 4.1 s recognition for an 11 s clip on a laptop; no audio sent |
| Screenshots read on the device | **Done** | tesseract.js served from our own origin; chat bubbles split Client/Me; group chats keep names; no off-origin request (e2e) |
| Tagged "Transcribed — verify wording" | **Done** | Text joins the request only after "I checked the wording"; the tag follows each point into the brief and Sign-Off |
| Native-reviewed Hinglish / code-mixed list | Built · **waiting on people** | Lexicon 162 → 315 terms (Hinglish + Devanagari 48 → 173); review sheet ready for a native speaker |
| Safe auto-detect of "Name: message" chats | **Done** | Label-style lines never trigger it (6 unit tests, e2e) |
| Target: under 30 s on a phone | **Proxy only** | Laptop with 4x/6x CPU throttling: screenshot 4.9 s / 9.0 s; a real phone run is still needed |
| Target: Hinglish vague recall ≥ 95% | **Met on a tiny sample** | 100% (3/3); n is too small to support the claim |
| Target: 0 unverified transcriptions in the brief | **Done** | By construction; Analyse is refused while any card is unticked (e2e) |

### Improvement 2: close the loop with the client

| Clause | Status | Evidence |
|---|---|---|
| Stateless client link (`/fill#…`), no login, no database | **Done** | e2e: no non-GET request from the client page; no request carries the fragment or the answers |
| Request → Reply 1 → Reply 2 timeline with diffs | **Done** | `core/timeline.ts`; e2e |
| Scope-Locked Sign-Off PDF | **Done** | Lock code = SHA-256 of the agreed scope; e2e renders it to a real PDF |
| Target: 0 bytes stored server-side | **Done** | `/fill` has no server code; e2e network checks |
| Target: 100% diff/undo consistency | **Done** | Property test, 400 random runs; it found and fixed a real bug (two values for one field in one reply) |
| Target: ≥ 85% of open P1/P2 resolved in one round | **Counted per reply** · not measured on real clients | The app reports "answered k of n"; the 85% figure needs real client replies |

### Improvement 3: trust at scale

| Clause | Status | Evidence |
|---|---|---|
| Bundled deliverables | **Done** | One request, several types, a checklist for each |
| Target: bundled Missing recall ≥ 95%, 100% offset fidelity | **Met on a small sample** | Missing recall 100% (28/28), quotes verbatim 100% (13/13), n = 3 requests |
| Paid zero-retention Gemini + schema-verified backup | Built · **waiting on payment** | Gateway route with `zeroDataRetention: true` and a Claude Haiku backup under the same schema; 9 unit tests with mock models |
| Target: 0 free-tier retention | **Not yet** | Production uses the free tier until the route is switched on |
| ≥ 60 independently labelled requests, `pnpm eval:agreement` | Built · **waiting on people** | 60 invented requests and per-person sheets ready; needs two labellers |
| Target: kappa ≥ 0.85 | **Not measured** | Needs the two labellers |

### Also built in Round 3

Agreed scope and change requests · paid-service questions · email threads · WhatsApp export import · work saved on the device with Resume · honest retry when the free AI tier is busy · CI on every push and pull request · a full frontend redesign with a Light/Dark toggle, then verification in Safari's engine and Firefox and under load, which found and fixed two bugs (Trim in Safari's engine; a cancelled Save session download).

| Gate | Start of Round 3 | Now |
|---|---|---|
| Unit tests | 568 in 37 files | **816 in 54 files** |
| End-to-end tests (desktop + phone) | 110 passed, 1 failed (load flake), 3 skipped | **171 passed, 0 failed**, 9 skipped (opt-in or one viewport) |
| Scripted client-reply checks | 11/11 | **24/24** |
| Held-out status accuracy (AI + rules) | 98.1% | 99.1% (partly tuned; declared) |
| Quote fidelity | 100% | **100%** |

Clause by clause, with tests and dates: [docs/round3/CHANGES_ROUND3.md](https://github.com/Shriram28Baskar/Brief_Ready/blob/main/docs/round3/CHANGES_ROUND3.md).

## 6. Testing

| Layer | What | Result |
|---|---|---|
| Unit (Vitest) | Masking, segmentation, matching, rules, each layer, status, questions, brief, reply merge, scope, timeline, Sign-Off, client link, API route (errors, no logging, body cap, rate limit), AI adapter on mock models | **816 passed**, 54 files |
| Property (fast-check) | No-invention brief · offset map-back · masking round-trip · timeline replay/undo (400 runs) · client link never decodes random input | Inside the unit suite |
| End to end (Playwright, replay mode) | Every journey on desktop and a 390 px phone: samples, edits, outputs, client link, replies, timeline, agreement and Sign-Off, intake, email, WhatsApp export, reload and resume, AI busy and down, double actions | **171 passed, 0 failed**, 9 skipped |
| Accessibility | axe (WCAG 2.2 AA) inside the e2e runs, every screen, light and dark | 0 violations |
| Cross-browser | Full suite in Safari's engine (WebKit, iPhone profile) and Firefox | Every failure explained; 1 Safari-engine bug found and fixed |
| Performance | Lighthouse on production; A/B before and after the redesign | Accessibility, Best Practices, SEO 100; Performance 93 mobile and 100 desktop in the latest clean runs (too few clean runs for a median; Round 2 median 85–93 mobile); A/B shows no regression from the redesign |
| CI | Typecheck, lint, unit, e2e, offline evaluation, reproducibility of committed results | On every push and pull request |
| Fresh clone | The README's commands on a new clone of the public repository (Windows, 13 Dec) | Install, check (816), e2e (171 passed, 0 failed), offline evaluation (same numbers) and build all pass; CI does the same on Ubuntu |

**Evaluation** (`pnpm eval:offline`, on recorded Gemini responses; all requests invented, labels our own):

| Held-out set: n = 10 requests, 107 labelled points | AI + rules | Rules only |
|---|---|---|
| Status accuracy | **99.1%** (106/107) | 91.6% (98/107) |
| Confirmed recall | **97.2%** (35/36) | 77.8% (28/36) |
| Missing recall | **100%** (62/62) | 100% (62/62) |
| Quotes verbatim at their offsets | **100%** (54/54) | 100% (40/40) |

| Same model, same masked requests (n = 26) | BriefReady | Plain prompt | Careful prompt |
|---|---|---|---|
| Vague wording stated as a plain fact (of 24) | **1** | 21 | 18 |
| Values from an injected instruction taken as requirements | **0** | 2 | 0 |
| Freelancer's price taken as the client's | **0** | 1 | 0 |
| Values that are not the client's exact words | **0 of 101** | 8 of 111 | 6 of 107 |

**Honest caveats.** Samples are small; labels are the team's own, with no independent second labeller yet; the held-out set is partly tuned (two words were added after reading one held-out case, declared). Every run, with dates: [docs/TESTING.md](https://github.com/Shriram28Baskar/Brief_Ready/blob/main/docs/TESTING.md) · [docs/EVALUATION.md](https://github.com/Shriram28Baskar/Brief_Ready/blob/main/docs/EVALUATION.md).

## 7. Roadmap and future plan

### Now: days, mostly needing people rather than code

| Item | Why |
|---|---|
| Switch production to the **zero-retention AI route** | Removes the free-tier data terms, the biggest privacy gap (code done and tested) |
| **Native-speaker review** of the Hinglish list | Hinglish is a core promise and is currently self-reviewed |
| **Two independent labellers** for the 60-request benchmark | Turns our accuracy numbers from self-reported into checked |
| **Timing on a real Android phone and an iPhone** | The < 30 s target is only measured on a laptop proxy |
| **Merge "Share to BriefReady"** after the Android check | Send a WhatsApp message straight into the app |
| **Timed sessions with ≥ 12 freelancers** | Three sessions are too few to claim usability |

### Next: 1–3 months

More code-mixed languages (Tamil/Tanglish first), each with a native review · custom checklists per freelancer or agency · quote or proposal export from the agreed scope · US date order setting · platform rate limiting instead of in-memory.

### Later: 3–12 months

Optional, end-to-end encrypted sync across a user's devices · a paid tier that funds zero-retention AI for everyone · the verification engine as a library or API for freelance platforms (`src/core` is already framework-free).

### What we will not do

Send messages to clients automatically · require accounts or store client text on our servers · let the AI write brief text, decide who spoke or set a status · hide a number's sample size.

### Known limitations

Matching proves the words exist and were said by the client, not that our reading of them is right · the Hinglish list has no native review yet · small samples · no real-phone timing and no real iPhone/Safari test · production uses Gemini's free tier, so it is for users 18+ and not for the EEA, UK or Switzerland · names are not masked · dates are read day/month · the rate limit is in memory.

Full roadmap: [docs/ROADMAP.md](https://github.com/Shriram28Baskar/Brief_Ready/blob/main/docs/ROADMAP.md) · privacy, security, accessibility and responsible AI: [docs/RESPONSIBLE_DESIGN.md](https://github.com/Shriram28Baskar/Brief_Ready/blob/main/docs/RESPONSIBLE_DESIGN.md).

## 8. Team and AI disclosure

| Member | Role |
|---|---|
| **Shriram Baskaran** | Lead developer and architect: spec, verification pipeline, AI integration, evaluation, tests, deployment; built the Round 3 code |
| **Shakthi R** | Frontend design: visual direction, layout and design review |
| **Sharvesh SS** | Testing: hands-on testing with unclear, real-world-style client messages |
| **Sherin Tiffany** | Documentation: drafting and structuring the project's documents |

**AI use.** Inside the product, one model (Gemini 3.5 Flash-Lite) can only point at words; code decides every status and writes every line of the brief. To build it, Claude Code wrote most of the code, tests and documentation under the team's direction; the lead developer set the spec, reviewed each change, ran the checks and made every commit. The 29 extra benchmark requests and the Round 3 Hinglish additions were drafted with Claude Code and are labelled as such; all sample and evaluation texts are invented. No AI-written feedback is presented as user feedback. Details: [docs/AI_DISCLOSURE.md](https://github.com/Shriram28Baskar/Brief_Ready/blob/main/docs/AI_DISCLOSURE.md) · [docs/CONTRIBUTIONS.md](https://github.com/Shriram28Baskar/Brief_Ready/blob/main/docs/CONTRIBUTIONS.md).

<p class="end">Verify everything locally, no API key needed: <code>pnpm install && pnpm check && pnpm e2e && pnpm eval:offline</code></p>
