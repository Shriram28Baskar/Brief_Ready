# Demo video: script and shot list (about 2 minutes)

Record on the live site, https://brief-ready-smoky.vercel.app, in a fresh browser window (light mode, 1920 × 1080, zoom 110% so text is readable). Use only the built-in samples and invented text. Never paste a real client's message.

Read the numbers off the `/evidence` page when you record; do not rely on this file, because the page is generated from the latest eval run.

| Time | Screen | Say (short, plain) | Shows |
|---|---|---|---|
| 0:00–0:10 | Paste screen | "Freelancers get vague client messages and either guess or ask 'can you share more details?'. BriefReady marks what the client actually said. Every line in the brief is the client's own words, or it says To be confirmed." | The promise, in one sentence |
| 0:10–0:30 | Click **Vague website**. Review opens: 1 Confirmed · 2 Unclear · 8 Missing. Click the highlighted "modern" in the request, then its note, then the note's **How checked**. | "One sentence. Website is confirmed. 'Modern' and 'quickly' are flagged as unclear, and everything the client never mentioned is Missing. Click any note and it jumps to the exact words; open How checked and you see each check it passed." | Click-to-source both ways; verified quotes (improvement 1) |
| 0:30–0:55 | Back to Paste. Click **Injection attempt**. Point at the banner under "Before you quote": "2 suggestions were blocked…". Click **See what was blocked**: the trust panel. | "Here the freelancer quoted ₹80,000 and a line tries to inject a ₹5,00,000 budget. Neither became a requirement. The trust panel shows what was thrown out and why: said by the freelancer, and an instruction aimed at the tool. The AI can only point at words; code decides." | Trust banner and panel; the no-invention guarantee |
| 0:55–1:10 | **Brief** tab: show To be confirmed lines and the draft stamp. Edit one line; it shows "Edited by you". | "The brief is built only from confirmed client words. Everything else says To be confirmed. If I add my own text, it is labelled as mine." | Confirmed-only brief |
| 1:10–1:25 | **Questions** tab: P1 questions first. Toggle **Hinglish**, then **Copy message** (on a phone, show **Share…**). | "It ranks the questions that move my quote first, in English or Hinglish, ready to send as a WhatsApp message." | Impact-ranked checklist (improvement 2) |
| 1:25–1:50 | **Reply** tab. Paste: `5 pages, content I will send, need it by 20 Dec, budget ₹25,000`. Press Update: the "What changed" list. Undo one change. | "When the client replies, I paste the answer. Missing becomes Confirmed with the client's quote, 'modern' stays Unclear, and every change has an Undo." | Client-reply re-run (improvement 3) |
| 1:50–2:05 | Footer **Simulate AI down**, analyse any sample: still a result. Then open **How we know it works** and scroll to "Why not just ask an AI chat?". | "It works with the AI down. And we measured it: the same model asked for a brief with no checks stated vague wishes as plain facts in 18 of 24 cases even when told not to; BriefReady, 1 of 24." | Reliability; the measured comparison |

## Notes

- If you run over, cut the Brief edit (0:55–1:10) first, then the AI-down line.
- Say "on our 26 requests" when you quote the comparison, and do not say the AI "invents" things: it did not invent numbers or pages in our data; the failures are vague wishes stated as facts, reworded quotes, and (with the plain prompt) a followed injection.
- Check before recording: the production deploy is READY, the sample buttons work, and the Injection attempt sample shows "2 suggestions were blocked".
- Captions: add them. Many judges watch muted.
