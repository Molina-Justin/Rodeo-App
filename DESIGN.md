---
version: alpha
name: Rodeo
description: "A node graph of your practice: near-black dotted canvas, nested nodes (a shell with its label row around a darker inset body), coloured port dots carrying state, one blue-into-pink bloom behind the live node, an ink primary button, Urbanist everywhere."

colors:
  primary: "#5b9dff"
  on-primary: "#0b1426"
  primary-hover: "#7db2ff"
  primary-pressed: "#4787eb"
  primary-tint: "#5b9dff1f"
  violet: "#e07ad8"
  easy: "#3dd68c"
  medium: "#f4cf3f"
  hard: "#f0525e"
  ink: "#f4f4f5"
  ink-muted: "#c6c6cc"
  ink-subtle: "#8e8e96"
  ink-tertiary: "#64646c"
  canvas: "#050506"
  frame: "#0b0b0c"
  node: "#ffffff0d"
  node-body: "#121214"
  surface-1: "#1b1b1e"
  surface-2: "#28282c"
  surface-3: "#2e2e33"
  surface-4: "#35353a"
  hairline: "#242427"
  hairline-strong: "#36363b"
  overlay: "#000000b8"

typography:
  page-title: { fontFamily: "Urbanist Variable, ui-sans-serif, sans-serif", fontSize: 26px, fontWeight: 500, lineHeight: 1.25, letterSpacing: -0.5px }
  display:    { fontFamily: "Urbanist Variable, ui-sans-serif, sans-serif", fontSize: 52px, fontWeight: 300, lineHeight: 1, letterSpacing: -1.5px }
  display-sm: { fontFamily: "Urbanist Variable, ui-sans-serif, sans-serif", fontSize: 30px, fontWeight: 300, lineHeight: 1.1, letterSpacing: -0.6px }
  section:    { fontFamily: "Urbanist Variable, ui-sans-serif, sans-serif", fontSize: 18px, fontWeight: 600, lineHeight: 1.3, letterSpacing: -0.3px }
  stat:       { fontFamily: "Urbanist Variable, ui-sans-serif, sans-serif", fontSize: 28px, fontWeight: 600, lineHeight: 1.15, letterSpacing: -0.6px }
  body:       { fontFamily: "Urbanist Variable, ui-sans-serif, sans-serif", fontSize: 14px, fontWeight: 400, lineHeight: 1.5, letterSpacing: 0.1px }
  prose:      { fontFamily: "Urbanist Variable, ui-sans-serif, sans-serif", fontSize: 15px, fontWeight: 400, lineHeight: 1.65 }
  label:      { fontFamily: "Urbanist Variable, ui-sans-serif, sans-serif", fontSize: 13px, fontWeight: 500, lineHeight: 1.3 }
  caption:    { fontFamily: "Urbanist Variable, ui-sans-serif, sans-serif", fontSize: 12px, fontWeight: 400, lineHeight: 1.4 }
  button:     { fontFamily: "Urbanist Variable, ui-sans-serif, sans-serif", fontSize: 13px, fontWeight: 500, lineHeight: 1.2 }
  mono:       { fontFamily: "JetBrains Mono Variable, ui-monospace, monospace", fontSize: 13px, fontWeight: 400, lineHeight: 1.55 }
  timer:      { fontFamily: "JetBrains Mono Variable, ui-monospace, monospace", fontSize: 28px, fontWeight: 500, lineHeight: 1.1, letterSpacing: -0.5px }

rounded: { xs: 4px, sm: 6px, md: 10px, lg: 14px, card: 20px, node-body: 15px, pill: 9999px }

spacing: { xxs: 4px, xs: 8px, sm: 12px, md: 16px, node-gap: 20px, lg: 24px, xl: 32px, xxl: 48px }

