---
name: BriefReady
description: A client's request marked like a teacher-corrected answer sheet, so every point is Confirmed, Unclear or Missing at a glance.
colors:
  shell: "#22304a"
  shell-ink: "#f5f0e4"
  shell-muted: "#c3cad8"
  pen: "#b0302a"
  stamp: "#22304a"
  ok-ink: "#1a5e33"
  ok-mark: "#cfe8c6"
  ok-line: "#23703f"
  warn-ink: "#7f4700"
  warn-mark: "#f8dc8a"
  warn-line: "#a45d00"
  miss-ink: "#304c66"
  miss-bg: "#e4eaf1"
  miss-line: "#6c859c"
  desk: "#e4d8bd"
  sheet: "#fcf9f2"
  sheet-edge: "#d3c5a5"
  rule-feint: "#d3dcea"
  quote-bg: "#f1eadb"
  ink: "#1d2437"
  ink-muted: "#4b5266"
typography:
  display:
    fontFamily: "Tiro Devanagari Hindi, Nirmala UI, Noto Serif Devanagari, Georgia, serif"
    fontSize: "3.4rem"
    fontWeight: 400
    lineHeight: 1.08
    letterSpacing: "-0.005em"
  headline:
    fontFamily: "Tiro Devanagari Hindi, Nirmala UI, Noto Serif Devanagari, Georgia, serif"
    fontSize: "2.6rem"
    fontWeight: 400
    lineHeight: 1.25
    letterSpacing: "-0.005em"
  title:
    fontFamily: "Tiro Devanagari Hindi, Nirmala UI, Noto Serif Devanagari, Georgia, serif"
    fontSize: "1.6rem"
    fontWeight: 400
    lineHeight: 1.25
    letterSpacing: "-0.005em"
  note-title:
    fontFamily: "Tiro Devanagari Hindi, Nirmala UI, Noto Serif Devanagari, Georgia, serif"
    fontSize: "1.25rem"
    fontWeight: 400
    lineHeight: 1.375
  tally-numeral:
    fontFamily: "Tiro Devanagari Hindi, Nirmala UI, Noto Serif Devanagari, Georgia, serif"
    fontSize: "1.9rem"
    fontWeight: 400
    lineHeight: 1
  button:
    fontFamily: "Tiro Devanagari Hindi, Nirmala UI, Noto Serif Devanagari, Georgia, serif"
    fontSize: "1.35rem"
    fontWeight: 400
  stamp:
    fontFamily: "Tiro Devanagari Hindi, Nirmala UI, Noto Serif Devanagari, Georgia, serif"
    fontSize: "1.05rem"
    fontWeight: 400
    lineHeight: 1.6
  body:
    fontFamily: "Mukta, Nirmala UI, Noto Sans Devanagari, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.55
    fontFeature: "tnum"
  label:
    fontFamily: "Mukta, Nirmala UI, Noto Sans Devanagari, system-ui, sans-serif"
    fontSize: "0.95rem"
    fontWeight: 600
  sheet:
    fontFamily: "Courier Prime, Nirmala UI, Noto Sans Devanagari, ui-monospace, monospace"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: "2.25rem"
  quote:
    fontFamily: "Courier Prime, Nirmala UI, Noto Sans Devanagari, ui-monospace, monospace"
    fontSize: "0.95rem"
    fontWeight: 400
    lineHeight: 1.625
rounded:
  sm: "2px"
  focus: "4px"
  md: "6px"
  lg: "8px"
  full: "9999px"
spacing:
  sheet-line: "2.25rem"
  gutter: "3.25rem"
  gutter-wide: "4.75rem"
  mark-step: "0.95rem"
  mark-step-wide: "1.4rem"
  page-x: "16px"
  page-x-wide: "32px"
  note-pad: "14px 16px"
  note-pad-wide: "14px 20px"
  sheet-head: "12px 20px"
  touch: "44px"
