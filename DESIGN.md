---
version: alpha
name: Rodeo
description: "Linear's product language — near-black canvas, four-step surface ladder, hairline borders, Inter with negative tracking — with a single cool blue accent in place of Linear's lavender. Dense, technical, quiet. Blue appears only on primary actions, focus, selection, links, and the running timer."

colors:
  primary: "#4F7BF7"
  on-primary: "#FFFFFF"
  primary-hover: "#7397FF"
  primary-pressed: "#3F68DB"
  primary-tint: "#4F7BF71F"
  ink: "#F7F8F8"
  ink-muted: "#D0D6E0"
  ink-subtle: "#8A8F98"
  ink-tertiary: "#62666D"
  canvas: "#08090A"
  frame: "#0C0D0E"
  surface-1: "#0F1011"
  surface-2: "#141516"
  surface-3: "#18191A"
  surface-4: "#1C1D1F"
  hairline: "#23252A"
  hairline-strong: "#34343A"
  easy: "#27A644"
  medium: "#E5A33B"
  hard: "#EB5757"
  overlay: "#000000B3"

typography:
  page-title:   { fontFamily: Inter, fontSize: 24px, fontWeight: 600, lineHeight: 1.25, letterSpacing: -0.5px }
  section:      { fontFamily: Inter, fontSize: 18px, fontWeight: 600, lineHeight: 1.30, letterSpacing: -0.3px }
  stat:         { fontFamily: Inter, fontSize: 28px, fontWeight: 600, lineHeight: 1.15, letterSpacing: -0.6px }
  body:         { fontFamily: Inter, fontSize: 14px, fontWeight: 400, lineHeight: 1.50, letterSpacing: -0.05px }
  body-prose:   { fontFamily: Inter, fontSize: 15px, fontWeight: 400, lineHeight: 1.65, letterSpacing: 0 }
  label:        { fontFamily: Inter, fontSize: 13px, fontWeight: 500, lineHeight: 1.30, letterSpacing: 0 }
  caption:      { fontFamily: Inter, fontSize: 12px, fontWeight: 400, lineHeight: 1.40, letterSpacing: 0 }
  button:       { fontFamily: Inter, fontSize: 13px, fontWeight: 500, lineHeight: 1.20, letterSpacing: 0 }
  mono:         { fontFamily: JetBrains Mono, fontSize: 13px, fontWeight: 400, lineHeight: 1.55, letterSpacing: 0 }
  timer:        { fontFamily: JetBrains Mono, fontSize: 28px, fontWeight: 500, lineHeight: 1.10, letterSpacing: -0.5px }

rounded: { xs: 4px, sm: 6px, md: 8px, lg: 12px, pill: 9999px }

spacing: { xxs: 4px, xs: 8px, sm: 12px, md: 16px, lg: 24px, xl: 32px, xxl: 48px }

