# User testing and structured feedback

Spec §10.4. Invented requests only; no personal data.

| Source | What it is | Status |
|---|---|---|
| [1. Expert usability review](#1-expert-usability-review-2026-12-06) | A structured heuristic evaluation of the live app (Nielsen's 10 heuristics + a first-10-seconds check), desktop and 390 px phone | Done: 9 findings, 4 fixed |
| [1b. Persona walkthrough](#1b-persona-walkthrough-ai-simulated-not-user-testing) | Five AI-simulated freelancer personas (web, design, video, app, agency); each suggestion checked against the app | Done: 3 wording gaps fixed |
| [2. Internal team testing](#2-internal-team-testing) | Sharvesh SS tested the prototype with many unclear client messages | Done (not timed or scored) |
| [3. External user sessions](#3-external-user-sessions-protocol) | 10-minute sessions with freelancers / students / agency staff | **Not run yet**; protocol ready |

**What this is not:** sections 1, 1b and 2 are not sessions with outside users, so they do not measure the two Round 1 targets that need real users (questions kept ≥ 70%, paste → copied questions < 30 s). Those stay "not yet measured" until section 3 is run.

---

## 1. Expert usability review (2026-12-06)

**Method.** One reviewer (Claude Code, the AI assistant used to build the app, directed by the team) walked through the core task — *paste a request, check the marks, copy the questions, paste the client's reply* — on the live site and a local production build, at 1280 px and at 390 × 844. Inputs were the six samples plus new invented requests (an app request with a hedged budget, a three-line WhatsApp chat between a client and a freelancer, nonsense text). Each finding is rated on Nielsen's severity scale: 0 none · 1 cosmetic · 2 minor · 3 major · 4 critical.

**Bias to note:** the reviewer also helped build the app, so it is likely to miss problems a newcomer would hit. That is why section 3 still matters.

### Findings

| # | Finding | Heuristic | Severity | Status |
|---|---|---|---|---|
| F1 | **A pasted WhatsApp chat read as plain text when "This is a chat log" was not ticked.** With `[05/12/26, 11:03:45] Karan: Sure, I can do it for ₹30,000`, the freelancer's ₹30,000 became **Budget: Confirmed** and the timestamp 05/12/26 became **Deadline: Confirmed** — the one thing the product promises never to do. On a phone the checkbox sits below the Analyse button, so it is easy to miss. | Error prevention; Match with the real world | **4** | **Fixed.** WhatsApp exports are detected and chat mode turns on by itself (until the user changes the box); a line by the Analyse button names the speaker treated as the client. Unit + e2e tests; the e2e test fails on the old build. |
| F2 | **On a 390 px phone the Review tab bar overflowed by 89 px, hiding the Reply tab** (Improvement 3). Nothing showed that the bar scrolled. | Visibility of system status; Recognition rather than recall | **3** | **Fixed.** The five tabs share the width. New e2e test. |
| F3 | **The paste screen jumped as web fonts loaded** (Lighthouse CLS 0.288 on desktop), moving the text box under the cursor. | Aesthetic and minimalist design (stability) | 2 | **Fixed.** First-paint fonts are preloaded: CLS 0. |
| F4 | `pnpm e2e` with default settings failed 14 tests on a laptop (dev-server compile timeouts) — a judge running it would see red. | Help users recognise and recover from errors (developer UX) | 2 | **Fixed.** 2 workers by default; full suite green. |
| F5 | Generic chats written as `Name: message` (no WhatsApp timestamp) are not detected automatically; the user must tick "This is a chat log". Auto-detecting them would misread `Budget: 20k` lines as a speaker called "Budget". | Error prevention | 2 | Open, by design. The checkbox text names the format; the speaker picker appears once ticked. |
| F6 | "Before you quote" does not warn when the budget is only hedged ("around 50k?") and the size is missing; the budget question is still ranked first. | Help users recognise problems | 1 | Open. The rule treats a hedged figure as an anchor (DECISIONS.md, scope risks). |
| F7 | Trace labels such as "rule-detected · how checked" and "Layer 1 · source check" use builder vocabulary. | Match between system and the real world | 1 | Open. Each opens a plain-language trace; kept for the judges' "how it works" path. |
| F8 | On a throttled mobile profile the first screen still blocks the main thread for ~410 ms (the rules engine ships to the browser for the offline fallback). | Flexibility and efficiency | 1 | Open; measured in TESTING.md. |
| F9 | Hinglish question templates have had no native-speaker review. | Match with the real world | 2 | Open; listed in README limitations. |

### Checked and fine
- **First 10 seconds:** the heading ("Mark up a client's request before you quote."), a live-marked example line and the three-status legend explain the product before any input. Samples run instantly.
- **Error states:** empty, too-short and over-long input give inline messages (with a Trim button); nonsense text gives "Nothing project-related found" and invents nothing; AI down gives a usable rules-only result with a notice.
- **User control:** every note can be edited, dismissed or downgraded; edits are labelled; leaving Review with edits asks first; reply changes have Undo and Undo all.
- **Accessibility:** keyboard-only path, skip link, focus moves to each new screen's heading, live announcements; axe WCAG 2.2 AA clean in light and dark (e2e).

---

## 1b. Persona walkthrough (AI-simulated, not user testing)

**What it is.** The team generated five hypothetical freelancer personas with an AI assistant — a web developer (laptop, business website), a graphic designer (phone, logo), a video editor (phone, promo video), an app developer (laptop, mobile app) and an agency intern (phone, e-commerce site) — and wrote down what each might want changed. **These are not real participants:** nothing was timed or counted, nobody used the app, and none of it counts toward the Round 1 user targets. We used the personas only as a list of hypotheses, and checked each one against the app's actual behaviour and code.

| Persona suggestion | What the app already does | Verdict |
|---|---|---|
| Make Confirmed / Unclear / Missing easier to tell apart | Word + icon + colour + marker style per status; counts bar; axe AA in light and dark | Already there |
| Show the client's original words next to each point | Original text beside the review (Original tab on phones); every note quotes its words; click-to-source both ways | Already there |
| Explain why something is Unclear / how it was confirmed | Every note has a reason ("'premium' is subjective…") and a "How checked" trace | Already there |
| Put budget and deadline before minor questions | Questions ranked by impact on the quote; budget weighs most; P1 "Before you quote" first | Already there |
| Short, conversational questions; copy straight to WhatsApp | One-line templates; WhatsApp / Email / Plain copy with a greeting and "Rough answers are fine" | Already there |
| Hinglish and informal WhatsApp conversations | Hinglish lexicon and question toggle; WhatsApp exports auto-detected (F1) | Already there |
| iOS / Android / both for apps; must-have vs optional features | Platform question for apps; "Which features are a must-have?" | Already there |
| Clearer "what changed" after a client reply | "What changed" grouped by transition, with quotes, Undo and Undo all | Already there |
| **Logo / branding: ask about colours, brand references** | A vague style word asked for "2–3 **websites** you like" — wrong for a logo | **Fixed:** creative projects ask for "2–3 designs you like, and any brand colours or fonts" |
| **Video: ask who provides footage, script and music; length and aspect ratio** | The content question asked "Will you provide the text, images and **logo**?" — wrong for a logo or video | **Fixed:** "Will you send the footage, script, music or brand files, or should I arrange them?"; size asks for length, size and format with "30-second 9:16 video or A4 poster" examples |
| **Apps: ask about login, payments, third-party services** | Generic "Any tools, hosting or technical setup?" | **Fixed:** mobile and web apps ask "Do users need to log in, and should it take payments or connect to any other services?"; app style question names apps |
| Avoid questions that mean the same thing | One question per field by design | Already there |
| Clearer link between the Reply tab and the original brief | Reply re-runs update the same ledger, brief and questions | Not changed; worth testing with real users (section 3) |

---

## 2. Internal team testing

Sharvesh SS tested the prototype the way a freelancer would: he pasted many unclear, real-world-style client messages (vague, incomplete and messy requests) and checked that the points were marked sensibly and that the site's features worked end to end. Issues he found were passed to the developer during the build. These runs were not timed and the individual messages and results were not recorded, so they are reported here as qualitative testing only.

---

## 3. External user sessions (protocol)

**Status:** not run yet. Round 1 targets measured here: questions kept ≥ 70% (5+ sessions) and paste → copyable questions < 30 s.

1. **Who:** freelancers, students doing paid gigs, or agency staff who reply to client requests. Aim for 5 or more.
2. **Setup:** open https://brief-ready-smoky.vercel.app on their own phone or laptop. Give no tour.
3. **Request:** they type a request *they invent*, in the style they usually get (or use a card below). Never a real client's message.
4. **Task (say only this):** "Paste the request, check what the tool marked, and copy the questions you would send to the client." Time from starting to paste until they press a Copy button.
5. **Watch, don't help.** Note where they hesitate or ask "what does this mean?".
6. **Count** on the Questions tab before they copy: questions selected, edited, unticked.
7. **Ask:** "Would you send these questions unchanged?" (yes / with edits / no) and "What three things would you change?"
8. **Optional:** they paste a made-up client reply on the Reply tab and say whether "What changed" made sense.

Invented request cards:
- "hi need a logo + insta posts for my cafe launch, something aesthetic, budget 5-6k, by next week?"
- "We want a website for our coaching classes, 6-7 pages, students should be able to register. Like Unacademy but simple. Can you share a quote"
- "[10/12/26, 09:14:22] Riya: need an app for my salon booking / [10/12/26, 09:15:01] Riya: android first, ios later maybe / [10/12/26, 09:15:40] Riya: around 40k ok?" (one line per message)

| # | Date | Role | Device | Paste → copied questions (s) | Selected / edited / unticked | Would send unchanged? | 3 improvements | Hesitations |
|---|---|---|---|---|---|---|---|---|
| 1 | | | | | | | | |
| 2 | | | | | | | | |
| 3 | | | | | | | | |

---

## Changes made from feedback

| Change | Prompted by | Where |
|---|---|---|
| WhatsApp exports switch chat mode on automatically; the paste screen names the speaker treated as the client | Expert review F1 | `core/text/segment.ts` `isWhatsAppChat`, `ui/BriefReadyApp.tsx`, `ui/PasteScreen.tsx`; DECISIONS.md |
| Five Review tabs fit on a 390 px phone, so Reply is visible | Expert review F2 | `ui/ReviewScreen.tsx`; DECISIONS.md |
| First-paint fonts preloaded: no layout shift | Expert review F3 | `app/layout.tsx`; DECISIONS.md |
| Question wording fits logos, videos and apps (brand colours, footage/script/music, login/payments) | Persona walkthrough (1b) | `core/questions.ts`; DECISIONS.md |
