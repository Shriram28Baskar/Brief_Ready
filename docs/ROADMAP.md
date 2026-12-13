# Known limitations and roadmap

What BriefReady does not do yet, what we plan next and why, and what we will not do. Status of every Round 3 commitment: [round3/CHANGES_ROUND3.md](round3/CHANGES_ROUND3.md).

---

## Known limitations

### What the product can and cannot claim

- **Matching proves the words exist and were said by the client, not that our reading of them is right.** A Confirmed point is the client's exact words; the field it was filed under is still an interpretation.
- **Hinglish and code-mixed text.** The lexicon has 242 terms (100 Hinglish/Devanagari), but the Hinglish list has **no native-speaker review** yet, and sarcasm or unusual spellings may be missed.
- **Checklists are per project type** (website, mobile app, web app, dashboard/data, video/design, other). A bundled request gets every type's checklist, but a kind of work outside these types gets only the general one.
- **Dates are read day/month** (Indian order). US month/day is not supported.
- **Names are not masked** before text is sent to the AI (phone numbers, emails and links are).

### Measurement

- **Small samples.** Held-out set: 10 requests; bundled requests: 3; timed user sessions: 3. Every number says its *n*.
- **Labels are the team's own,** with no independent second labeller yet; the held-out set is partly tuned (two words added after reading one case, declared in [DECISIONS.md](DECISIONS.md)).
- **No real-phone timing.** Speed on a phone is measured with Chrome CPU throttling on a laptop, which is a proxy.
- **No real iPhone/Safari test.** The Safari engine (WebKit) was tested in Playwright, which found and fixed one bug, but not real Safari on an iPhone.
- **No long-term use by real freelancers** on real client messages, and no measure yet of how often clients answer the questions in one round.

### Operations

- **Free-tier AI.** Production uses Gemini's free tier, whose terms let Google use the content; it is for users 18+ and not for the EEA, UK or Switzerland. The zero-retention route is built but not switched on.
- **The rate limit is in memory**, so it is approximate across serverless instances.
- **Voice notes need a one-time ~77 MB download** and support English and Hindi only.
- **"Share to BriefReady" from the Android share sheet is not shipped.** It is built on a branch and waits for a check on a real Android phone ([DECISIONS.md](DECISIONS.md)).
- **Work is saved per browser.** There is no sync across devices; a session can be moved as a file.

---

## Roadmap

Effort is for one developer with the current codebase. Each item says what it depends on and why it is worth doing.

### Now: days, mostly needing people rather than code

| Item | Why | Depends on | Effort |
|---|---|---|---|
| Switch production to the **zero-retention AI route** (`AI_PROVIDER=gateway`) | Removes the free-tier data terms, the biggest privacy gap | Gateway credits; the owner sets three environment variables | Hours (code is done and tested) |
| **Native-speaker review** of the Hinglish list (`pnpm review:hinglish`) | Hinglish is a core promise and is currently self-reviewed | A native speaker who did not write the list | 1 day |
| **Two independent labellers** for the 60-request benchmark (`pnpm eval:agreement`) | Turns our accuracy numbers from self-reported into checked; gives Cohen's kappa | Two people | 1–2 days |
| **Timing on a real mid-range Android phone and an iPhone** | The < 30 s target is only measured on a laptop proxy | Two phones | Hours |
| **Merge "Share to BriefReady"** after the Android check | Lets freelancers send a WhatsApp message straight into the app | The phone check above | Hours |
| **Timed sessions with ≥ 12 freelancers** on their own requests and phones | Three sessions are too few to claim usability | Recruiting | 1 week |

### Next: 1–3 months

| Item | Why | Depends on |
|---|---|---|
| **More code-mixed languages** (Tamil/Tanglish first), each with a native review | Many freelancers outside Hindi-speaking regions work in code-mixed English | Native reviewers; new lexicon and question templates |
| **Custom checklists per freelancer or agency** | A logo designer and an app agency need different Missing items | A small settings screen; checklists already live in `src/core/checklists/` |
| **Quote or proposal export from the agreed scope** | The agreed scope is the input to a quote; today the user copies it by hand | The Sign-Off data model (`src/core/signoff.ts`) |
| **US date order setting** | Needed for clients outside India | A setting passed to the date parser |
| **Platform rate limiting** instead of in-memory | Exact limits under load | A platform feature (no database added) |

### Later: 3–12 months

| Item | Why | Depends on |
|---|---|---|
| **Optional, end-to-end encrypted sync** across a user's devices | Freelancers switch between phone and laptop | Opt-in only; the server must never be able to read content |
| **A paid tier** that funds AI capacity | Pays for zero-retention AI for everyone | The Gateway route above |
| **The verification engine as a library or API** for freelance platforms | `src/core` is already framework-free and tested on its own | Packaging, versioning and docs |

### What we will not do

- **Send messages to clients automatically.** The user always copies and sends.
- **Require accounts,** or store client text on our servers.
- **Let the AI write brief text, decide who spoke or set a status.** That is the product's core guarantee.
- **Hide a number's sample size** or claim results on data we have not measured.