components:
  button-primary:   { backgroundColor: "{colors.primary}", textColor: "{colors.on-primary}", typography: "{typography.button}", rounded: "{rounded.md}", height: 32px, padding: 0 12px }
  button-secondary: { backgroundColor: "{colors.surface-2}", textColor: "{colors.ink}", border: "1px {colors.hairline}", typography: "{typography.button}", rounded: "{rounded.md}", height: 32px, padding: 0 12px }
  button-ghost:     { backgroundColor: transparent, textColor: "{colors.ink-subtle}", typography: "{typography.button}", rounded: "{rounded.md}", height: 32px, padding: 0 10px }
  button-outline:   { backgroundColor: "{colors.surface-1}", textColor: "{colors.ink}", border: "1px {colors.hairline}", typography: "{typography.button}", rounded: "{rounded.md}", height: 32px }
  button-danger:    { backgroundColor: "{colors.surface-2}", textColor: "{colors.hard}", border: "1px {colors.hairline}", typography: "{typography.button}", rounded: "{rounded.md}", height: 32px }
  input:            { backgroundColor: "{colors.surface-1}", textColor: "{colors.ink}", border: "1px {colors.hairline}", typography: "{typography.body}", rounded: "{rounded.md}", height: 32px, padding: 0 10px }
  segmented:        { backgroundColor: "{colors.surface-1}", selectedBackground: "{colors.primary-tint}", textColor: "{colors.ink-subtle}", selectedText: "{colors.primary}", rounded: "{rounded.md}", height: 32px }
  panel:            { backgroundColor: "{colors.surface-1}", border: "1px {colors.hairline}", rounded: "{rounded.lg}", padding: 20px }
  table-row:        { backgroundColor: transparent, hoverBackground: "{colors.surface-1}", border-bottom: "1px {colors.hairline}", typography: "{typography.body}", height: 40px }
  sidebar:          { backgroundColor: "{colors.canvas}", width: 220px, collapsedWidth: 56px, itemHeight: 32px, itemRounded: "{rounded.md}", itemIcon: 16px, activeBackground: "{colors.surface-2}" }
  frame:            { backgroundColor: "{colors.frame}", border: "1px {colors.hairline}", rounded: "{rounded.lg}", inset: 8px }
  difficulty-tag:   { bars: "3 × 3px wide, 4/7/10px tall", typography: "{typography.caption}", textColor: "{colors.ink-muted}" }
  badge:            { backgroundColor: "{colors.surface-2}", textColor: "{colors.ink-muted}", typography: "{typography.caption}", rounded: "{rounded.pill}", height: 24px, padding: 0 10px }
  dialog:           { backgroundColor: "{colors.surface-2}", border: "1px {colors.hairline-strong}", rounded: "{rounded.lg}", shadow: "0 16px 48px #00000080" }
  code-editor:      { backgroundColor: "{colors.surface-1}", border: "1px {colors.hairline}", typography: "{typography.mono}", rounded: "{rounded.md}" }
---

## 1. Visual theme & atmosphere

Rodeo is a training log for interview practice, built in Linear's product language. Dark, dense, precise — it reads like a tool an engineer made for themselves. Content is the protagonist; chrome stays nearly invisible.

The one place the UI gets expressive is the **topic map** on the dashboard (§4). Everything else is quiet so it carries the identity.

Dark by default, with a light theme on the same roles (§2). The theme toggle in every title row switches them; the first visit follows the system setting.

## 2. Color palette & roles

**Light theme** overrides the same tokens under `:root[data-theme='light']` (`styles/tokens.css`): `canvas` #F3F3F5 chrome, white `frame`, `surface-1` #F8F8FA, `surface-2` #E9E9ED for hover and selected, white `surface-3` for menus and popovers, ink from #16171A down to #9A9EA6, a deeper `primary` #3D6AE0 so white text on it stays readable, and soft shadows. Where a raised surface should be white rather than grey (dialogs, chart tooltips, secondary buttons) components add a `light:` variant. `index.html` sets the theme before first paint, so a reload never flashes.

Defined as CSS variables in `frontend/src/styles/tokens.css` and exposed as Tailwind theme colors. Components use tokens only — no raw hex, no Tailwind palette colors.

**Blue is scarce.** `primary` appears only on: the primary action on a screen (one per view) and Log attempt, solve-status icons, focus rings, selected state, links, the running timer, and the topic-map mastery ramp. Never as a section or card fill.

**Surface ladder carries hierarchy.** `canvas` (sidebar, around the frame) → `frame` (page content) → `surface-1` (panels, inputs) → `surface-2` (hover, selected rows, dialogs) → `surface-3` (menus, popovers) → `surface-4` (rare). Don't skip levels.

**Text ladder.** `ink` for titles and primary content · `ink-muted` for secondary content · `ink-subtle` for labels and metadata · `ink-tertiary` for disabled and placeholders.

**Difficulty** — `easy`, `medium`, `hard` — appear only as signal bars (one for easy, two for medium, three for hard; the rest in `hairline-strong`), a thin bar or a chart series, never as solid fills or text color on large areas. `hard` doubles as destructive.

**Mastery ramp** (topic map): `primary` at 30% → 50% → 75% → 100% via `color-mix` for Learning → Practicing → Solid → Interview-ready; Unstarted stays `hairline-strong`. No extra hues.

## 3. Typography rules

- **Inter** (400, 500, 600) for everything; `font-feature-settings: "cv11", "ss01"`; `tabular-nums` on all numbers.
- **JetBrains Mono** only for code and the timer.
- Negative tracking on titles (see tokens); body sits at ~0.
- Weight 600 is the ceiling. Hierarchy comes from size + ink ladder, not bold.
- Sentence case everywhere. No all-caps, no eyebrow labels above headings.
- Prose (notes, transcripts) uses `body-prose`, max width 68ch.