components:
  button-primary:
    backgroundColor: "{colors.shell}"
    textColor: "{colors.shell-ink}"
    typography: "{typography.button}"
    rounded: "{rounded.lg}"
    padding: "0 32px"
    height: "48px"
  button-shell-ghost:
    textColor: "{colors.shell-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "0 12px"
    height: "44px"
  button-shell-outline:
    textColor: "{colors.shell-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "0 12px"
    height: "44px"
  button-locate:
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "0 8px"
    height: "44px"
  chip-type:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "0 14px"
    height: "44px"
  chip-type-selected:
    backgroundColor: "{colors.shell}"
    textColor: "{colors.shell-ink}"
    rounded: "{rounded.md}"
    padding: "0 14px"
    height: "44px"
  chip-missing:
    backgroundColor: "{colors.miss-bg}"
    textColor: "{colors.miss-ink}"
    rounded: "{rounded.full}"
    padding: "0 14px"
    height: "44px"
  button-copy:
    backgroundColor: "{colors.shell}"
    textColor: "{colors.shell-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.lg}"
    padding: "0 16px"
    height: "44px"
  button-save:
    backgroundColor: "{colors.shell}"
    textColor: "{colors.shell-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "0 16px"
    height: "44px"
  button-cancel:
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "0 16px"
    height: "44px"
  note-action:
    textColor: "{colors.ink-muted}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "0 8px"
    height: "44px"
  segmented:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "0 12px"
    height: "44px"
  segmented-selected:
    backgroundColor: "{colors.stamp}"
    textColor: "{colors.sheet}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "0 12px"
    height: "44px"
  stamp:
    textColor: "{colors.stamp}"
    typography: "{typography.stamp}"
    rounded: "{rounded.sm}"
    padding: "0.2rem 0.75rem"
  tab:
    textColor: "{colors.ink-muted}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "0 16px"
    height: "48px"
  tab-selected:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "0 16px"
    height: "48px"
  sheet-panel:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
  margin-note:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    padding: "{spacing.note-pad}"
  margin-note-missing:
    backgroundColor: "{colors.miss-bg}"
    textColor: "{colors.ink}"
    padding: "{spacing.note-pad}"
  quote-block:
    backgroundColor: "{colors.quote-bg}"
    textColor: "{colors.ink}"
    typography: "{typography.quote}"
    rounded: "{rounded.md}"
    padding: "8px 12px"
  tally:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.pen}"
    typography: "{typography.tally-numeral}"
    rounded: "{rounded.sm}"
  item-number:
    textColor: "{colors.ink-muted}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    size: "28px"
  select:
    backgroundColor: "{colors.desk}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "0 12px"
    height: "44px"
  top-bar:
    backgroundColor: "{colors.shell}"
    textColor: "{colors.shell-ink}"
    height: "64px"
---

# Design System: BriefReady

## Overview

**Creative North Star: "The Marked Answer Sheet"**

BriefReady refines the spec's annotated-document direction (warm paper, serif headings, mono quotes, marker highlights, margin notes) into one concrete object: an exam answer sheet that a teacher has just marked. The client's request sits on a ruled sheet in typewriter mono, with blue feint lines and a single red margin rule. Every point the client made gets a pen mark in that margin, the value itself is struck with a felt-tip highlighter, and the examiner's total is boxed in red at the top. The notes beside the sheet are margin notes, read in the order the user must act: doubts first, then gaps, then facts.

The shell around the sheet is answer-booklet navy (top bar, primary and copy buttons, selected chips); everything else is paper on a tan desk. The Brief is the fair copy of that marked sheet, rubber-stamped in navy as a draft; the Questions tab is a question paper the user ticks before sending; whatever the user writes in is in pencil. Density is calm and reading-first: one sheet line is 2.25rem, body text is 17px, and every control is at least 44px tall because the primary user is on a 390px phone. The world rejects the category default of a white split view with coloured badge cards, and the purple-gradient or glass AI-SaaS look the spec names.

Status is the whole product, so it is triple-coded everywhere it appears: a hand-drawn pen mark shape, the status word in text, and an ink colour. Colour is never the only carrier. Accessibility (spec §4.3, WCAG 2.2 AA) overrides any styling rule in this file.

**Key Characteristics:**
- Ruled sheet with blue feint lines and one red margin rule is the signature surface.
- Authored SVG pen marks (tick, question mark, circled blank) at one stroke weight with round caps.
- Navy shell, warm paper, tan desk; correction red held to a tiny set of jobs, and a navy rubber stamp for the draft.
- Three voices on the page: the client in typewriter, the examiner in serif and sans, the user in pencil.
- Serif display (Tiro Devanagari Hindi), humanist sans UI (Mukta), typewriter mono for the client's words (Courier Prime); all self-hosted, all Devanagari-aware.
- One choreographed motion: the pen-draw of marks on load, switched off under reduced motion.