components:
  button-primary:    { backgroundColor: "{colors.ink}", textColor: "{colors.frame}", typography: "{typography.button}", rounded: "{rounded.md}", height: 32px, padding: 0 12px }
  button-secondary:  { backgroundColor: "{colors.surface-1}", textColor: "{colors.ink}", typography: "{typography.button}", rounded: "{rounded.md}", height: 32px, padding: 0 12px }
  button-secondary-hover: { backgroundColor: "{colors.surface-2}" }
  button-ghost:      { backgroundColor: transparent, textColor: "{colors.ink-subtle}", typography: "{typography.button}", rounded: "{rounded.md}", height: 32px, padding: 0 12px }
  button-ghost-hover: { backgroundColor: "{colors.surface-2}", textColor: "{colors.ink}" }
  button-outline:    { backgroundColor: "{colors.surface-1}", textColor: "{colors.ink}", typography: "{typography.button}", rounded: "{rounded.md}", height: 32px, padding: 0 12px }
  button-danger:     { backgroundColor: "{colors.surface-2}", textColor: "{colors.hard}", typography: "{typography.button}", rounded: "{rounded.md}", height: 32px, padding: 0 12px }
  input:             { backgroundColor: "{colors.surface-1}", textColor: "{colors.ink}", typography: "{typography.body}", rounded: "{rounded.md}", height: 32px }
  segmented:         { backgroundColor: "{colors.surface-1}", textColor: "{colors.ink-subtle}", typography: "{typography.button}", rounded: "{rounded.md}", height: 32px }
  chip:              { backgroundColor: transparent, textColor: "{colors.ink-subtle}", typography: "{typography.button}", rounded: "{rounded.pill}", height: 32px, padding: 0 12px }
  chip-selected:     { backgroundColor: "{colors.primary-tint}", textColor: "{colors.primary}" }
  badge:             { backgroundColor: "{colors.surface-2}", textColor: "{colors.ink-muted}", typography: "{typography.caption}", rounded: "{rounded.pill}", height: 24px, padding: 0 10px }
  node:              { backgroundColor: "{colors.node}", textColor: "{colors.ink}", typography: "{typography.body}", rounded: "{rounded.card}", padding: 5px }
  node-body:         { backgroundColor: "{colors.node-body}", rounded: "{rounded.node-body}" }
  panel:             { backgroundColor: "{colors.surface-1}", rounded: "{rounded.lg}", padding: 20px }
  menu:              { backgroundColor: "{colors.surface-3}", textColor: "{colors.ink-muted}", typography: "{typography.body}", rounded: "{rounded.lg}", padding: 4px }
  dialog:            { backgroundColor: "{colors.surface-2}", rounded: "{rounded.lg}", padding: 20px }
  scrub-tag:         { backgroundColor: "{colors.primary}", textColor: "{colors.on-primary}", typography: "{typography.caption}", rounded: "{rounded.md}", padding: 2px 8px }
  sidebar:           { backgroundColor: "{colors.canvas}", width: 220px }
  sidebar-item-active: { backgroundColor: "{colors.node}", textColor: "{colors.ink}", rounded: "{rounded.md}", height: 32px }
  frame:             { backgroundColor: "{colors.frame}", rounded: "{rounded.card}" }
---

# Design System: Rodeo

## Overview

**Creative North Star: "The Practice Graph"**

Rodeo is a node graph of your practice. The content panel is a node editor's ground: near-black with a fine dot grid. Every dashboard block is a node, a translucent shell (white at 5%, the dot grid showing through) holding its label row (a port dot, the name, a caption or control on the right) around a borderless inset body one step darker. State travels on the port dots, as in a node editor: green clean, yellow slow, red tripped, blue for the one live thing and for selection. The thing to do now is the node that glows: one blue-into-pink bloom behind its top corner.

Everything outside the nodes stays quiet. Sidebar on the bare `canvas`, a floating rounded frame for content, one title row per page. Light comes only from data: chart lines, the heatmap, the live bloom. The primary button isn't blue; it is the ink itself (white on dark, near-black on light), so blue stays free for state, selection and data. Dark-first, with a light theme on the same roles.

Dense and technical, a tool an engineer made for themselves. Hierarchy comes from nesting (canvas, frame, node shell, node body), the ink ladder and size, never from bold or extra hues. The world rejects the earlier navy Linear panels with a gradient-blue primary.

**Key Characteristics:**
- Dotted near-black frame (1px dots every 22px) that scrolls with the content.
- Nested nodes: shell (5px padding, 20px radius) around a borderless darker body (15px radius).
- Port dots carry state; blue means live or selected.
- One bloom per screen, behind the live node.
- Ink primary button; dark wells for everything secondary.
- Urbanist everywhere; JetBrains Mono for code and the timer.
- One staggered rise of the nodes on page load.

## Colors

Neutral charcoal greys with no hue tint, one blue, one pink that only glows beside it, and three port colours.

