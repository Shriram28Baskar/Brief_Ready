# User testing and feedback

This page collects every piece of feedback BriefReady has had so far, what we did about it, and what is still not measured (§10.4 of the Round 2 build spec, [kept at the tag `round3-working-docs`](https://github.com/Shriram28Baskar/Brief_Ready/blob/round3-working-docs/docs/BUILD_SPEC.md)). All requests used in testing were invented; no real client text and no personal data appear here.

## Summary

| # | Source | What it is | Result |
|---|---|---|---|
| [1](#1-freelancer-feedback) | **Freelancer feedback** | Written feedback from five working freelancers (web, design, video, app, agency), contacted by the team over WhatsApp and Instagram | 16 suggestions: 15 already covered by the app, 1 gap found and fixed |
| [2](#2-expert-usability-review-ai-run) | **Expert usability review (AI-run)** | A structured heuristic review, run by the AI assistant that helped build the app, of the live app (Nielsen's 10 heuristics + a first-10-seconds check) on desktop and a 390 px phone | 9 findings: 4 fixed, including one critical bug |
| [3](#3-internal-team-testing) | **Internal team testing** | A team member tested the prototype with many unclear client messages | Issues reported and fixed during the build (not timed or scored) |
| [4](#4-timed-user-sessions) | **Timed user sessions** | Sessions in which freelancers and students use the app unaided, with the invented prompts below | **3 timed sessions run (2026-12-07): median 9.8 s (8.4–10.1 s); 20/20 questions selected (18/20 = 90% unedited)**; 5 issues found and fixed (n = 3, below the 5+ target) |

**What is measured, and how little.** Two Round 1 targets need people using the app under observation: *questions kept ≥ 70%* and *paste → copied questions in under 30 s*. Sources 1–3 do not measure either (written feedback, an AI-run review, untimed team testing). Section 4 does, on **3 sessions (n = 3)**: both thresholds were met on those 3 runs, but the Round 1 plan asked for 5 or more, so this is a small-sample result, not proof. One participant was a student rather than a working freelancer, and all three used our invented prompts rather than their own requests.

**Round 3 (12–13 Dec 2026).** No new user sessions were run in Round 3, so the user numbers on this page are still the Round 2 ones. The Round 3 bug hunt on the production site and the walkthroughs of the live site were run by Claude Code (AI-run, not user testing) and are recorded in [TESTING.md](TESTING.md#verification-log), not here. More sessions (≥ 12 freelancers on their own requests and phones) are in the "Now" part of the [roadmap](ROADMAP.md).

---

## 1. Freelancer feedback

### How it was collected
The team contacted freelancers they know over WhatsApp and Instagram and asked what they would need from a tool like BriefReady. Five replied in writing:

| Freelancer | Device | Typical project |
|---|---|---|
| Web developer | Laptop | Business website |
| Graphic designer | Phone | Logo and brand identity |
| Video editor | Phone | Promotional video |
| App developer | Laptop | Mobile app |
| Small-agency freelancer | Phone | E-commerce website |

Their responses are product suggestions, not measurements: nothing was timed or counted. We treated each suggestion as a hypothesis and checked it against the app's actual behaviour and code before deciding whether to change anything.

### What each of them said

| Freelancer | Overall impression | What they want to avoid |
|---|---|---|
| Web developer | Useful for understanding what the client asked for, but the quality of the follow-up questions matters more than extracting requirements. | Agreeing to "a professional website with all necessary features" without knowing the real scope. |
| Graphic designer | Useful when clients describe visual work vaguely; generic questions are not much help on creative projects. | Rewriting every question before sending it to a client. |
| Video editor | Extraction is useful, but video projects have practical details clients rarely mention. | Misunderstandings about duration, format, who supplies footage and music, and how many revisions are included. |
| App developer | The evidence-first approach is especially valuable for apps, where vague requirements turn into scope disputes later. | "Include all features" with no platform, login, payment or third-party details. |
| Small-agency freelancer | The biggest benefit is less back-and-forth with the client. | Losing track of which questions a later message already answered, especially on a phone. |

### Their priorities, and where the app stands

The five responses were consolidated into one priority list:

| Priority | Improvement | Why they want it | Status in the app |
|---|---|---|---|
| P0 | More relevant questions | Generic questions make the tool less useful | Questions are ranked by impact on the quote and worded per project type (website, app, logo, video) |
| P0 | Keep every point traceable to the source | It is why they would trust the tool | Built in: every Confirmed point is the client's own words at their exact place in the text; click-to-source both ways |
| P1 | Project-specific checklists | A logo, a video and an app need different things | One checklist per project type; creative and app wording improved 2026-12-06 |
| P1 | A good phone experience | Their client conversations happen on WhatsApp, on the phone | Works at 390 px with all five tabs visible; WhatsApp copy format; axe-clean. Not yet tested with them on their own phones (with those specific five; see §4 for n = 3 timed sessions incl. Android phone) |
| P1 | Better reply tracking | Client requirements change during the conversation | Reply tab shows "What changed" with Undo. Not yet tested with them (with those specific five; see §4 for n = 3 timed sessions incl. Android phone) |
| P2 | Questions worded so they can be sent as they are | Saves rewriting | One-line questions with a WhatsApp greeting; a Hinglish option |
| P2 | Important commercial points first | Budget and deadline decide whether to take the job | Budget weighs most; "Before you quote" flags open scope at the top of Review |

### What they agreed on
- **Vague scope is the main risk.** "All necessary features", "modern" and "premium" tell a freelancer nothing they can price.
- **Budget, deadline and size come first.** These decide whether to take the job at all.
- **Questions must fit the project and sound like a WhatsApp message.** A logo, a video and an app need different questions.
- **Every agreed point must trace back to the client's own words.** The web and app developers both named this as the reason to trust the tool.

### Each suggestion, checked against the app

| Freelancer | Suggestion | What the app does today | Verdict |
|---|---|---|---|
| Web developer | Ask about budget, deadline, number of pages and functionality first | Questions are ranked by their impact on the quote (budget 10, size 9, features 9, deadline 9); websites ask "How many pages do you need?" | Covered |
| Web developer | Show the exact client message behind every point | Every note quotes the client's words, sliced from the source text; clicking a note highlights the text and vice versa; "How checked" shows each check | Covered |
| Web developer | Make "agreed" clearly different from "merely mentioned" | Confirmed needs the client as speaker and the value inside the quote; hedged or vague points stay Unclear with a reason | Covered |
| Web developer | Flag vague scope like "all necessary features" without a wall of warnings | Before the fix, only the exact phrase "all features" was flagged; "all necessary features" passed unflagged (checked with `findLexiconHits`). Vague points appear as one note each, with one question, not as banners | **Gap, fixed 2026-12-06.** "All necessary features", "all the features", "all required features" and similar phrases are now flagged Unclear, exactly like "all features"; the website stays Confirmed. 13 new unit tests; eval numbers unchanged |
| Graphic designer | Ask about colours, references and audience for logos | The style question for creative work asks for "2–3 designs you like, and any brand colours or fonts"; audience is a checklist field | Covered (wording improved 2026-12-06) |
| Graphic designer | "Modern", "premium" and "attractive" mean different things to different clients | All three are flagged Unclear, for design style only, so "a modern logo" still confirms the logo | Covered |
| Graphic designer | Short, conversational questions with no repeats | One-line questions, one per field; the WhatsApp copy adds a greeting and "Rough answers are fine" | Covered |
| Video editor | Ask about duration, aspect ratio and platform | Creative size asks for length, size and format (e.g. "30-second 9:16 video or A4 poster"); platform asks "Where will it be posted?" | Covered (wording improved 2026-12-06) |
| Video editor | Ask who provides footage, script, voiceover and music | "Will you send the footage, script, music or brand files, or should I arrange them?"; the checklist covers music and licences | Covered, except that voiceover is not named |
| Video editor | Revision limits and delivery date in the checklist | Revision rounds ("How many rounds of changes should the price include?") and an exact deadline are checklist fields and questions | Covered |
| App developer | Android, iOS or cross-platform | "Should it be on iOS, Android or both?" | Covered |
| App developer | Login, payments, APIs and user roles | Apps ask "Do users need to log in, and should it take payments or connect to any other services?" | Covered, except that user roles are not asked separately |
| App developer | Separate must-have features from nice-to-haves | "Which features are a must-have?" | Covered |
| Agency freelancer | Handle informal English and Hinglish chats | Hinglish vague-term list and a Hinglish question toggle; pasted WhatsApp exports are detected automatically (F1 below) | Covered; the Hinglish wording was self-reviewed by the lead developer on 2026-12-07, with no independent or native-speaker review (F9) |
| Agency freelancer | Show which open questions a later reply answered, and what changed | Reply tab: "What changed", grouped by change (e.g. Missing → Confirmed) with the client's quotes, Undo and Undo all; answered points leave the question list | Covered; whether it is clear enough needs the timed sessions |
| Agency freelancer | Easy copying and sharing on a phone | All five Review tabs fit at 390 px (F2); WhatsApp, Email and Plain copy buttons | Covered; a native **Share…** button was added on 2026-12-07 (see the end of this page) |

### Outcome
- **15 of 16 suggestions are already covered.** Several are covered by the question-wording changes of 2026-12-06 (logos, videos, apps).
- **1 gap was found and fixed:** phrasing like "all necessary features" was not flagged as vague; now it is.
- **Smaller additions** (naming voiceover, asking about user roles) should be confirmed in timed sessions before anyone builds them. The third, a native share sheet, was built on 2026-12-07.
- **Next step:** the timed sessions in section 4 have started (3 run); the five freelancers above are still the natural participants to test their P1 points (phone use, reply tracking) on their own devices.

---

## 2. Expert usability review (AI-run)

**Date:** 2026-12-06. **Reviewer:** Claude Code, the AI assistant used to build the app, directed by the team. **This is an AI-run review, not user testing**, and it does not count toward any user-testing target. It is kept because it found real bugs, including one critical bug, that are now fixed and covered by tests.

**Method.** The reviewer walked through the core task (*paste a request, check the marks, copy the questions, paste the client's reply*) on the live site and on a local production build, at 1280 px and at 390 × 844. Inputs were the six built-in samples plus new invented requests: an app request with a hedged budget, a three-line WhatsApp chat between a client and a freelancer, and nonsense text. Each finding is rated on Nielsen's severity scale: 0 none · 1 cosmetic · 2 minor · 3 major · 4 critical.

**Known bias.** The reviewer also helped build the app, so it is likely to miss problems a newcomer would hit. That is why the timed sessions (section 4) still matter.

### Findings

| # | Finding | Heuristic | Severity | Status |
|---|---|---|---|---|
| F1 | **A pasted WhatsApp chat was read as plain text when "This is a chat log" was not ticked.** With `[05/12/26, 11:03:45] Karan: Sure, I can do it for ₹30,000`, the freelancer's ₹30,000 became **Budget: Confirmed** and the timestamp became **Deadline: Confirmed**, which is exactly what the product promises never to do. On a phone the checkbox sits below the Analyse button, so it is easy to miss. | Error prevention; match with the real world | **4** | **Fixed.** WhatsApp exports are detected and chat mode turns on by itself (until the user changes the box); a line by the Analyse button names the speaker treated as the client. Unit and e2e tests; the e2e test fails on the old build. |
| F2 | **On a 390 px phone the Review tab bar overflowed by 89 px and hid the Reply tab** (Improvement 3). Nothing showed that the bar scrolled. | Visibility of system status; recognition rather than recall | **3** | **Fixed.** The five tabs share the width. New e2e test. |
| F3 | **The paste screen jumped as web fonts loaded** (Lighthouse CLS 0.288 on desktop), moving the text box under the cursor. | Aesthetic and minimalist design (stability) | 2 | **Fixed.** First-paint fonts are preloaded: CLS 0. |
| F4 | `pnpm e2e` with default settings failed 14 tests on a laptop (dev-server compile timeouts), so a judge running it would see red. | Help users recover from errors (developer experience) | 2 | **Fixed.** 2 workers by default; the full suite passes. |
| F5 | Generic chats written as `Name: message` (no WhatsApp timestamp) are not detected automatically; the user must tick "This is a chat log". Detecting them would misread `Budget: 20k` as a speaker called "Budget". | Error prevention | 2 | Open, by design. The checkbox text names the format; the speaker picker appears once ticked. |
| F6 | "Before you quote" does not warn when the budget is only hedged ("around 50k?") and the size is missing; the budget question is still ranked first. | Help users recognise problems | 1 | **Fixed 2026-12-07.** A hedged budget now counts as unconfirmed, so "Before you quote" warns when it comes with a missing or unclear size. Test written first (it failed on the old rule); conflicts and a stated size still do not trigger it. |
| F7 | Trace labels such as "rule-detected · how checked" and "Layer 1 · source check" use builder vocabulary. | Match between system and the real world | 1 | **Fixed 2026-12-07.** Badges read "Found by a rule", "AI-found, verified" and "Checked by rules"; trace steps read "Source check", "Support check", "Context check"; the trust panel names what was wrong ("Not the client’s words · layer 1"). The layer numbers stay as a suffix for the docs. |
| F8 | On a throttled mobile profile the first screen blocked the main thread (TBT 2,310 ms), because the rules engine shipped to the browser for the offline fallback. | Flexibility and efficiency | 1 | **Mostly fixed 2026-12-07.** The engine now loads on demand; median mobile TBT 314 ms, but single mobile runs still vary (100–2,534 ms). See TESTING.md. |
| F9 | The Hinglish question templates have had no native-speaker or independent review. | Match with the real world | 2 | Partly addressed. Reviewed on 2026-12-07 by Shriram Baskaran, the lead developer, who also wrote the labels, so this is a self-review, not an independent or native-speaker review. Still open: an independent reviewer. |

### Checked and working
- **First 10 seconds:** the heading ("Mark up a client's request before you quote."), a live-marked example line and the three-status legend explain the product before any input. Samples run instantly.
- **Error states:** empty, too-short and over-long input give inline messages (with a Trim button); nonsense text gives "Nothing project-related found" and invents nothing; with the AI down, a usable rules-only result appears with a notice.
- **User control:** every note can be edited, dismissed or downgraded; edits are labelled; leaving Review with edits asks first; reply changes have Undo and Undo all.
- **Accessibility:** keyboard-only path, skip link, focus moves to each new screen's heading, live announcements; axe WCAG 2.2 AA clean in light and dark (e2e).

---

## 3. Internal team testing

Sharvesh SS tested the prototype the way a freelancer would. He pasted many unclear, real-world-style client messages (vague, incomplete and messy requests), checked that the points were marked sensibly, and checked that the site's features worked end to end. He passed the issues he found to the developer during the build. The runs were not timed, and the individual messages and results were not recorded, so this is qualitative testing only.

---

## 4. Timed user sessions

**Status:** 3 sessions run on 2026-12-07 on the live site (https://brief-ready-smoky.vercel.app), each with one of the invented prompts below. **n = 3 is below the 5+ target in the Round 1 plan**, even though every Round 1 threshold was met on these 3 runs. More sessions are still wanted. These sessions measure the two Round 1 targets that need real users: questions kept ≥ 70% and paste → copyable questions in under 30 s.

### How the sessions were timed

- **Where:** the live deployed site, https://brief-ready-smoky.vercel.app, in the participant's own browser (production build, real Gemini calls), not a local or replay build.
- **What was pasted:** one of the three invented request cards below, so no real client text was used. Each participant used a different card.
- **What was timed:** from the start of pasting the card to pressing a Copy button on the Questions tab (protocol step 4). That is human time and includes reading the marks; the app's own analysis is about 1.8–2.0 s of it.
- **How it was recorded:** BriefReady stores and logs nothing by design, so there is no automatic timing record or session trace to check. The times, the selected / edited / unticked counts and the comments in the table are the team's notes taken during each session.
- **What this does and does not show:** the cards are short and were written by the team, and each participant ran one card once. The times show the flow can be done quickly on a short request, not how long a long real request would take.

### Protocol

1. **Who:** freelancers, students doing paid gigs, or agency staff who reply to client requests. Aim for 5 or more.
2. **Setup:** they open https://brief-ready-smoky.vercel.app on their own phone or laptop. Give no tour.
3. **Request:** they type a request *they invent*, in the style they usually receive, or use a card below. Never a real client's message.
4. **Task (say only this):** "Paste the request, check what the tool marked, and copy the questions you would send to the client." Time from the start of pasting until they press a Copy button.
5. **Watch, don't help.** Note where they hesitate or ask "what does this mean?".
6. **Count** on the Questions tab before they copy: questions selected, edited, unticked.
7. **Ask:** "Would you send these questions unchanged?" (yes / with edits / no) and "What three things would you change?"
8. **Optional:** they paste a made-up client reply on the Reply tab and say whether "What changed" made sense.

Invented request cards:
- "hi need a logo + insta posts for my cafe launch, something aesthetic, budget 5-6k, by next week?"
- "We want a website for our coaching classes, 6-7 pages, students should be able to register. Like Unacademy but simple. Can you share a quote"
- "[10/12/26, 09:14:22] Riya: need an app for my salon booking / [10/12/26, 09:15:01] Riya: android first, ios later maybe / [10/12/26, 09:15:40] Riya: around 40k ok?" (one line per message)

### Results (all dated 2026-12-07, live site)

| # | Role | Device | Prompt | Paste → copied questions (s) | Selected / edited / unticked | Would send unchanged? | Improvements and hesitations |
|---|---|---|---|---|---|---|---|
| 1 | Student freelancer | Android phone | 1 (cafe logo + posts) | 8.4 | 7 / 1 / 0 | Yes, with 1 minor edit | "Aesthetic" should be flagged Unclear; creative size details (`30 seconds`, `1080 × 1920`, `9:16`, `MP4`) should not turn Unclear or overwrite each other in Reply |
| 2 | Freelancer | Laptop | 2 (coaching website) | 9.8 | 6 / 1 / 0 | With edits | Asked why Deadline stayed ticked after using Add answer; "I will provide the text, images, and logo" wrongly created Deliverable: Logo and cut Content short; duplicate "Budget — Budget:" label in Reply |
| 3 | Student | Laptop | 3 (salon app chat) | 10.1 | 7 / 0 / 0 | Yes | Confused why "android first" became Unclear in "android first, ios later maybe"; the "40k" budget question should acknowledge the stated "40k" instead of asking "what budget do you have in mind?" |

### What the 3 sessions show

| Round 1 target | Result on n = 3 | Caveat |
|---|---|---|
| Paste → copyable questions < 30 s | **Met:** median **9.8 s** (8.4–10.1 s) | n = 3; the prompts were short invented ones, so a long real request may take longer |
| Questions kept by users ≥ 70% | **Met:** **20 of 20** questions selected (100% kept), **18 of 20 (90%) unedited** (2 edited, 0 unticked) | n = 3, below the 5+ target |
| Would send unchanged | 2 yes (one with a minor edit), 1 "with edits", 0 no | Self-reported |

Every hesitation led to a concrete bug or wording problem, listed in [Changes made from feedback](#changes-made-from-feedback). None was a failure to understand the screens.

---

## Changes made from feedback

| Change | Prompted by | Where |
|---|---|---|
| WhatsApp exports switch chat mode on automatically; the paste screen names the speaker treated as the client | Expert review F1 | `core/text/segment.ts` `isWhatsAppChat`, `ui/BriefReadyApp.tsx`, `ui/PasteScreen.tsx`; DECISIONS.md |
| All five Review tabs fit on a 390 px phone, so Reply is visible | Expert review F2 | `ui/ReviewScreen.tsx`; DECISIONS.md |
| First-paint fonts are preloaded, so the page no longer shifts | Expert review F3 | `app/layout.tsx`; DECISIONS.md |
| e2e runs with 2 workers by default, so `pnpm e2e` passes on a laptop | Expert review F4 | `playwright.config.ts`; DECISIONS.md |
| "All necessary features", "all the features", "all required features" and similar phrases are flagged as vague, like "all features" | Freelancer feedback, web developer (section 1) | `core/lexicon/terms.ts`; `tests/core/vague-feature-scope.test.ts`; DECISIONS.md |
| Question wording fits logos, videos and apps (brand colours; footage, script and music; login and payments) | Team review of the question wording; the freelancers later asked for the same things (section 1) | `core/questions.ts`; DECISIONS.md |
| `"I will provide the text, images, and logo."` is one Content span, and "logo" inside it is no longer a Deliverable | Session 2 | `core/rules/extractors.ts` (`CONTENT_LIST`, `LIST_GAP`); `tests/core/feedback-2026-12-07.test.ts`; DECISIONS.md. On the held-out set the same fix removed a false Confirmed Deliverable "logo" in `h07-posters` (client provides the logo) |
| "Aesthetic" is a vague style word; explicit creative sizes (`30 seconds`, `1080 × 1920`, `9:16`, `MP4`, `A4`) are accepted as values and no longer overwrite one another in Reply | Session 1 | `core/lexicon/terms.ts`, `core/rules/parsers.ts` (`parseCreativeSpec`), `core/rules/layer2a.ts`, `core/ledger.ts` (`mergeReply`); tests; DECISIONS.md |
| A hedge or vague word no longer reaches across a comma, semicolon or dash ("android first, ios later maybe": android Confirmed, ios Unclear); a budget question quotes a stated amount and asks only for the exact figure and currency | Session 3 | `core/rules/layer3.ts` (`CLAUSE_BREAK`), `core/questions.ts`; tests; DECISIONS.md |
| Saving "Add answer" or "Edit" unticks that field's question, with a one-line note on the row; the note goes away when the user ticks it again. The item still never becomes Confirmed (DECISIONS #47) | Session 2 | `ui/use-ledger.ts`, `ui/QuestionsPanel.tsx`, `ui/ReviewScreen.tsx`; e2e test in `e2e/edits.spec.ts` |
| Reply rows print the value once ("Budget — ₹6,000 INR", not "Budget — Budget: ₹6,000 INR") | Session 2 | `core/display.ts` (`withoutFieldLabel`), `ui/ReplyPanel.tsx`; tests |

**Open, from feedback:** F5 (by design), F9 (independent Hinglish review); naming voiceover and asking about user roles (section 1), pending further timed sessions (only 3 have been run). The native share sheet asked for in section 1 was built 2026-12-07 (a **Share…** button on Questions and Brief, shown only where the browser offers one); no timed session has used it yet.