## Colors

A warm paper-and-navy palette with three status inks and one red pen; hex values in the frontmatter are the light theme and are normative.

### Primary
- **Answer-Booklet Navy** (shell): the top bar, the Analyse button, the selected project-type chip and the chat checkbox accent. It frames the sheet; it never marks content. In dark mode, primary `shell` buttons carry a subtle `shell-edge` hairline border (`rgb(169 178 196 / 0.34)`) so they separate clearly from dark paper sheets.
- **Booklet Cream** (shell-ink) and **Booklet Haze** (shell-muted): text and hairline outline on navy.
- **Stamp Navy** (stamp): the rubber-stamp ink. It draws the Brief's "Draft — not agreed scope" stamp (2px border and text), fills the selected option of a segmented control (with sheet-paper text), and is the question checkbox accent. In light it matches the shell; in dark it lifts to a pale navy so the stamp reads on dark paper. It is navy on purpose: a draft stamp is not a correction, so it is never red.

### Secondary
- **Correction Red** (pen): the tally box border, tally numerals and dividers; the margin rule on every ruled sheet; focus rings and the text caret. Nothing else should be red by design.

### Tertiary (status inks)
- **Tick Green**: ok-ink for the tick mark and the word "Confirmed"; ok-mark is the highlighter fill; ok-line is the solid underline under a Confirmed highlight.
- **Query Amber**: warn-ink for the question mark and the word "Unclear"; warn-mark is the highlighter fill (also text selection and the notice band at 35%); warn-line is the wavy underline.
- **Blank Slate**: miss-ink for the circled blank and the word "Missing"; miss-bg fills Missing pills and the Missing note group; miss-line is their dashed outline. Missing has no highlight because there is nothing in the text to highlight.

### Neutral
- **Desk Tan** (desk): the page behind the sheets, the footer and the sticky tab strip.
- **Sheet Paper** (sheet): every sheet, note group, chip and tally box.
- **Sheet Edge** (sheet-edge): 1px borders and dividers on sheets.
- **Feint Blue** (rule-feint): the repeating ruled lines, 1px, every 2.25rem.
- **Quote Paper** (quote-bg): quote blocks, the input-error band, hover fill on sample rows, note actions, segmented options and quiet buttons, and the focused note.
- **Examiner Ink** (ink) and **Pencil Grey** (ink-muted): body text and secondary text.

Dark mode (the OS `prefers-color-scheme` by default; the top-bar Light/Dark toggle overrides it and is remembered on this device) keeps every role and swaps values: desk #14161b, sheet #1c2029, sheet-edge #2c3240, rule-feint #283041, ink #ece6da, ink-muted #b2b7c4, shell #1d2c4c, shell-ink #ece6da, shell-muted #a9b2c4, pen #ef7a6f, stamp #a9bbdc, ok-ink #97dba8, ok-mark #2b4a33, ok-line #7fcf93, warn-ink #f3c46a, warn-mark #574219, warn-line #e5b04f, miss-ink #b0c6da, miss-bg #212833, miss-line #6e8499, quote-bg #232733.

### Named Rules
**The Red Pen Rule.** Correction red marks only the tally, the margin rule and focus (focus ring and caret). It is never a fill, a button colour, an error colour, a stamp or a status colour. Errors are written in ink on quote paper with the note icon.

**The Three Inks Rule.** Each status owns one hue family (green, amber, slate) used for its mark, its word and its highlight. Never borrow a status ink for decoration, and never show a status by colour without its mark shape and word.

## Typography

**Display Font:** Tiro Devanagari Hindi (with Nirmala UI, Noto Serif Devanagari, Georgia)
**Body Font:** Mukta (with Nirmala UI, Noto Sans Devanagari, system-ui)
**Label/Mono Font:** Courier Prime (with Nirmala UI, Noto Sans Devanagari, ui-monospace)

**Character:** A book serif with Devanagari for everything the examiner writes, a humanist sans for the instructions on the paper, and a typewriter face for the client's own words, so the source text always reads as a different voice from the app.

