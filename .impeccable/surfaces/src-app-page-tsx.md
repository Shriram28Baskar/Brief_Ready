---
version: 1
slug: "src-app-page-tsx"
primary_target: "src/app/page.tsx"
related_targets: ["src/ui/BriefReadyApp.tsx"]
---

Scope: the single-page app (Paste → Review; Brief, Questions and Reply tabs join in Phase 4). Mode: Operate.
Audience and job: Indian freelancers checking a client's request before quoting, often on a phone; secondary: judges in a two-minute demo.
Constraints: spec §4.2 annotated-document direction is pinned (warm paper, serif headings, mono quotes, marker highlights, margin notes); §4.3 accessibility overrides styling; status is never colour alone.

## Direction contract

THESIS: The client's request is marked like a teacher-corrected answer sheet: every point gets a pen mark in a ruled margin, and the tally is boxed at the top. It refuses the category default of a white split view with coloured badge cards.

OWN-WORLD: Answer-booklet navy ink shell (top bar, primary buttons) over warm sheet paper; blue feint rules and one red margin rule; correction-red only for the tally and margin rule; status inks green (tick), amber (question mark), slate (circled blank). Display serif with Devanagari, humanist sans for UI, typewriter mono for the client's words. Authored SVG pen marks, circled item numbers, no badges-as-pills.

STORY: The user pastes a message onto the sheet, analyses it, sees at once how many points are confirmed, unclear or missing, clicks any mark or highlight to jump between the client's words and the note, and knows what to ask next.

FIRST VIEWPORT: Review: navy bar (brand, project type, Edit request, Start over). Under it, left 55%: the tally box (red pen, ✓ ? ○ counts) then the ruled sheet with the request, marker highlights, and gutter marks aligned to each line; Not-mentioned items as circled blanks under the sheet. Right 45%: margin notes grouped Unclear, Missing, Confirmed. Paste: headline with one live-marked example line, the ruled sheet textarea left, settings and Analyse right.

FORM: Marked Answer Sheet, position 1 on my ordered list (chosen by the user as Impeccable's pick over assigned position 7). seed:647be5397f747634
Signature interaction: gutter marks drawn in pen order on load, each clickable to its note; highlights and notes link both ways.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
