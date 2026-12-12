# Second labeller: instructions

Thank you for helping. You will label 10 invented client requests. It takes about 45 minutes.
Please work **alone** and **do not open** `eval/held-out/*.json` (those hold the first labeller's answers; seeing them would make the agreement score meaningless).

## What to do

1. Open `eval/second-labels/sheet.json` (the project owner generates it with `pnpm eval:agreement -- --template`).
2. For each request, read `text`. If it is a chat (`"chat": true`), only the lines written by the `clientSpeaker` count as the client's words. The freelancer's lines never count.
3. For each of the 11 fields under `labels`, write exactly one of: `confirmed`, `unclear`, `missing`, `not_wanted`.
4. Add your name in a new top-level `"labeller"` field if you are happy to be credited.
5. Save the file as `eval/second-labels/filled.json` and send it back.

## The four categories

| Category | Use it when |
|---|---|
| `confirmed` | The client states it plainly, with a clear value ("5 pages", "by 20 Dec", "budget ₹25,000", "I will send the content"). |
| `unclear` | The client touches on it, but it is vague ("modern", "soon", "ASAP", "jaldi"), hedged ("around", "maybe"), relative ("next week"), missing a unit or currency ("20k"), or contradicts something else they said. If **any part** of the field is unclear, choose `unclear`. |
| `missing` | The client never says anything about it. |
| `not_wanted` | The client says they do **not** want it ("no login needed", "no blog") and says nothing positive about the field. |

If a field has both a clear part and a vague part (for example "a gallery and all the usual features"), choose `unclear`.
If a field has a clear requirement and a "not wanted" part, choose `confirmed`.

## The 11 fields

| Field | What it covers |
|---|---|
| `deliverable` | What is to be made (website, logo, app, video, ...) |
| `size` | How big: number of pages, screens, videos, posters, durations |
| `features` | What it must do or contain (booking form, gallery, payments, ...) |
| `content_provider` | Who supplies text, photos, logo, footage |
| `design_style` | Look and feel ("modern", "premium", "bright") |
| `references` | Example sites or designs the client likes |
| `deadline` | When it is needed |
| `budget` | What the client will pay |
| `revisions` | How many rounds of changes |
| `definition_of_done` | How the client will know it is finished or approved |
| `technical_setup` | Platform, hosting, tools, integrations, stack |

Do not worry about getting it "right" against any answer key: honest disagreement is what the score measures.
After the sheet is back, the owner runs `pnpm eval:agreement`.

## The 60-request benchmark (Round 3)

Two people label **all 60 requests** (dev + held-out + `eval/pool`), each alone. The authors' own
labels are not used for this number.

1. Each person makes their own blank sheet:
   `pnpm eval:agreement -- --template --set benchmark --labeller <YourName>`
   → `eval/second-labels/benchmark-<YourName>.json`
2. Fill in every field of every request with one category (the same rules as above). Don't open
   `eval/dev`, `eval/held-out` or the other person's sheet, and don't discuss requests until both
   are done.
3. When both sheets are complete:
   `pnpm eval:agreement -- --pair eval/second-labels/benchmark-A.json eval/second-labels/benchmark-B.json`
   → `eval/agreement.benchmark.json` with Cohen's kappa, n and the 0.85 target. A blank or unknown
   cell anywhere, or the same name on both sheets, stops the script with no number.