### Hierarchy
- **Display** (400, 2.5rem mobile to 3.4rem from 640px, 1.08): the Paste screen headline only, max 22ch.
- **Headline** (400, 2.1rem to 2.6rem, 1.25): the Review heading ("Website request").
- **Title** (400, 1.35rem to 1.6rem, 1.25): note-group headings with their mark; sheet headers and aside headings sit at 1.5rem.
- **Note title** (400, 1.25rem, 1.375): each margin note's display line.
- **Tally numeral** (400, 1.9rem, 1): the counts in the tally box, in red.
- **Body** (400, 1.0625rem, 1.55, tabular numerals): all UI prose, max 68 to 70ch.
- **Label** (600, 0.95rem): status words, meta lines, item numbers, counts under inputs, segmented options (500, 600 when selected).
- **Stamp** (Tiro 400, 1.05rem, 1.6): the draft stamp on the Brief only.
- **Sheet** (Courier Prime 400, 1.0625rem, line-height locked to the 2.25rem sheet line): the client's text and the request textarea.
- **Quote** (Courier Prime 400, 0.95rem, 1.625): quote blocks inside notes; the value inside is bold and highlighted.

### Named Rules
**The Two Voices Rule.** The client's words are always mono, everything BriefReady writes is serif or sans. Never set app copy in Courier Prime except short technical tags (sample previews, the engine label).

**The Serif Weight Rule.** Headings use Tiro at weight 400 only, with -0.005em tracking and balanced wrapping. Emphasis comes from size and the serif, not from bolding it.

**The Pencil Rule.** The user's own words are written in pencil: the pencil icon, a semibold Pencil Grey label ("Edited by you:", "Added by you:", or "(Added by you)" on the Brief) and the words in body sans with a dotted Pencil Grey underline. They are never set in the client's typewriter mono and a pencil line never carries a tick or any status mark.

## Layout

A centred container of 90rem with 16px side padding (32px from 640px). The Paste screen is a two-column form from 1024px (sheet left, 23rem settings aside right, 48px gutter); the Review screen is two columns from 1024px at 1.2fr to 1fr (sheet left and sticky, margin notes right, 40px gap). The right column opens with a sticky Review | Brief | Questions tab strip on the desk. Below 1024px the screen becomes one strip of Original | Review | Brief | Questions tabs that scrolls sideways when it does not fit, and the tally moves up beside the heading. The page keeps a 4.5rem scroll padding at the top so a jumped-to or focused target always lands clear of the sticky strip.

The sheet's vertical rhythm is the 2.25rem sheet line: text line-height, ruled lines and gutter marks all share it, and the textarea's minimum height is eight sheet lines. The margin gutter is 3.25rem on phones and 4.75rem from 640px, wide enough for three 24px marks side by side (mark step 0.95rem, then 1.4rem); marks on the same line stack sideways in pen order. Sheet headers pad 12px by 20px (24px wide); margin notes pad 14px by 16px (20px wide); groups of notes sit 32px apart.

### Named Rules
**The Sheet Line Rule.** Anything set on a ruled sheet sits on the 2.25rem line. Do not change the mono size or line-height of sheet text without moving the rules with it.

**The 44px Rule.** Every interactive target is at least 44px tall (the primary button 48px, note rows and sample rows 56px).

## Elevation & Depth

Depth is paper on a desk, nothing more. Sheets and the primary button carry one soft two-layer paper shadow; everything inside a sheet is flat and separated by 1px sheet-edge dividers. The Missing group is deliberately unshadowed and dashed: it is a gap on the page, not a sheet. The Dismissed disclosure and the clipboard fallback are bordered but unshadowed too.

### Shadow Vocabulary
- **Sheet shadow** (`box-shadow: 0 1px 1px rgb(60 45 20 / 0.06), 0 8px 24px -12px rgb(60 45 20 / 0.28)`; dark `0 1px 1px rgb(0 0 0 / 0.3), 0 10px 28px -12px rgb(0 0 0 / 0.6)`): the request sheet, the Confirmed and Unclear note groups, the Brief, checklist, question and message sheets, the Analyse and Copy buttons.

