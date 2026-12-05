# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary: Indian freelancers, students and very small agencies who receive project requests as WhatsApp messages, DMs or emails, in English, Hinglish or Devanagari, often reading them on a phone. Their job is to work out exactly what the client asked for before quoting, and to send back the right questions without sounding unprofessional.

Secondary (confirmed): hackathon judges (CodeAstra India 2026, Round 2). They open the deployed URL cold, try the samples and their own text, and watch a two-minute demo. The first ten seconds and the demo path (sample → highlight → trust panel → brief → questions → reply) must explain themselves without instructions.

## Product Purpose

The user pastes one project request. BriefReady shows the original text beside a review where every point is **Confirmed**, **Unclear** or **Missing**, each Confirmed or Unclear point backed by the client's exact phrase. It flags vague terms (modern, simple, ASAP, jaldi), builds an editable brief and deliverables checklist from Confirmed details only (everything else reads *To be confirmed*), and drafts a short, prioritised list of questions to copy and send. A client reply can be pasted back in to update the ledger with a visible diff.

Success: the user quotes from facts the client actually wrote, asks the questions that matter, and never presents an assumption as a fact.

## Positioning

"Every line in your brief is the client's own words — or it says *To be confirmed*."
The AI may only point at text; code decides status. Quotes and values are sliced from the source by offsets, every Confirmed item can be clicked back to its highlight, rejected AI claims are shown in a trust panel, and the tool still works with AI down (rules-only). Competitors generate briefs; BriefReady proves each line.

## Operating Context

- Input is pasted text: single messages, emails, or WhatsApp exports with timestamps and two or more speakers (the user picks which speaker is the client).
- Used on phones (390 px wide) and laptops; one request at a time; sessions are short (target: paste → copyable questions in under 30 s).
- Output leaves by copy-paste only (WhatsApp, email, plain text, Markdown). No sending, no integrations.
- Engines: Gemini (live), recorded replay (samples, tests), rules-only (fallback, or "Simulate AI down").

## Capabilities and Constraints

- Statuses: Confirmed, Unclear (vague, hedged, relative date, missing currency, conflict, unresolved reference, partial support), Missing (checklist field never mentioned).
- Project types: Auto, Website, Mobile app, Web app, Dashboard/data, Video/design, Other; each has its own checklist.
- User edits, dismissals and downgrades are always labelled "Edited by you" / "Added by you"; never shown as client-confirmed.
- No accounts, no database, nothing stored; phone numbers, emails and links are masked in the browser before sending; names are not masked.
- Input 15–6,000 characters. Max 7 questions, ranked P1/P2. Questions in English and Hinglish.
- Next.js App Router, React, Tailwind; fonts must not load from a CDN.

## Brand Commitments

- Name: BriefReady. Tagline as in Positioning. No logo or brand colours exist yet.
- Binding design direction from the build spec (§4.2), explicitly requested: an "annotated document" — warm paper, serif headings, mono quote text, marker-pen highlights, margin-note item cards. Refine it; do not replace it. Avoid the purple-gradient / glass AI-SaaS look.
- Status is never colour alone: Confirmed ✓ (green, solid underline), Unclear ? (amber, wavy underline), Missing ○ (grey-blue, dashed outline, no highlight).
- Voice: plain, direct, honest about limits ("matching proves the words exist and who said them, not that the interpretation is right").

## Evidence on Hand

- Five invented sample requests in `src/ui/samples.ts` and the canonical examples A–E in `docs/BUILD_SPEC.md` §11.
- Evaluation numbers will come only from `pnpm eval` (`eval/results.json`); none exist yet. Do not invent metrics, users, testimonials or logos.

## Product Principles

1. Never present an assumption as a fact: provenance is visible on every item.
2. Doubt is never hidden: Unclear and Missing are as prominent as Confirmed, because they are what the user must act on.
3. The user stays in charge: everything is editable, dismissable and labelled, and nothing is sent automatically.
4. Honest under failure: AI down, bad input or over-long text always produces a useful, clearly labelled result, never a blank screen.
5. Fast and phone-first: the path from paste to copied questions is short on a 390 px screen.

## Accessibility & Inclusion

WCAG 2.2 AA (spec §4.3, overrides styling): full keyboard flow, visible focus, `aria-live` announcement of results ("Analysis complete: 1 confirmed, 2 unclear, 7 missing"), status as text, highlights as `<mark>` with `aria-describedby` to their item, `prefers-reduced-motion` respected, labelled forms, touch targets ≥ 44 px, contrast AA in light and dark. Hinglish and Devanagari text must render well.