### Primary
- **Port Blue** (`primary`): the live dot and its ring, selection (chips, segmented choice, menu counts, the active nav icon), focus rings, links, solve-status icons, the running timer, the scrub tag, the heatmap, lit map wires, and the Interview-ready rating. Hover `primary-hover`, press `primary-pressed`, selected fills `primary-tint`. Not the primary button, and never a section or card fill.

### Secondary
- **Bloom Pink** (`violet`; the token kept its name): blue's partner, only inside gradients and glows: the live node's bloom, GlowChart line and fill, the What trips you up bars, and the glow under Interview-ready map nodes. Never a solid fill, text or border by itself.

### Tertiary
- **Clean Green** (`easy`), **Slow Yellow** (`medium`), **Tripped Red** (`hard`): the port colours. On port dots, rating badges and swatches, difficulty signal bars, thin bars and trend chips (15% disc). Ratings map onto them: Learning red, Practicing yellow, Solid green, Interview-ready blue, Unstarted `hairline-strong`. `hard` also means destructive, and a pulsing `hard` dot means recording.

### Neutral
- **Canvas** (`canvas`): the sidebar and the margin around the frame.
- **Frame** (`frame`): the content panel under its dot grid; also sheets.
- **Node Shell** (`node`) and **Node Body** (`node-body`): a node's two layers; the shell also fills the active nav item.
- **Wells** (`surface-1` through `surface-4`): `surface-1` for inputs, secondary buttons, panels and the reference pill; `surface-2` for hover, selected rows and dialogs; `surface-3` for menus, popovers, tooltips and toasts; `surface-4` for the highlighted menu item.
- **Ink ladder** (`ink`, `ink-muted`, `ink-subtle`, `ink-tertiary`): titles and primary content, secondary content, labels and metadata, disabled and placeholders. `ink` also fills the primary button and unstated port dots.
- **Hairlines** (`hairline`, `hairline-strong`): separators and control borders; strong for menus, dialogs, empty bars and tracks, and grid dots on the topic map.