### Named Rules
**The One Paper Shadow Rule.** There is one shadow and it means "a sheet of paper". No hover lifts, no glows, no hard offset shadows.

## Shapes

Gently rounded paper corners (8px) on sheets, note groups and the primary button; 6px on buttons, chips, quote blocks and selects; 2px on the tally box, which is also tilted -0.6deg like a hand-drawn box. The draft stamp has the same 2px corners, a 2px Stamp Navy border and a steeper -1.2deg tilt, so it reads as pressed on rather than drawn. Full pills are reserved for Missing items, the circled item numbers and gutter mark hit areas, echoing the circled blank. Borders are 1px sheet-edge on paper, 1.5px dashed miss-line for Missing, 1.5px dashed Pencil Grey for fill-in blanks and open checklist boxes, 2px red for the tally.

### Named Rules
**The Circled Number Rule.** A circled number (28px ring, 1.5px Pencil Grey) always means an item, and only items are circled. Questions are numbered with a serif ink numeral and a full stop ("1."), counted in the order they will be sent, and a left-out question shows an en dash instead. Pen marks are 24-unit SVGs with a 2.4 stroke, round caps and joins, no fill.

## Components

### Buttons
- **Shape:** 8px for the primary, 6px for everything else.
- **Primary (Analyse, Update, Copy, Save Sign-Off):** navy (`shell`, with a `shell-edge` hairline in dark mode) with cream semibold sans text, 44–48px tall, 8px radius, sheet shadow; full width on phones for Analyse/Update. Hover darkens to navy at 90%; busy state reads "Marking…" with a progress cursor.
- **On the navy bar:** Edit request is a ghost button with the left-arrow icon (label shortens to "Edit" on phones); Start over carries a half-opacity Booklet Haze outline. Both hover with a 10% white wash.
- **Copy (Copy brief, Copy message):** navy with cream semibold sans, 44px tall, 16px side padding, 8px radius, sheet shadow, the copy icon leading; the label turns to "Copied" for two seconds. Disabled at 60% opacity when there is nothing to copy. A sheet header's secondary copy (Copy checklist) is a quiet ink text button with the same icon.
- **Save / Cancel (inline editors):** Save is navy with cream semibold sans, Cancel is a 1px sheet-edge outline that turns ink on hover; both 44px, 6px radius, 16px padding.
- **Show in text:** a quiet ink semibold text button with the locate icon, hover fill quote-bg.
- **Note actions:** Edit (or Add answer), Downgrade to Unclear, Dismiss and Undo sit in one row under each note after Show in text: quiet Pencil Grey text buttons at 0.95rem medium, 44px, hover fill quote-bg and ink text. Restore (dismissed list) and See question N (Brief) are the same quiet button in ink semibold.
- **Focus:** every control uses the global 3px Correction Red outline, 2px offset, 4px radius.

### Chips
- **Project type:** radio chips on sheet paper with a sheet-edge border, 44px tall; hover border turns ink; selected chip is navy with cream text. The radio is visually hidden and focus is drawn on the chip.
- **Missing pills:** full-pill, dashed 1.5px Blank Slate outline on miss-bg, circled-blank mark plus field name; hover makes the dash solid. They sit under the sheet in "Not mentioned anywhere" and jump to the matching note.
- **Segmented control (Copy as, Format, Language):** a radio group drawn as joined paper tabs: Pencil Grey semibold legend, then options in one 1px sheet-edge box with 6px outer radius and sheet-edge dividers, 44px tall, 12px padding. Hover fills quote-bg; the selected option fills Stamp Navy with sheet-paper semibold text. Focus is a 3px red outline drawn inside the option.

