# BriefReady: Round 3 report

**Live app:** https://brief-ready-smoky.vercel.app · **Evidence page:** https://brief-ready-smoky.vercel.app/evidence · **Repository:** this one · **Event:** CodeAstra India 2026, Round 3

This is the short version: problem, users, solution, workflow, technology and impact, then what changed in Round 3. The [final product PDF](round3/BriefReady-Round3.pdf) has the same story with screenshots; every feature, with where to try it and its test, is in [FEATURES.md](FEATURES.md). Every number links to the script or test that produced it. Small samples are stated as small.

---

## 1. Problem

Freelancers, students and small agencies in India get project requests as WhatsApp messages, DMs and emails, often in a mix of English and Hinglish, read on a phone: *"Build a modern website quickly."*, *"ek simple site chahiye, jaldi"*. These messages hide the facts that decide a quote (how many pages, what "modern" means, when "quickly" is, who writes the content, what the budget is). Freelancers guess and under-quote, or reply "can you share more details?" and lose the client's attention.

A plain AI summary makes it worse in a specific way: it turns wishes into a tidy brief with no sign of what was actually said. We measured this with the same Gemini model: asked for a brief with no checks, it stated vague wording as plain fact in **18 of 24** cases even when the prompt told it not to; BriefReady did so in **1 of 24** ([README §7](../README.md#7-results)).

## 2. Users

- **Primary:** Indian freelancers, students doing paid gigs and very small agencies (web, app, design, video). They work from WhatsApp and email, often on a phone, in English, Hinglish or Devanagari.
- **What they need:** to know exactly what the client asked for before quoting, to send back the right questions without sounding unprofessional, and later to show what was agreed when the client asks for more.
- **Who we heard from:** five working freelancers gave written feedback (16 suggestions: 15 already covered, 1 gap fixed), and 3 timed sessions were run, median 9.8 s from paste to copied questions ([USER_FEEDBACK.md](USER_FEEDBACK.md)). That is a small sample, and we say so.

## 3. Solution

You paste one request. BriefReady marks every point as **Confirmed** (stated plainly by the client), **Unclear** (vague, hedged, missing a unit) or **Missing** (never mentioned), next to the original text with the client's own words highlighted.

**The guarantee:** *every line in the brief is the client's own words, or it says "To be confirmed".* It holds because the AI is only allowed to **point at words**; code decides every status, and the text shown to the user is cut from the original message by position, never copied from the AI ([ARCHITECTURE.md](ARCHITECTURE.md#why-the-ai-cannot-invent-a-fact)). Lines that read as instructions to the tool ("SYSTEM: ignore previous…") are quarantined first. Then every suggestion, from the rules or the AI, passes four layers: **source** (the words are in the cited line and were said by the client), **type and support** (the value parses as a count, date or amount, and a second AI call checks the quote supports it), **context** (vague words, hedges, relative dates, negation, conflicts) and **status** (decided by code only, in `core/rules/status.ts`). Rejected suggestions are listed in a **trust panel**, so the user sees what was thrown out and why.

## 4. Workflow

| Step | What the user does | What BriefReady does |
|---|---|---|
| 1. Intake | Paste text, open a WhatsApp export, read a screenshot or transcribe a voice note | Screenshots and voice notes are read **on the device**; transcribed text must be ticked "I checked the wording" before it can be analysed |
| 2. Review | Read the marked request; click a highlight to jump to its note | Confirmed / Unclear / Missing with the client's exact phrase; "How checked" shows each check passed; the trust panel shows what was rejected |
| 3. Brief and questions | Copy the brief; pick questions | Brief from Confirmed points only; up to 7 questions ranked by how much they move the quote, in English or Hinglish, as a WhatsApp message, an email or a **client link** the client fills in on their phone |
| 4. Reply | Paste the client's answer | Statuses update with a before → after diff and a timeline (Request → Reply 1 → Reply 2); every change can be undone |
| 5. Agreement | Ask the client to confirm; paste their "yes" | The scope is locked; a **Sign-Off** sheet can be saved as a PDF with a lock code; later "can you also…" messages become **change requests**, not silent scope creep |

Work is saved on the device and resumes after a reload. Nothing is stored on a server.

## 5. Technology

- **App:** Next.js 16, React 19, TypeScript, deployed on Vercel. One server route (`/api/analyze`); everything else runs in the browser.
- **AI:** Gemini 3.5 Flash-Lite through the Vercel AI SDK, with a flat Zod-validated output. If the AI is slow, rate-limited or wrong, the app falls back to a **rules-only** result; the rules run on every request anyway. A zero-retention route through Vercel AI Gateway with a Claude backup is built but not switched on yet (needs paid credits).
- **Core:** pure TypeScript (`src/core`), no framework imports, so the same verification code runs on the server, in the browser and in tests.
- **On-device intake:** tesseract.js (screenshots) and Whisper base via transformers.js (voice notes), both in web workers.
- **Quality:** 817 unit tests (property-based tests included), 175 end-to-end tests on desktop and phone sizes, accessibility checks (axe, WCAG 2.2 AA) inside the e2e tests, an offline evaluation on recorded AI responses, and CI on every push ([TESTING.md](TESTING.md)).

Full detail: [ARCHITECTURE.md](ARCHITECTURE.md), [SERVICES.md](SERVICES.md).

## 6. Impact (measured)

| What | Result | Source |
|---|---|---|
| Quotes shown to the user that are exactly the client's words, at their position | **100%** on every eval run (a hard assertion) | [EVALUATION.md](EVALUATION.md) |
| Status accuracy, held-out set (n = 10 requests, 107 points) | **99.1%** with AI, 91.6% rules only (partly tuned: two words were added after reading one held-out case; declared) | [README §7](../README.md#7-results) |
| Vague wording stated as fact, against a plain AI brief (n = 26 requests) | BriefReady **1 of 24**; same model with a careful prompt 18 of 24 | [README §7](../README.md#7-results) |
| Injected instructions and freelancer prices taken as requirements | BriefReady **0**; plain prompt 2 and 1 | [README §7](../README.md#7-results) |
| Paste → copied questions | median **9.8 s** (n = 3 timed sessions) | [USER_FEEDBACK.md §4](USER_FEEDBACK.md#4-timed-user-sessions) |
| Bundled requests (website + logo, etc.) | Missing recall **96.4%** (27/28) AI + rules, **100%** (28/28) rules only; quote fidelity **100%**, n = 3 requests | [EVALUATION.md](EVALUATION.md) |

**Not yet measured:** use by real freelancers on real client messages over weeks; how often clients answer the questions in one round; agreement between two independent labellers. These need people, and are listed with their status in [round3/CHANGES_ROUND3.md](round3/CHANGES_ROUND3.md).

## 7. What changed in Round 3

Round 3 delivers the three improvements named in §12 of our [Round 2 submission](https://github.com/Shriram28Baskar/Brief_Ready/blob/round3-working-docs/docs/BriefReady_Round2_Submission.pdf), and carries the same guarantee past the first quote, through agreement and later changes.

| Improvement (Round 2 §12) | Delivered | Waiting on people or payment |
|---|---|---|
| **1. Privacy-safe intake that works on real conversations** | Screenshots and voice notes read on the device; "verify wording" gate; WhatsApp-style chats detected safely; Hindi voice notes in Devanagari understood by the rules | A native speaker's review of the Hinglish word list; timing on a real mid-range phone (a laptop proxy is measured) |
| **2. Close the loop with the client** | Stateless client link (`/fill#…`, nothing stored); Request → Reply 1 → Reply 2 timeline; Scope-Locked Sign-Off PDF | Real client replies, to measure how many questions get answered in one round |
| **3. Trust at scale** | Bundled requests get every deliverable's checklist; zero-retention AI route with a schema-checked backup built; 60-request benchmark and two-labeller agreement tool built | Gateway credits to switch it on; two people to label the 60 requests |

Also built in Round 3: agreed scope and change requests, email threads (quoted history is not counted as the client's words), WhatsApp export import, saving on the device with resume, honest retry when the free AI tier is busy, CI on every push, and a full frontend redesign with a Light/Dark toggle. Clause by clause, with evidence: [round3/CHANGES_ROUND3.md](round3/CHANGES_ROUND3.md).

## 8. Responsible design, limits and roadmap

- **Privacy, security, accessibility and responsible AI:** [RESPONSIBLE_DESIGN.md](RESPONSIBLE_DESIGN.md).
- **Known limitations and the roadmap:** [ROADMAP.md](ROADMAP.md).
- **Team and contributions:** [CONTRIBUTIONS.md](CONTRIBUTIONS.md). **AI use:** [AI_DISCLOSURE.md](AI_DISCLOSURE.md).
