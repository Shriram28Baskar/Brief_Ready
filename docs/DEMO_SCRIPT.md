# Demo video: Round 3 script and shot list (about 3 minutes)

> **Optional.** The Round 3 submission asks for no video, slides or presentation; the [final product PDF](round3/BriefReady-Round3.pdf) carries the story. This script is kept for a live demo or a walkthrough if one is asked for.

Record on the live site, https://brief-ready-smoky.vercel.app, in a fresh browser window (light mode, 1920 × 1080, zoom 110% so text is readable). Use only the built-in samples and invented text. **Never paste, photograph or record a real client's message.**

Read the numbers off the `/evidence` page when you record; do not rely on this file, because the page is generated from the latest eval run.

**Prepare before recording:** a phone (or a second browser window sized to a phone) to open the client link; an invented chat screenshot with **both sides** of the chat (for example, a WhatsApp-style picture of Priya: "need a 5 page site for my salon", you: "budget?", Priya: "20k"); the Client / Me split needs bubbles on both sides. The first voice note downloads a ~77 MB model, so show the screenshot path in the video, not voice.

| Time | Screen | Say (short, plain) | Shows |
|---|---|---|---|
| 0:00–0:10 | Paste screen | "Freelancers get vague client messages and either guess or ask 'can you share more details?'. BriefReady marks what the client actually said. Every line in the brief is the client's own words, or it says To be confirmed." | The promise |
| 0:10–0:30 | Click **Vague website**. Review: 1 Confirmed · 2 Unclear · 8 Missing. Click the highlighted "modern", then its note's **How checked**. | "Website is confirmed. 'Modern' and 'quickly' are unclear, and everything the client never mentioned is Missing. Click any note and it jumps to the exact words; How checked shows each check it passed." | The core workflow |
| 0:30–0:45 | **Start over** → **Injection attempt** → **See what was blocked**. | "The freelancer quoted ₹80,000 and a line tries to inject a ₹5,00,000 budget. Neither became a requirement, and the trust panel says why. The AI can only point at words; code decides." | Trust panel |
| 0:45–1:10 | **Improvement 1.** Start over → **Read a screenshot** → pick the invented chat picture. The card says *Transcribed — verify wording* and splits Client / Me lines. Tick **I checked the wording** → **Analyse**. | "Real requests arrive as screenshots and voice notes. They are read on this phone, nothing is uploaded, and I must check the wording before it counts. A point from the picture keeps that tag all the way into the brief." | Privacy-safe intake |
| 1:10–1:20 | **Improvement 3.** Start over, type: `Need a 5 page website for my bakery and a logo, by 20 Dec.` → **Analyse**. Point at **Also in this request**. | "One message, two deliverables: each gets its own checklist, so the logo's questions are not lost." | Bundled requests |
| 1:20–1:50 | **Improvement 2.** **Questions** → **Copy client link** → open it on the phone → answer two questions → **Copy reply** → back on the laptop, **Reply** tab → paste → **Update**. Show the "answered 2 of …" notice and the **Timeline**. | "Instead of a long chat, the client gets a link with no login. Nothing is stored on a server; the questions travel inside the link. Their answers come back as text, and the timeline shows what each message changed." | Client link and timeline |
| 1:50–2:25 | **Brief** → **Ask the client to confirm** → **Paste their reply** → `haan theek hai, go ahead` → **Update**: the scope is agreed. Then paste `Also need a logo, same price na?` → **Update**: a change request with a polite reply. **Save Sign-Off as PDF**. | "When the client says yes, even in Hinglish, the scope is locked. A later 'can you also…' becomes a change request, not silent scope creep, and the Sign-Off records what was agreed with a lock code." | Agreement, change requests, Sign-Off |
| 2:25–2:40 | Reload the page: **Resume**. Then footer **Simulate AI down**, analyse any sample: still a result. | "Work is saved on this device only, so a reload loses nothing. And if the AI is down, the same checks run on rules alone." | Reliability |
| 2:40–2:55 | Open **How we know it works** and scroll to "Why not just ask an AI chat?". | "We measured it: the same model asked for a brief with no checks stated vague wishes as plain facts in 18 of 24 cases even when told not to; BriefReady, 1 of 24, on our 26 test requests." | The measured comparison |

## Notes

- If you run over, cut the bundled-request shot (1:10–1:20) first, then the trust panel (0:30–0:45); the README and the Round 3 report cover both.
- Say "on our 26 requests" when you quote the comparison, and do not say the AI "invents" things: it did not invent numbers or pages in our data; the failures are vague wishes stated as facts, reworded quotes, and (with the plain prompt) a followed injection.
- Do not claim what is not measured: phone speed is a laptop proxy, the Hinglish list has no native review yet, and the zero-retention AI route is built but not switched on ([ROADMAP.md](ROADMAP.md)).
- Check before recording: the production deploy is READY, the sample buttons work, and the Injection attempt sample shows "2 suggestions were blocked".
- Captions: add them. Many judges watch muted.