**Light theme.** `:root[data-theme='light']` overrides the same tokens in `frontend/src/styles/tokens.css`: grey canvas (#e9e9ec), near-white frame (#f5f5f7), node shell #0000000a (translucent) around a white body, a deeper blue (#2a6ad6, white text on it), deeper port colours and pink, soft shadows. Where a raised surface turns white instead of grey (dialogs, secondary buttons), components add the `light:` variant. `index.html` sets the theme before first paint.

Components use tokens only: no raw hex, no Tailwind palette colours. shadcn's semantic names (`background`, `popover`, `muted`, `destructive` and the rest) map onto these in `tokens.css`.

### Named Rules
**The Port Rule.** State colour lives on small marks: a 6px dot, an 8px swatch, a 3–6px bar, signal bars, a 16px trend disc. Port colours never fill a surface or set body text, except signed deltas (`easy` up, `hard` down).

**The Blue Means Now Rule.** Blue marks the live thing, the selected thing and data. A second blue element on a screen has to be one of those. The action button is ink.

**The Pink Never Alone Rule.** `violet` shows only blended with blue in a gradient or glow.

## Typography

**Display Font:** Urbanist Variable (with ui-sans-serif)
**Body Font:** Urbanist Variable (with ui-sans-serif)
**Label/Mono Font:** JetBrains Mono Variable (with ui-monospace)

**Character:** One geometric face does everything, from 52px light numerals down to 12px captions. Mono steps in only where digits have to hold still.

### Hierarchy
- **Display** (300, 52px, 1.0, -1.5px): metric values on the dashboard. A unit beside a numeral drops to `body` `ink-subtle` at normal tracking ("/ 100", "days").
- **Display small** (300, 30px, 1.1): Activity stats and the due count.
- **Page title** (500, 26px, 1.25): the title row only.
- **Section** (600, 18px, 1.3): page section headings, the Next problem's title, attempt dates.
- **Stat** (600, 28px, 1.15): stat values on category and problem pages.
- **Body** (400, 14px, 1.5): default text, node label rows, table cells.
- **Prose** (400, 15px, 1.65): notes and transcripts, max 68ch.
- **Label** (500, 13px): nav items, table headers, small numbers beside captions.
- **Caption** (400, 12px): metadata, node asides, chart labels, legends.
- **Button** (500, 13px): every button and chip.
- **Mono** (400, 13px) and **Timer** (500, 28px): code, the export preview, pasted replies, and every live clock.

### Named Rules
**The Steady Digits Rule.** Urbanist has no tabular figures. A number that ticks or has to line up in columns (timers, durations while running) goes in JetBrains Mono; static numbers stay Urbanist.

**The Light Numerals Rule.** Big numbers go light (300), not heavy. 600 is the weight ceiling. Sentence case everywhere; no all-caps.

## Layout

```
┌──────────┬──────────────────────────────────────────┐
│ R Rodeo  │ ┌──────────────────────────────────────┐ │
│          │ │ ◫ Page title   action │ ☾ Export [Log] │ │
│ Dashboard│ │──────────────────────────────────────│ │
│ Up next  │ │ · · · · nodes on the dot grid · · · ·│ │
│ Problems │ │                                      │ │
│ Settings │ └──────────────────────────────────────┘ │
└──────────┴──────────────────────────────────────────┘
```

- 4px base grid. Nodes sit 20px apart; page sections 48px apart; content padding 32px desktop, 16px phones; title row 64px with 24px side padding (16px on phones).
- **Sidebar** 220px on `canvas`, no border. A wordmark row level with the title row: the rider logo, 28px in `ink` through a mask so it follows the theme, then "Rodeo" in Urbanist 19px 600. Then 32px nav items, 4px apart, with 18px icons in `label` `ink-subtle`; hover `surface-2` at 50% with `ink`; the active item is a small node shell (`node` fill, 1px top highlight, `hairline` ring) with `ink` text and its icon in `primary`. Settings is pinned to the bottom. It collapses to a 56px icon rail with tooltips (labels fade over 180ms), remembered; without a saved choice it starts collapsed below 1024px. Below 768px the title row's menu replaces it.
- **Frame**: content floats in a `frame` panel with the dot grid, `hairline` border, 20px radius, `shadow-lift`, 8px in from the window. It scrolls on its own and each page starts at its top. Full-bleed below 768px.
- **Title row**: the only bar, one per page, hairline beneath (an inset shadow, so controls land on whole pixels). Left: sidebar toggle, then the title. Right: the page's actions, a 20px hairline, then the app's: theme toggle and Export (outline), the live attempt pill when one runs, and Log attempt (primary, plus icon). On phones Export and the theme move into the menu, Log attempt shrinks to its icon beside the title, and page actions wrap beneath.
- **Dashboard grid.** From 1280px two columns: metric nodes and Activity on the left, Due for review on the right (340px; 380px from 1536px). Below 1280px Due for review comes first and everything stacks. Metric nodes follow their column's width through a container query: one per row, two from a 448px column (Readiness across both), three from 576px (1.2 : 1 : 1). Then What trips you up and Time to solve (side by side from 1280px), then Topics.
- Content spans the frame's full width; only reading text (68ch), forms (768px) and dialogs keep a measure. Group with hairlines and whitespace first; a node or panel only for a distinct object.
- Forms: label above field, 16px between fields, 32px between groups.

**Responsive.**
- 1536: Due for review widens from 340 to 380px.
- 1280: the topic Map tab hides and the Table takes over; Due for review moves above the metrics; dashboard nodes stack; topic sparklines hide.
- Column widths 576 / 448: metric nodes go 3-up, then 2-up (Readiness across), then 1-up.
- 1024: stat rows become a 3-column grid; the sidebar starts as the rail unless expanded.
- 768: the sidebar becomes the title row's menu; tables drop low-priority columns; controls grow to 40px.
- 640: the topic table keeps topic, score and change.
- 375: single column.

Touch targets are at least 40px below 768px. Motion: 120ms hover and press, 180ms open and close, ease-out; `prefers-reduced-motion` cuts all of it to nothing.

## Elevation & Depth

Depth comes mostly from nesting and tone: canvas, then frame, then node shell, each a step lighter, then the node body set back into its shell one step darker (in light theme: grey canvas, near-white frame, light-grey shell, white body). Shadows are soft and deep, there to lift nodes off the grid, never offset or hard. The one light source is the live node's bloom.

### Shadow Vocabulary
- **Node drop** (`box-shadow: 0 24px 48px -32px #000000`): under every node shell. Light: `0 1px 2px #0000000a, 0 20px 40px -30px #1b1b2b40`.
- **Body well** (`box-shadow: inset 0 1px 2px #00000080`): a node body's recessed top edge; together with its darker fill it replaces a border. Light: `0 1px 2px #0000000d`.
- **Lift** (`shadow-lift`, `inset 0 1px 0 #ffffff08`): the frame and panels.
- **Pop** (`shadow-pop`, `0 16px 48px #00000080`): menus, dialogs, sheets, toasts, a row being dragged.
- **Live bloom**: two blurred radial gradients (`primary`, and `violet` at 85%) behind the live node's top-right corner, 18px blur, 80% opacity, above the shell and under the body, spilling past the edge.
- **Data glow**: a drop-shadow of the line's own colour under GlowChart lines, glow bars, 5+ heatmap days and Interview-ready map nodes.

### Named Rules
**The One Bloom Rule.** One live node per screen: Due for review on the Dashboard, Next on Up next. Its border mixes `primary` 30% into `hairline` and its port dot is blue with a 3px ring at 25%.

**The No-Border Body Rule.** A node body has no border. It reads by its darker fill and soft inner shadow, a well set into its lighter shell.

## Shapes

Soft, rounded rectangles that nest: frame and node shells at 20px, node bodies at 15px (the shell's radius less its 5px padding, so the curves run parallel), panels, menus, dialogs, sheets and map nodes at 14px, buttons, inputs and segmented controls at 10px, menu items at 6px, `kbd` and inline code at 4px, heatmap days at 3px. Pills only for chips, badges, the reference-line label and the live attempt pill. Dots are full circles: 6px ports, 9px map sockets, a 10px scrub dot.

## Components

Built on **shadcn/ui** in `frontend/src/components/ui/`: Radix primitives, Tailwind, `cn()` and `cva`, copied in and restyled to these tokens. Icons are lucide, 16px with 1.5px strokes.

### Node (signature)
A label row above an inset body (`components/ui/node.tsx`).
- **Shell:** `node` fill, 1px border at white 5% (`hairline` in light), 20px radius, 5px padding, node drop shadow.
- **Label row:** at least 40px, 12px left and 8px right padding. A 6px port dot (`ink` when there's no state, else the port colour), then the title in `body` `ink`; on the right a `caption` `ink-subtle` aside or a control.
- **Body:** `node-body` fill, 15px radius, top highlight, no border; content padding 20px.
- **Live:** blue port dot ringed at 25%, `primary`-tinted border, the bloom.
- **Entrance:** rises once on page load: 12px up from 6px blur and 0 opacity over 640ms (`cubic-bezier(0.16, 1, 0.3, 1)`), staggered 60ms per `order`.

### Section
A page's titled block: a 6px `ink` port dot before the `section` heading, an optional action on the right (32px row, 16px to content). Sections sit 48px apart.

### Buttons
- **Shape:** 10px radius, 32px tall (40px on phones), 12px side padding, never pill.
- **Primary:** the ink: `ink` fill with `frame` text, a 1px bottom inner shade and a soft drop shadow beneath. Hover brightness 90%, press 80%. One per view, besides Log attempt.
- **Secondary (default):** a dark well: `surface-1` with a `hairline` border, `ink` text; hover `surface-2`. White in light.
- **Outline:** the control family (title row tools, Filter, Sort): `surface-1`, `hairline`, `ink-subtle` icons; hover strengthens the border.
- **Ghost:** `ink-subtle` text, hover `surface-2` with `ink`.
- **Danger:** `surface-2` with `hard` text.
- **Focus:** a 2px `primary` outline at 50%, 2px offset, on every control.

### Chips
- **Style:** 32px pills, `hairline` border, `ink-subtle` text (What tripped you up?, with Nothing last, which clears the others).
- **Selected:** `primary-tint` fill, `primary` text, `primary` border at 40%.

### Inputs / Fields
- **Style:** `surface-1` with `hairline`, 10px radius; hover `hairline-strong`; placeholder `ink-tertiary`; invalid border `hard`.
- **Focus:** the 2px `primary` outline at 50%, no glow.
- Times are typed with no native picker icon; durations as h:mm:ss (a bare number means minutes, tidied on blur).
- **Date picker:** an input-styled button with a calendar icon and the day ("Sep 27, 2026") opening shadcn's Calendar in a `surface-3` popover: 32px days (40px on phones), today in `primary` text, the picked day filled `primary`.
- **Segmented control:** questionnaire answers in a `surface-1` well with 2px inner padding; options share the width; the picked one takes `primary-tint` and `primary` text, and its explanation is the field hint. Four long options wrap to two rows on phones.
- **Tabs:** the segmented look on Radix Tabs (the dashboard's topics); arrow keys move; the choice is remembered.

### Navigation
See Layout: the sidebar's active item is a small node shell with a blue icon.

### Menus, tooltips, toasts, dialogs, sheets
- **Menu button:** toolbar dropdown (Filter · Sort · Columns), input-styled, a 16px `ink-subtle` icon first, label and current value; a selection count in a 4px box at `primary` 25% with `primary-hover` text. Menus on `surface-3`, `hairline-strong`, 14px radius, `shadow-pop`; 28px items, highlighted on `surface-4`. Items get an icon only when it carries meaning; action menus lead every item with its icon.
- **Problem actions:** right-click a problem row (long-press on touch) in Problems, a category or Up next: Start attempt, then Do next and Add to Up next (once queued, Remove from Up next with its "#3" in `ink-tertiary`), then Open in LeetCode, hairlines between groups. From 768px a ghost ⋯ at the row's end opens the same menu on hover or focus.
- **Tooltip:** `surface-3`, `hairline-strong`, `caption`, 400ms delay; key hints in a 4px bordered `kbd`.
- **Toast:** bottom-right, `surface-3`, 10px radius, `shadow-pop`, auto-dismiss 4s; an undoable change adds a ghost action (Undo, View) on the right.
- **Dialog:** `surface-2` (white in light), `hairline-strong`, 14px radius, 20px padding, `shadow-pop`, over `overlay`.
- **Sheet:** docked right on `frame` with `hairline-strong`, `shadow-pop`; from 768px it floats 8px in with a 14px radius; full screen on phones. Slides 24px in while fading.

### Data marks
- **Badge:** a 24px pill on `surface-2`, `caption` `ink-muted`, for facts (difficulty, topics, Premium, rating with its 8px swatch); as a link it lifts to `surface-3`.
- **Difficulty tag:** signal bars (one for easy, two medium, three hard, in the port colour; the rest `hairline-strong`) and the word in `ink-muted`.
- **Solve status:** a 16px circle: a `primary` disc with a check for solved alone, a `primary` ring with a ¾ pie (with help), ½ pie (used a solution) or empty (didn't finish).
- **Trend chip:** an arrow in a 16px disc of `easy` or `hard` at 15%, then the signed number and what it's over ("+14 in 8 weeks").
- **Score bar:** 3px in the rating colour on a `hairline-strong` track.
- **Stat:** value over a `caption` `ink-subtle` label; no icons or trend arrows unless the data says so.
- **Empty state:** one sentence and one button in a dashed `hairline-strong` well (14px radius). Load errors read "Couldn't load <thing>: <reason>" with Try again.
- **Live attempt pill:** in the title row left of Log attempt: a pulsing 6px `primary` dot, the time in mono (plus a pulsing `hard` dot while recording), the problem title (hidden on phones). Stopped, the dot turns `ink-tertiary`.

### GlowChart
A metric's history bleeding off its node body's bottom and right edges, 112px tall. A 2px line from `primary` to `violet` with a pink glow, over a fill of `violet` at 32% fading to transparent. A dashed (3 4) `ink-tertiary` reference line, labelled in a `surface-1` pill at the left. A 10px `ink` dot ringed in `violet` at 35% sits on the latest point. **Scrub:** pointing moves the dot to the nearest week with a `hairline-strong` drop line, and a blue cursor tag rides it like a collaborator's cursor: a small `primary` pointer at the dot, the tag beside it (`primary` fill, `on-primary` `caption` 500 text, 10px radius: "Aug 17 · 43"), flipping sides past the middle.

### Dashboard
Nodes 20px apart. Before any attempt: the empty state, then Topics.
- **Metric nodes:** Readiness, Problems solved, Attempts this week, at least 208px of body. The number in `display` with its unit, a note row, then the foot. Readiness: port in its rating colour, score "/ 100", rating badge and trend chip, then a GlowChart of 26 weeks with a dashed "Interview-ready 85" reference. Attempts this week: port green when at or over the weekly average, yellow under; "18 last week · 357 in all", a GlowChart with a dashed average. Problems solved: newly solved as a trend chip, then a 6px bar split by difficulty in solid port colours (2px gaps, `hairline-strong` track) over a row per difficulty with its count in `label` `ink`.
- **Activity:** port green while a streak runs. Streak and Practice days this year in `display-sm`, 40px apart, labels in `caption` above. Then attempts per day as squares of about 14px (3px radius, 4px gaps), a column per week, Monday on top, as many weeks as fit up to a year ("Last 30 weeks"). Empty day `hairline`; 1, 2 and 3–4 attempts mix `primary` 25%, 50% and 75% into `hairline`; 5+ is full `primary` with a blue glow. Month names above, Mon / Wed / Fri left, the total and a Less–More legend beneath; each day's tooltip gives its date, attempts and problems solved.
- **Due for review:** the live node. "46 due · most overdue first" with the count in `display-sm`. Up to 3 hairline rows (12px vertical padding): solve-status icon, LeetCode number in `ink-subtle` and title in `body` (the row opens the problem sheet), "Due May 10 · 175 days late" in `caption`, and a secondary Redo. Over 9 due, a `caption` line suggests fewer new problems. At the foot, when more are due than shown, a full-width 40px secondary "See all 46 due". The body is as tall as its rows; beside the metrics from 1280px it fills the column. Empty: one `body` `ink-muted` line (36ch).
- **What trips you up:** port red when any tag is logged. Each tag with a 6px glow bar (`primary` into `violet`, pink glow, `hairline` track, scaled to the most-picked) and its count.
- **Time to solve:** port yellow when any difficulty runs over target, else green. Each difficulty's median over a 6px bar with an `ink-tertiary` midpoint tick for the target (15 / 25 / 40 minutes), a gradient from 55% to full `easy` at or under it and `medium` over, with "14m" in Urbanist 18px `ink` and " / 15m" in `caption`.
- **Topics:** full width, Table and Map tabbed on the right; the Map from 1280px only.

**Table.** Header transparent, first and last columns padded 20px, row hover `surface-2` at 60%. Weakest first, unstarted last: topic (the name links to the category), rating badge, score bar and score, an 8-week sparkline (from 1280px), Change (`easy` up, `hard` down, `ink-subtle` 0), solved counts, and a ghost Copy for LLM icon (from 768px).

**Sparkline.** A 1.5px `primary` line ending in a 2.5px dot, no axes, 0–100.

**Map.** The categories as a dependency graph (NeetCode roadmap shape) on a denser dot grid (1px `hairline-strong` dots every 20px) below a hairline, 24px padding, capped at 1152px. Nodes: 14px radius, `node-body` fill, top highlight and soft shadow; a 6px rating-colour dot before the name in `label`, a score bar, then "55 solved" in `caption` with the score in `label` `ink`. The border takes the rating colour at 45% into `hairline`. Interview-ready nodes glow blue on the left and pink on the right beneath. Ports: 9px sockets in the rating colour mixed into `surface-3`, ringed 2px in `frame`. Wires: 1px `hairline-strong` curves; hover or focus lifts the node to `surface-2` and turns its path to the root `primary` at 1.5px. A rating legend sits left of the tabs. No icons on nodes.

**Category page.** The rating leads, then Score, Quality, Coverage and solved counts as stats; then Interview-ready as hairline rows with a `primary` check when met or an `ink-tertiary` ring when not; then the score trend and the topic's problems.

### Up next
- **Title row:** Plan with LLM, outline.
- **Next:** the live node. Its body holds the first problem: number in `ink-subtle` and title in `section` (opens the problem sheet), `caption` facts (difficulty, topic, Premium, best result or "Not tried yet"); on the right a ghost ⋯ and Start attempt, the view's primary (full width under the facts on phones). A row dragged over it tints it `primary-tint` with "Drop to do it next" in `primary`. The first review due takes it (due date, last result, Redo as the primary, aside "Due for review"). Only a queued Next takes drops.
- **Due for review:** the other reviews due, as problem rows with Redo.
- **After that:** a node whose body is 44px hairline rows: position in `label` `ink-tertiary` that becomes the grip on hover or focus (always on touch, 40px there), number and title, solve status, difficulty (from 768px), topic (from 1024px), a ghost ⋯. "Drag to reorder" in `caption` `ink-tertiary` is the aside, hidden on touch. A dragged row lifts to `surface-2` with `shadow-pop` and moves only vertically; keyboard drag is announced ("Moved to 2 of 9").
- **Plan with LLM:** a 672px dialog: an outline Copy for LLM in the footer, an autofocused mono textarea, an example reply in a `surface-1` box, then a preview list with checkboxes, difficulty bars and each change on the right ("+ Added", "↑3", "Removed"); Apply's toast offers Undo.

### Problem and attempt sheets
- **Problem sheet:** 768px (896px from 1024px), `?problem=ID` in the URL. Header: "#5" in `ink-subtle`, title, ghost Open in LeetCode and close; then badges, the Record audio and Up next toggles (pressed: `surface-2`, icon in `primary`) and Start attempt. While an attempt on it runs, topics and past attempts give way to one dashed empty-state box.
- **Attempt sheet:** opening it stops the clock; always the log form. Started and Time taken in one row, segmented questions, chips, notes, code.
- **Code editor:** CodeMirror on `surface-1`, hairline border, mono 13px, line numbers `ink-tertiary`; keywords `primary-hover`, strings `ink-muted`, comments `ink-tertiary` italic.
- **Audio player:** 96 waveform bars in `hairline-strong` turning `primary` as it plays, in a `surface-1` box; transcript in a panel, `prose` `ink-muted`.
- **Notes editor:** Tiptap on `surface-1` with a 28px icon toolbar; `.notes` styles editing and read-only rendering alike.

### Topic page
The page for one topic, reached from the dashboard's Topics table or map; it answers how ready you are there, why, and what to do next.
- **Score** (left, like Readiness): the score in `display` with "/ 100", its rating badge and the change over 8 weeks; a GlowChart of its weekly score from its first scored week, with the Interview-ready 85 line. The port dot is the rating colour. Unstarted: "—", "No attempts yet" and the dashed Interview-ready 85 line on an empty track. The chart fills the body's height beside a tall Next.
- **Next in <topic>** (right, the live node; above Score below 1280px): reviews due in this topic as Redo rows (difficulty and best under each), else "Nothing due here. Problems you don't solve cleanly come back here." and Browse problems.
- **Interview-ready:** three lever columns (stacked below 768px), Coverage, Quality, First tries, each a port dot (green met, yellow not), its value against target in `display-sm`, a 6px bar to target and one `caption` line; Coverage also lists solved per difficulty (difficulties the topic has none of are left out). A footer `caption`: "Score is quality × coverage. Until all three are met, it stops at 84." Port green when all three are met, else the rating colour; aside "1 of 3 done".
- **Your problems:** a node with Copy for LLM in its label row and the attempted problems' table in its body; Attempts, Last attempt and the ⋯ show from 1024px so titles hold one line at 768.

### Charts
GlowChart everywhere (dashboard Readiness and Attempts, the topic page's score); no chart library. Score axes and reference lines sit at the rating thresholds (0, 40, 65, 85, 100). No bars, pies or 3D.

## Do's and Don'ts

### Do:
- **Do** build dashboard blocks as Nodes: shell, label row with its port dot, borderless inset body.
- **Do** put state on the port dot (green clean, yellow slow, red tripped) and keep blue for live and selected.
- **Do** keep one live node with one bloom per screen.
- **Do** use the ink primary for the one action per view, besides Log attempt; secondary actions are dark wells.
- **Do** blend `violet` only with `primary` in gradients and glows: the bloom, GlowChart, glow bars, Interview-ready map nodes.
- **Do** set ticking numbers in JetBrains Mono; everything else in Urbanist.
- **Do** give every Node an `order` so the page rises in sequence.
- **Do** name actions by what the user does ("Start attempt", "Log attempt", "Copy for LLM") and write errors as what happened plus what to do.

### Don't:
- **Don't** fill the primary button with blue or a gradient.
- **Don't** add a border to a node body, or a second bloom to a screen.
- **Don't** introduce another accent hue, or use `violet` as a fill, text or lone border.
- **Don't** fill surfaces or set body text in port colours.
- **Don't** use gradients outside the bloom, charts, glow bars, Time to solve bars and ready map nodes; no gradient text, glassmorphism or emoji.
- **Don't** pill-round buttons, go past weight 600, or use all-caps or eyebrow labels above headings.
- **Don't** use hard offset shadows; depth is nesting plus soft drops.
- **Don't** box everything: hairlines and whitespace first, nodes for distinct objects.

## Agent Prompt Guide

- New screen: "Build `<screen>` following DESIGN.md. Decide what is a Node, what is a Section, and which single element (if any) is live, before writing markup."
- New component: "Add `<component>` to `components/ui/` using DESIGN.md tokens; add its entry to this file first."
- Review: "Check this screen against DESIGN.md's Do's and Don'ts and list every violation."
