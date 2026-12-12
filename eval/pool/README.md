# Benchmark pool (unlabelled)

29 request texts that, with the 21 dev and 10 held-out requests, make the **60-request benchmark**
promised in the Round 2 submission (§12, improvement 3).

- **Written with Claude Code** (12 Dec 2026), invented: no real client text. Phone numbers are masked
  placeholders. Mix: websites, apps, design, video, writing, dashboards; 5 bundled requests;
  Hinglish (Latin and Devanagari); WhatsApp and "Name: message" chats; emails with signatures; vague,
  hedged, negated, conflicting and injection cases.
- **No labels here, on purpose.** Labels come only from two people, each working alone on a blank
  sheet (`pnpm eval:agreement -- --template --set benchmark --labeller <name>`), then
  `pnpm eval:agreement -- --pair <sheetA> <sheetB>` reports Cohen's kappa with n. Neither the AI nor
  the authors' earlier labels are used. Until two people fill the sheets, no agreement number is
  claimed.