### Cards / Containers
- **Sheet panels:** sheet paper, 1px sheet-edge border, 8px radius, sheet shadow, a header row (serif title left, muted helper right) divided by sheet-edge.
- **Margin notes:** rows inside one sheet per status group, not separate cards. Mark (24px, status ink) leads, serif title, then a label line: status word in its ink, reason, how it was found. A circled item number and Show in text sit right. Unclear quotes always show; Confirmed quotes hide on desktop where the sheet is alongside. The focused note gets quote-bg fill and a 2px ink inset outline.
- **Pencil annotation:** under a note or in place of a question's text, the user's words in pencil (see the Pencil Rule). The note's own status mark stays at its head; the annotation adds none.
- **Dismissed (n):** a disclosure under the note groups, 1px sheet-edge border, 8px radius, no shadow; the summary is Pencil Grey semibold with a chevron that turns 90deg when open, plus "— left out of the tally". Rows show the item struck through in Pencil Grey with a Restore button.
- **Purpose-built tab workspaces (desktop):** Review and Reply keep the sticky marked request sheet on the left (`1.05fr : 1fr`); Brief and Questions expand into full-width two-column workspaces (`Project brief` spec list + sticky `Agreement / Export / Checklist` on Brief; ranked questions + sticky `Message preview / Client link` on Questions).
- **Brief (fair copy):** one specification sheet panel. Header: "Project brief" in serif with project type summary and the draft/agreed stamp. Field lines sit in a divided specification list (client facts with tick + clickable mono quote, user lines in pencil, open lines with fill-in blank + "See question N" pill), followed by "Scope boundaries" and "Your notes".
- **Deliverables checklist:** a sheet panel of 1.1rem boxes, 3px radius, 1.5px border: solid ink when agreed, dashed Pencil Grey (text in Pencil Grey too) when still open.
- **Question paper:** "Before you quote" and "Helpful to know" groups with title headings and a Pencil Grey note, each a sheet panel of rows divided by sheet-edge. A row is a 44px checkbox label (Stamp Navy accent), the serif numeral (see the Circled Number Rule), the question in ink (Pencil Grey when left out), why it matters in Pencil Grey, and quiet Edit / Undo buttons.
- **Message to the client:** a sheet panel whose header holds the title and the Format and Language segmented controls; the body is the exact message in body sans (it is BriefReady's wording, not the client's), the footer a Pencil Grey hint and the Copy button.
- **Clipboard blocked:** a plain sheet panel with the note icon and an ink semibold line, holding the exact text pre-selected for Ctrl+C. In the Questions tab the preview itself is selected instead.
- **Notices:** amber band (warn-mark at 35%, warn-line border at 60%) with the note icon; they explain fallbacks in plain words.

### Inputs / Fields
- **Request textarea:** the ruled sheet itself, borderless, mono, eight lines minimum, placeholder in Pencil Grey, caret in Correction Red. A character count sits in the sheet header.
- **Select and checkbox:** select on desk tan with a sheet-edge border, 6px; checkbox uses the navy accent.
- **Simulate AI down switch:** a 40 by 24 track outlined in Pencil Grey that fills with ink when on, knob sliding 16px.
- **Inline editor:** a labelled textarea (semibold label, 1px sheet-edge border, 6px radius, sheet paper, border turns ink on focus) with a Pencil Grey line saying it will show as "Edited by you" or "Added by you", then Save and Cancel. Escape cancels, Ctrl/Cmd+Enter saves, focus returns to the opener.
- **Error:** written in ink, never red. On the Paste screen it is a quote-paper band under the textarea with the note icon and an ink-outlined Trim action, and the over-limit counter turns ink semibold; in inline editors it is an ink semibold line with the note icon.

### Navigation
- **Top bar:** 64px navy, brand mark (tick in a pen circle) with the serif wordmark; Review actions sit right.
- **Before you quote & Trust banner:** compact sheet panels (`NoteIcon`) at the top of Review with `Next: choose questions` in a slim action bar so margin notes stay visible above the fold.
- **Device intake strip (Paste screen):** WhatsApp `.txt` export, screenshot OCR and voice transcription sit in a 3-column paper tile grid beneath the request sheet; verified transcripts appear in cards tagged `Transcribed — verify wording` and never enter the request until checked.
- **Agreement card, Timeline & Sign-Off PDF:** Brief opens with the scope-agreement card (whose `Save Sign-Off as PDF` print path uses `Tiro` / `Mukta` / `Courier Prime` editorial typography and a boxed SHA-256 lock code while `BriefPanel` steps down to `Print brief`); Reply includes a vertical node timeline (`Request → Reply 1 → Reply 2`).
- **Tab strip:** a sticky strip on the desk with a sheet-edge bottom rule: Review | Brief | Questions | Reply at the top of the right column on desktop, Original | Review | Brief | Questions | Reply on phones (all five fit at 390 px, and scroll sideways below that). Tabs are 48px, semibold, 16px padding (20px from 640px); inactive tabs are Pencil Grey text, the selected tab becomes a paper tab with a sheet-edge border and 6px top corners, joined to the paper below. Arrow keys move between them.