## 4. Component stylings

Built on **shadcn/ui** in `frontend/src/components/ui/`: Radix primitives, Tailwind, `cn()` and `cva`, copied in and owned, then restyled to these tokens and type scale (shadcn's semantic colours such as `background`, `popover` and `muted` map onto ours in `tokens.css`, so `shadcn add` output starts on-palette). Composite controls (MenuButton, Segmented, Field, Panel) sit on top of the shadcn parts. Icons are lucide, 16px with 1.5px strokes.

- **Buttons** — 32px high, 8px radius, never pill. Hover: `primary` → `primary-hover`; secondary → `surface-3`; outline (the control family's `surface-1` and `hairline`, icons `ink-subtle`) strengthens its border. One `button-primary` per view, besides Log attempt.
- **Inputs** — `surface-1` with `hairline`; hover `hairline-strong`; focus 2px `primary` ring at 50% opacity, no glow. Times are typed in a time field with no native picker icon; durations are typed as h:mm:ss (a bare number means minutes, tidied on blur).
- **Date picker** — an input-styled button with a calendar icon and the day ("Sep 27, 2026") that opens shadcn's Calendar in a popover on `surface-3`: 32px days (40px on phones), today in `primary` text, the picked day filled `primary`. Picking it again clears it where the day is optional.
- **Segmented control** — for questionnaire answers (How did it go? · Could you solve it again next week without help?). Full width, options sharing it equally; the picked one turns blue (`primary-tint` fill, `primary` text); the picked answer's explanation shows as the field hint. Four long options wrap to two rows on phones.
- **Chips** — any number of choices from a few (What tripped you up?, with Nothing last, which clears the others): 32px pills with a hairline border, `ink-subtle`; picked ones turn blue: `primary-tint` fill, `primary` text and a `primary` border at 40%.
- **Tabs** — the segmented look on Radix Tabs, for switching views of one thing (the dashboard's topics). Arrow keys move between tabs; the last choice is remembered.
- **Menu button** — toolbar dropdown (Filter · Sort · Columns), right of the search at `lg`; below it they share an even three-column row under a full-width search. Each trigger leads with a 16px `ink-subtle` icon; phones drop the chevron. Menu items get an icon only when it carries meaning (difficulty dot, sort-direction arrow), never decoration. Input-styled trigger, label plus current value in `ink-subtle`; an active-selection count sits in a 4px-radius box, `primary` at 25% with `primary-hover` text (selected state, so blue is allowed). Menu on `surface-3`; sections are single (check on the chosen one) or multi-select, and stay open while toggling.
- **Section** — a titled block: `section` heading with an optional action on the right (32px row, 16px to content). Sections sit 48px apart.
- **Table** — 44px rows on the frame, hairline separators, sticky header in `ink-subtle` `label` type. Row hover `surface-1`. Whole row clickable. Titles stay on one line from 768px up (phones wrap). Empty cells stay blank, no dashes. A list column shows its first item plus `+N` in `ink-tertiary`, the full list on hover.
- **Difficulty tag** — signal bars + word ("Medium") in `ink-muted`.
- **Solve status** — a problem's best result as a 16px Linear-style circle, first in problem tables (no header text): a `primary` disc with a check for solved on my own, then a `primary` ring with a ¾ pie (with help), a ½ pie (used a solution) or nothing inside (didn't finish). Blank until an attempt is logged; the label is its tooltip.
- **Badge** — a 24px pill on `surface-2` for facts about a thing (difficulty, topics, Premium). As a link it lifts to `surface-3` with `ink` text on hover. The one pill shape besides the live attempt pill; buttons stay 8px.
- **Stat** — number in `stat` type on one line, label in `caption` `ink-subtle` beneath. No icons or trend arrows unless the data says so.
- **Status line** — inline `caption` text for async work ("Transcribing · 0:42 of audio"). No full-page spinners; skeletons only for tables.
- **Empty state** — one sentence saying what to do + one button, centered in a dashed `hairline-strong` well (12px radius, 48px tall padding). No illustrations. A load error reads "Couldn't load <thing>: <reason>" with "Try again"; a 5xx without detail becomes "The backend didn't respond. Make sure it's running (make dev)."
- **Keyboard shortcuts** — single keys, no modifier: `/` search problems, `F` finish attempt (from any page: stops the timer and opens the log form), `L` log attempt, `[` collapse or expand the sidebar. Shown in the control's `title` and `aria-keyshortcuts`; ignored while typing, in a dialog or in a menu.
- **Toast** — bottom-right, `surface-3`, 8px radius, auto-dismiss 4s.
- **Live attempt pill** — while an attempt runs it sits just left of Log attempt in the title row: pulsing 6px `primary` dot + mono time (+ a pulsing 6px `hard` dot while recording) + problem title (title hidden on phones), click (or `F`) stops the clock and opens the attempt sheet to log it. Microphone errors show as a toast from any page. Stopped timer: dot turns `ink-tertiary` and stops pulsing.
- **Title row** — the only bar: one per page, 64px, hairline bottom. Left: the sidebar toggle (the menu on phones), then the title. Right: the page's own actions, a 20px hairline, then the app's: the theme toggle (sun / moon icon button) and Export, both outline, 8px apart, another 20px hairline, then the live attempt pill when one runs and Log attempt, always (primary with a plus icon: the app's main action). On phones Export and the theme move into the menu, Log attempt shrinks to its icon and sits beside the title, and the page's actions wrap beneath.
- **Log attempt** — opens a command-palette dialog 15vh from the top, max 576px: a borderless search field, up to 8 problems (recently attempted ones while the field is empty), the highlighted row on `surface-4`, Record audio and a hint in the footer. Arrow keys move, Enter or a click starts the attempt (LeetCode tab + timer) and leaves you on the page you were on; the pill appearing is the feedback. While another attempt runs, a note above the list names it and opens its sheet, since only one runs at a time.
- **Tooltip** — for icon-only controls and the collapsed rail: `surface-3`, `hairline-strong`, `caption`, 400ms delay; a key hint sits in a 4px-radius bordered `kbd`.
- **Sheet** — a dialog docked to the right edge for work too long for a centred one: `frame` surface, `hairline-strong` edge, `shadow-pop`; from 768px it floats 8px in with a 12px radius like the frame, full screen on phones, 576px wide otherwise. Slides 24px in while fading.
- **Attempt sheet** — logging the running attempt, over whichever page you're on. Opening it (the pill, `F`, Finish attempt anywhere) stops the clock, so it is always the log form: no timer screen, no separate Finish step. Header: problem title with Open in LeetCode (↗) and close; then the difficulty badge, start time and the stopped clock (mono, grey dot, as in the pill), with ghost Resume timer and Discard (in `hard`) on the right. Resume timer restarts the clock (and the recording, if Record audio is on) and closes the sheet. Body: the log form. Answers are kept as you type, so closing the sheet or a refresh loses nothing. Logging or discarding closes it with a toast and the page underneath refreshes its data.
- **Attempt form** — Started (day picker and time) and Time taken share one row of three equal columns. How did it go? and Could you solve it again next week without help? as segmented controls, What tripped you up? as chips, then "Add a note" (a ghost button with a plus) that opens the notes editor; then code. In a `panel`, max 768px wide, when it's inline (editing a logged attempt). While an attempt is being edited, the page header's Start attempt drops to secondary so Save changes is the one primary action.
- **Problem sheet** — a problem and its attempts over the page that linked to it (Problems or a category), so there's no problem page; 768px wide, 896px from 1024px. The URL carries `?problem=ID`: Back closes it and a link opens it straight away. Two header lines. First: the LeetCode number in `ink-subtle` ("#5") before the title, then ghost icon buttons for Open in LeetCode (↗) and close. Second: badges for difficulty (with its dot) and each topic (linking to the category), acceptance in `caption` `ink-subtle`, then on the right the Record audio mic toggle and Start attempt (Continue attempt while it runs, which stacks the attempt sheet on top); they drop to their own line when the badges need the room, full width on phones. Body: a status line, then Attempts with Copy for LLM. The status line (448px max): the solve-status icon and best result in `body` with "Best 85" on the right (`caption`, score in `label` `ink`), a 3px score bar in its rating's mastery color on a `hairline-strong` track, then "3 attempts · 18m average · last Sep 27" in `caption` `ink-subtle`.
- **Attempts (list and detail)** — below the status line, a 240px list beside the selected attempt, each pane scrolling on its own under a hairline. List items: the attempt's solve-status icon first, then date and score in `body` `ink`, outcome and time in `caption` `ink-subtle` beneath; hover lifts to `surface-1`, the selected one to `surface-2`. The latest is selected when the sheet opens. Detail: the date in `section` type with ghost icon buttons for Edit (pencil, hidden while editing), Copy for LLM and Delete (trash, `hard` on hover, confirmed in a dialog), each with its tooltip, small stats (value over a `caption` label: Outcome, Solve again, Time, Score), then What tripped you up (badges), code, recordings and notes. Edit swaps the detail for the form. Phones show only the list (with a chevron per item); tapping one opens it in place with a ghost "‹ Attempts" back that returns focus to it. Dates leave out the year when it is the current one.
- **Recording** — one remembered "Record audio" toggle decides it: when on, recording starts with the attempt and again on Resume timer, and stops when the clock stops. It's a ghost button with the mic icon (icon-only beside Start attempt in the problem sheet, labelled in the Log attempt picker); pressed = `surface-2`, `ink` text, mic in `primary`. While recording, the live attempt pill shows a pulsing 6px `hard` dot (red is the universal recording signal, the one place `hard` means something other than difficulty or danger). Errors are a toast.
- **Audio player** — a recording as its waveform in a `surface-1` box with a `hairline` border: a ghost play / pause icon button, 96 bars (each slice's peak, the loudest at full height, 10% minimum) in `hairline-strong` that turn `primary` as it plays, then "0:08 / 0:47" in `caption` `ink-subtle`. Click or drag the bars to seek; focused, the arrow keys step 5 s. The transcript follows in its own box.
- **Audio player** — native `<audio controls>` (dark via `color-scheme`), max 576px wide.
- **Transcript** — plain text in a `panel` (max 384px tall, scrolls), `body-prose` in `ink-muted`, 68ch, a paragraph wherever the speaker paused. Never show timestamps; those are for the LLM export. While pending: a status line ("Transcribing 20s of audio…"); on failure: the error in `hard` + "Try again".
- **Code editor** — CodeMirror on `surface-1`, hairline border, mono 13px, line numbers in `ink-tertiary`. No autocomplete or folding. Syntax stays in the ink ladder plus the accent: keywords `primary-hover`, strings and numbers `ink-muted`, comments `ink-tertiary` italic, definitions `ink` 500.
- **Copy for LLM** — secondary button beside the list it copies (the "Attempts" and "Your problems" headings) and as an icon button in each attempt's header; on the export page it is the primary action, right-aligned on the line above the preview (beside its attempt, character and token counts). Toast: "Copied 3 attempts for LLM".
- **Export preview** — the markdown as `mono` `ink-muted` in a `panel`, max 60vh, scrolls. A `caption` above it gives attempts, characters and an approximate token count (characters ÷ 4). Filters sit in a toolbar row: Categories menu button, then From / To date inputs.
- **Settings** — pinned to the bottom of the sidebar (and in the phone menu). Sections: Backups, Problem catalog.
- **Backups** — a one-line explanation, then a table: when it was taken, kind (Daily / Before restore; under the date on phones), attempts, recordings, size, and a secondary Restore per row. Restore asks first ("Everything goes back to …; what you have now is saved as a backup first"), then the dialog turns into a spinner with "Restoring backup…" and can't be dismissed; the page reloads and a toast confirms. The one place a spinner stands in for content, because every screen's data is being replaced.
- **Problem catalog** — count and last sync in `body` `ink-subtle`, Sync from LeetCode on the section's right; while syncing the button shows a spinner. The Problems page keeps Sync only in its empty state.
- **Notes editor** — Tiptap on `surface-1` with a 28px icon toolbar (bold, italic, inline code · bulleted, numbered list, code block); active tool lifts to `surface-3`. Stores markdown. The `.notes` class styles both editing and read-only rendering. Read-only notes sit in the same frame as read-only code: `surface-1`, `hairline` border, 8px radius.

### Dashboard

Top to bottom, 20px apart. Each block is a `panel` (no padding of its own) with its heading in `body` medium `ink` and, on the right, a `caption` `ink-subtle` note or its control. Before any attempt: the empty state, then Topics.

- **Headline** — one panel split by hairlines into four, two by two below 1024px. Each: label in `caption` `ink-subtle`, number in `stat`, a note in `caption` beneath. Problems solved: "+10 in 30 days" (newly solved, the number in `easy`), a 3px bar split by difficulty (2px gaps), then "33 easy · 50 medium · 16 hard". Readiness: every topic's score averaged (unstarted ones as 0) with its 26-week sparkline, then its rating badge and the change over 8 weeks. Attempts this week: a weekly sparkline, then last week and the total. Streak: "5 days", then practice days in the last year. Sparklines hide on phones.
- **Activity and Up next** — side by side from 1280px (1.75 : 1), stacked below. Activity: attempts per day as squares of about 14px (4px gaps, 3px radius, stretching slightly to fill the width, never past 16px), a column per week with Monday on top; as many weeks as fit, up to a year, named on the right ("Last 35 weeks"). An empty day is `hairline`; 1, 2 and 3+ attempts mix in `primary` at 35, 60 and 85%. Month names above, Mon / Wed / Fri on the left, the total and a Less–More legend beneath; each day's count is its tooltip. Up next: the 5 problems whose latest attempt said "Not yet" to solving it again, longest waiting first: solve-status icon, LeetCode number in `ink-subtle`, title (opens the problem sheet), date, and a secondary Redo that starts an attempt.
- **What trips you up and Time to solve** — side by side from 1280px, stacked below, both over the last 30 days. Tripped: each tag with a 6px bar (`primary` at 45% on a `hairline` track, scaled to the most-picked tag) and its count, most first; before any tags, one line saying how they get there. Time to solve: each difficulty's median over a 6px bar whose midpoint tick (`ink-tertiary`) is the target (15 / 25 / 40 minutes), `easy` at or under it and `medium` over, with "14m / 15m" on the right; beside the taller Tripped list its rows spread to fill the panel.
- **Topics** — full width, Table and Map tabbed on the right. The Map shows from 1280px; below that the Table shows alone, without tabs.

**Table.** Weakest first, unstarted last: topic (links to the category, one line from 768px), rating badge (8px swatch and name), score bar and score, the last 8 weeks as a sparkline (from 1280px), Change over them (`easy` up, `hard` down, `ink-subtle` 0; blank when the topic is newer), solved count. Phones keep topic, score and change.

**Category page.** The rating leads (on its own row below 1280px), then Score, Quality, Coverage ("10 / 12") and each difficulty's solved count, as stats. Then **Interview-ready**: the three requirements as hairline rows (cover the target, quality 85, two new mediums or hards on your own, in time, on the first try), each with a `primary` check when met or an `ink-tertiary` ring when not, its progress ("1 of 2") in `caption` on the right and "2 of 3 done" beside the heading, all within 768px. The quality row says what the number means: roughly the share of new problems in the topic you'd solve on your own, in time. Then the score trend and your problems; a problem scored under another topic says so after its title ("Counts toward Heap", `caption` `ink-subtle`), dropping beneath it whole when it doesn't fit. Stats sit three to a row below 1280px.

**Sparkline.** A 1.5px `primary` line ending in a 2.5px dot, no axes; Headline sparklines add the 28% gradient. Scores sit on a 0–100 scale.

**Map.** The categories as a dependency graph (NeetCode roadmap shape, Arrays & Hashing at the root), capped at 1152px and centred so edges stay short.

- Node: `surface-1` tile, 12px radius, 76px tall: category name in `label` (one line), a 3px score bar (0–100) in the topic's mastery ramp color on a `hairline-strong` track, then "55 solved" in `caption` with the score in `label` `ink` on the right ("Not started" before any attempt). The 3px left edge takes the mastery ramp color; the border takes it at half strength, so a ready node never reads as selected.
- Layout: hand-placed roadmap grid (4.5 columns, nodes at half-column steps); edges come from each category's parents.
- Edges: 1px `hairline-strong`, orthogonal routing, turning in the channel just above the child.
- Hover or focus: node lifts to `surface-2`, its path to the root brightens to `ink-subtle`. Click opens the category.
- A rating legend (8px swatches, `caption` `ink-subtle`) sits left of the tabs; the Table shows "Weakest first" there instead.
- No icons, no gradients, no glow.

### Charts

Recharts, styled from tokens.
- Area charts: a 2px smoothed line over a gradient fading to transparent, from 28% (one series) or 10% (overlapping series). No dots; the hovered week gets a 3.5px dot ringed in `frame`. `primary` for the main series. No bars, no pies, no 3D.
- Score axes tick at the rating thresholds (0, 40, 65, 85, 100).
- Horizontal gridlines only, `hairline`. Axis text `caption` `ink-tertiary`.
- Label series at the line end instead of a legend when ≤3 series.
- Tooltip uses the dialog surface.

## 5. Layout principles

```
┌──────────┬──────────────────────────────────────────┐
│ R Rodeo  │ ┌──────────────────────────────────────┐ │
│          │ │ ◫ Page title   action │ Export ☀ [Log] │ │
│ Dashboard│ │──────────────────────────────────────│ │
│ Problems │ │ content, full width                  │ │
│          │ │                                      │ │
│          │ └──────────────────────────────────────┘ │
└──────────┴──────────────────────────────────────────┘
```

- 4px base grid; spacing tokens only.
- Sidebar 220px on `canvas`, no border: a wordmark row level with the title row (the logo, a rider on a bucking horse, 28px in `ink` via a mask so it follows the theme, then "Rodeo"; the logo file is also the favicon, following the system theme), then 32px nav items, 4px apart, with 18px icons (Dashboard, which also owns category pages, and Problems). It collapses to a 56px icon rail with tooltips, its items 32px squares; icons stay put and labels fade (180ms). The choice is remembered; without one it starts collapsed below 1024px. Below 768px it is replaced by the title row's menu.
- Content floats in the **frame**: `frame` surface, `hairline` border, 12px radius, inset 8px from the window, and it scrolls on its own (a new page starts at its top). Below 768px it is full-bleed.
- Content spans the frame's full width; only reading text (68ch), forms (768px) and dialogs keep a measure.
- Content padding 32px desktop, 16px mobile; left-aligned.
- **Group with hairlines and whitespace first.** A `panel` only for a distinct object (attempt form, editor, transcript, dialog, a dashboard block). Never grids of identical cards.
- Forms: label above field, 16px between fields, 32px between groups.

## 6. Depth & elevation

| Level | Treatment | Use |
|---|---|---|
| 0 | canvas, no border | sidebar, around the frame |
| frame | `frame` + `hairline`, 12px radius | page content, tables, lists |
| 1 | `surface-1` + `hairline` | panels, inputs, editors, map nodes |
| 2 | `surface-2` + `hairline` | hover, selected, dialogs |
| 3 | `surface-3` + `hairline-strong` | menus, popovers, tooltips |
| focus | 2px `primary` @ 50% | any focused control |

Shadow only on dialogs and popovers. Lifted panels get a 1px top inner highlight (`#FFFFFF08`).

## 7. Do's and don'ts

**Do**
- Keep blue scarce — one primary action per view.
- Let surface lift and the ink ladder carry hierarchy.
- Name actions by what the user does: "Start attempt", "Log attempt", "Copy for LLM". Keep the name through the flow ("Log attempt" → toast "Attempt logged").
- Write errors as what happened + what to do.

**Don't**
- Introduce a second accent hue.
- Use gradients, glows, glassmorphism, or emoji.
- Pill-round buttons; use weight 700; use all-caps.
- Append arrows to buttons or links.
- Box everything in cards.

## 8. Responsive behavior

| Width | Change |
|---|---|
| ≥1280 | default |
| 1280 | topic Map tab below this hides; the Table takes over; dashboard blocks stack; topic sparklines hide |
| 1024 | dashboard headline 4-up → 2×2; stat rows become a 3-column grid |
| 1024 | sidebar starts as the icon rail unless you expanded it |
| 768 | sidebar becomes the title row's menu; tables drop low-priority columns (acceptance, categories) |
| 640 | the topic table keeps topic, score and change |
| 375 | single column |

Touch targets ≥40px below 768px. Motion: 120ms hover/press, 180ms open/close, ease-out; respect `prefers-reduced-motion`.

## 9. Agent prompt guide

- New screen: "Build `<screen>` following DESIGN.md. Decide which surface level each region sits on before writing markup."
- New component: "Add `<component>` to `components/ui/` using DESIGN.md tokens; add its entry to this file first."
- Review: "Check this screen against DESIGN.md §7 and list every violation."