### Ruled Sheet (signature)
Sheet paper with 1px Feint Blue lines every 2.25rem and one 2px Correction Red margin rule at the gutter edge, both drawn as background gradients so they scroll with the text. Used for the request textarea, the live example line on the Paste screen and the client's text on Review.

### Marker Highlights
Each value the client wrote is wrapped in a mark with an uneven felt-tip radius (0.3em 0.15em 0.35em 0.2em) and a soft-edged gradient fill that clones across line breaks. Confirmed takes Tick Green fill with a 2px solid underline; Unclear takes Query Amber fill with a 2px wavy underline; Unclear wins when values overlap. A superscript item number follows the highlight. Inside the mark, the clickable part is an inline span with role=button and tabindex 0 (not a button element, which would break line wrapping), answering Enter and Space, described by its note via aria-describedby. The highlight linked to the focused note gets a 2px ink ring; the surrounding quote gets a faint navy wash.

### Gutter Pen Marks and Tally
Each highlight puts its status mark in the margin on the line where its value starts; clicking a mark opens its note, and Show in text returns. A jumped-to target is shown statically: the focused note's quote-paper fill and ink inset outline, the highlight's 2px ink ring, and the focus outline. The tally box heads the sheet (heads the page on phones): three cells, each a status mark, a red serif numeral and the status word, in a 2px red border tilted -0.6deg.

### Motion
The one motion moment is the pen-draw: marks stroke themselves in over 420ms with cubic-bezier(0.16, 1, 0.3, 1), staggered in pen order (tally 120ms apart, gutter marks from 120ms at 90ms apart, the example line at 150ms and 330ms). It is the only motion and exists only under prefers-reduced-motion: no-preference. Jumps scroll smoothly to centre, instantly under reduce; arrival itself is not animated.

## Do's and Don'ts

### Do:
- **Do** keep the ruled sheet (feint blue lines on a 2.25rem rhythm, one red margin rule) as the surface for the client's words on every screen that shows them.
- **Do** mark status with all three of shape, word and colour: tick for Confirmed, question mark for Unclear, circled blank for Missing.
- **Do** draw marks and icons as authored SVG with the pen stroke (2.4, round caps, no fill) from the shared marks module (tick, question mark, circled blank, arrow, locate, note, pencil, copy, chevron).
- **Do** write the user's words in pencil (pencil icon, "Edited by you" / "Added by you", dotted underline) wherever they appear: notes, Brief, questions, checklist.
- **Do** make highlights inline spans with role=button inside the mark, keyboard operable and described by their note.
- **Do** order margin notes Unclear, Missing, Confirmed, and keep Missing dashed and unshadowed.
- **Do** keep Correction Red for the tally, the margin rule and focus rings, and use the 3px red outline with 2px offset for every focus ring.
- **Do** write errors in ink on quote paper with the note icon.
- **Do** gate every animation behind prefers-reduced-motion: no-preference; the pen-draw is the only choreographed motion.
- **Do** keep targets at 44px minimum and check contrast AA in both themes.

### Don't:
- **Don't** use red for buttons, fills, badges, errors, stamps or status; it is the examiner's pen, not an alert colour.
- **Don't** circle a question number or number an item without its circle; circles belong to items.
- **Don't** add small uppercase eyebrow or kicker labels above headings.
- **Don't** put a coloured stripe on one side of a card, note or callout; the only vertical red line is the sheet's own margin rule.
- **Don't** use Unicode glyphs (✓, ○, ?, arrows) or emoji as icons; use the SVG marks.
- **Don't** show status as coloured badge pills or by colour alone; status is a pen mark plus its word (the dashed Missing pills are links to fields, and still carry the circled blank).
- **Don't** add a second motion moment, hover lifts or decorative transitions.
- **Don't** set app copy in the typewriter mono, or the client's words in serif or sans.
- **Don't** load fonts from a CDN; all three faces are self-hosted.
- **Don't** drift toward purple gradients, glass panels or a white split view with badge cards.
