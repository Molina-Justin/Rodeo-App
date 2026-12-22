# Rodeo — build plan

Each step is one branch: `Rodeo-App-NN`. Finish, review, commit, merge to `develop` (no PR), then start the next. A step is **done** when its "Done when" list is all true and `make check` passes.

## Architecture

```
frontend/  Vite + React + TS + Tailwind v4      :5173  (proxies /api → :8000)
backend/   FastAPI + SQLAlchemy 2 + Alembic     :8000
data/      rodeo.db, audio/  (gitignored)
```

- **Frontend libs:** react-router, TanStack Query, shadcn/ui (Radix primitives, lucide icons), CodeMirror 6 (code), Tiptap + markdown serializer (notes).
- **Backend libs:** fastapi, uvicorn, sqlalchemy, alembic, faster-whisper. Settings come from environment variables and LeetCode is fetched with urllib, so neither needs a library. Dev: pytest, ruff.
- **Tooling:** `uv` for Python 3.12, `pnpm` for Node. Root `Makefile`: `make dev`, `make check`, `make sync-problems`.
- **Transcription:** one in-process worker thread pulls queued recordings from the DB, so jobs survive restarts.

## Data model

```
categories        id, slug, name, position, parent_slugs (graph edges)
tags              id, slug, name
category_tags     category_id, tag_id                  -- LeetCode tag → category mapping
problems          id, leetcode_id, slug, title, url, difficulty, ac_rate,
                  paid_only, is_custom, synced_at
problem_tags      problem_id, tag_id
attempts          id, problem_id, status (in_progress|logged),
                  started_at, ended_at, duration_sec,
                  outcome (alone|hint|solution|unfinished), confidence (yes|probably|not_yet),
                  tripped (JSON list of understanding|approach|edge_cases|bugs|complexity|time),
                  code, language, notes_md, score
recordings        id, attempt_id, path, mime, duration_sec,
                  status (queued|processing|done|failed), error
transcript_segments id, recording_id, start, end, text, words_json
plans             id, name                             -- one for now: "Up next"
plan_items        plan_id, problem_id, position        -- unique (plan_id, problem_id)
```

- A problem's categories come from its tags via `category_tags`, so one problem can count toward several categories.
- `words_json` = `[{w, s, e, p}]` (word, start, end, probability). UI never shows timing; export does.

## Score

**Questionnaire** (three answers; time and date auto-filled). Modelled on spaced-repetition raters (Anki, LeetSRS: "How did it go?") and interview rubrics (problem solving, coding, testing), then reworded after an outside review. The picked answer's explanation shows under Q1 and Q2:
- How did it go? Solved on my own (no hints, notes or solution) / Solved with help (hints or reminders, not the full solution) / Used a solution (after seeing the full approach or code) / Didn't finish (no working solution)
- Could you solve it again next week without help? Yes (from scratch) / Probably (approach remembered, details shaky) / Not yet (would need hints, notes or the solution)
- What tripped you up? Any of: understanding the problem / finding the approach / edge cases / writing the code / time or space complexity / finishing in time; or Nothing, which rules the others out (stored as an empty list)
- Notes stay optional, behind "Add a note"

**Attempt score, 0–100** = the outcome's base, minus time penalty:

| Solved on my own | Solved with help | Used a solution | Didn't finish |
|---|---|---|---|
| 100 | 75 | 45 | 20 |

- Time penalty: 0 under target (easy 15m, medium 25m, hard 40m), linear to −15 at 2× target. Floor 0.
- Confidence doesn't affect score; "Not yet" flags problems to redo. Tags don't either; the dashboard counts them over the last 30 days.
- Attempts logged before step 29 keep their scores; their answers were mapped (solved + no help → alone, solved + hint or AI → hint, saw the solution → solution, otherwise unfinished; feel easy/ok/hard → yes/probably/not yet). Their short notes were folded into the top of their notes.

**Topic score, 0–100** (`backend/app/scoring.py`). It answers one question: if an interviewer gave you a new problem in this topic today, how likely are you to solve it on your own, in time? Quality reads roughly as that share. First tries carry the proof; redoing a problem you've seen the answer to is mostly memory.
- **One topic per problem.** NeetCode's topic for the 420 problems on its lists (`backend/app/data/neetcode.json`: the 150 and the rest of its site, from NeetCode's own data); otherwise the most specific matching topic, the one with the fewest problems, ties to the earlier one on the roadmap. Arrays & Hashing's tags (array, string, hash table, sorting, prefix sum, counting) cover about 3,000 of 4,000 problems and 113 of the NeetCode 150 match 2–5 topics, so without this one solve counted toward several. NeetCode problems also join their topic for browsing, even when their tags miss it (Find the Duplicate Number → Linked List).
- **Every attempt is evidence.** Credit asks whether you solved it on your own, in time: on your own 1.0, with help 0.6, used a solution 0.3, didn't finish 0.1; × speed (full up to 1.2× the target time, half at 2×, never below 0.3); × confidence (Yes 1.0, Probably 0.95, Not yet 0.9 — "Not yet" mainly fills Up next); fading toward 60% once it's over a month old (half-way 90 days later). Weight = difficulty (easy 0.25, medium 2, hard 3) × recency (halves every 60 days) × novelty: a first try counts in full; a redo counts a quarter right after you last saw the problem, recovering as you forget it (about 60% at a month, 90% at three); all of a problem's redos together count for at most half a first try.
- **Quality** = weighted mean credit.
- **Coverage** = points (easy 1, medium 2, hard 3) of distinct problems you've solved, on your own or with help, ÷ the topic's target, at most 1. Easies count for at most a quarter of the target. Target 12 (about six mediums), or two-thirds of a small topic's free problems' points.
- **Score** = quality × coverage. **Interview-ready** also needs the full target covered and two mediums or hards solved on your own, in time (up to 1.2× the target), on the first try; until then the score stops at 84 (Solid). The category page lists the three as a checklist, which always agrees with the rating.
- **Readiness** (dashboard headline) = every topic's score averaged, unstarted ones as 0; blank before the first attempt. Each week's point is computed the same way at that week's end; the last point counts every attempt.
- Start times can't be in the future (5 minutes of slack for clock skew).
- Checked by four independent reviews (code, 32 adversarial learners, topic mapping against NeetCode's data, UI). Tested learner types (`backend/tests/test_scoring.py`): a cold solver is Interview-ready (100); an honest grinder (7 of 12 on their own) and a lapsed strong solver (4 months off) are Solid (70, 77); a memorizer who saw the solutions and redid them is Practicing (54); a slow but independent solver, about 2× the target time, is Practicing (62); easies only is Learning (25). Each loophole the reviews found has a test: a failure can't raise a score, quick fails and solutions add no coverage, daily redos can't outscore first tries, help counts well below solving alone, slower is lower, easies can't pad a topic.
- Nothing is stored: scores are computed from the attempts on each request, so changing a constant rescores all history.

**Rating:** Unstarted (no attempts) · Learning <40 · Practicing <65 · Solid <85 · Interview-ready ≥85 with its requirements met.

## Review schedule

**Due dates** (`backend/app/review.py`). A problem you didn't solve cleanly comes back to be solved again from memory, spaced out, until it sticks. Clean solves don't come back: practice time goes to new problems, which is where interview skill grows. Computed from the logged attempts on each request, like the score; nothing is stored.

- **Why.** Spaced practice beats massed practice, and the best gap grows with how long you need to remember (Cepeda et al. 2006, *Psych Bull*; 2008, *Psych Sci*: about 20% of a horizon of a few weeks, 5% of a year). Solving it again from memory beats rereading the solution (Roediger & Karpicke 2006, *Psych Sci*), more so with feedback (Rowland 2014, *Psych Bull*; Butler & Roediger 2008, *Mem & Cog*). Delaying the first retrieval matters more than whether gaps expand (Karpicke & Roediger 2007; Latimier et al. 2021, *Ed Psych Rev*). Redoing one problem helps with new ones only modestly (Pan & Rickard 2018, *Psych Bull*, d ≈ 0.4, from text and facts rather than multi-step problems), and the benefit shrinks as material gets more complex (van Gog & Sweller 2015, *Ed Psych Rev*); new, mixed problems are what build transfer (Rohrer et al. 2020, *J Ed Psych*). Hence: review only what failed, and keep reviews a minority.
- **Clean** = solved on your own, in time (up to 1.2× the target), not answered "Not yet". No duration counts as in time and no answer as "Probably", as in the score. Gaps are local calendar days between attempts' starts.
- **Replay a problem's attempts, oldest first:**
  - The first attempt clean: the problem is **Known** and never due. Not clean: interval 3 days.
  - Used a solution or didn't finish: interval 3 days, or 7 after three in a row, streak back to 0. Not the next day, when the solution is still fresh enough to copy from memory.
  - Solved with help: interval 3 days, streak back to 0; after help the time before too, `max(3, min(interval, gap)) × 1.2`, so needing help each time spaces out slowly instead of looping, while help after a long clean run starts over.
  - Clean, at least `max(3, interval / 2)` days after the last counted attempt: interval `max(interval, gap × 2.5)`, streak + 1. Earlier than that it isn't counted: a redo from short-term memory says little, and cramming can't stretch the interval.
  - On your own but slow, or "Not yet": interval `max(3, min(interval, gap)) × 1.5`, streak back to 0. Still growing, but it can't count toward Known. Confidence right after solving predicts later recall poorly (Nelson & Dunlosky 1991, *Psych Sci*), so it only ever holds a problem back.
  - Intervals stop at 120 days. Every attempt that isn't clean is counted. Gaps and due dates count from the last counted attempt, so an early redo neither resets nor delays the schedule.
- **Known** when a clean solve brings the streak to 3 or more and comes at least 14 days after the last counted attempt: three spaced relearnings, as in successive relearning (Rawson & Dunlosky 2011, *JEP: General*). Known means that solution is retained, not that the pattern is mastered; the topic score tracks the pattern. A later attempt that isn't clean puts it back in rotation.
- **Due** = the last counted attempt's day + the interval. Due for review: due problems, the most days late first, ties to the shorter interval, at most 3 a day counting reviews already done today (a review is an attempt on a problem tried on an earlier day). Reviewing late does no harm when you still solve it, so a backlog drains over the following days. Simulated over 180 days, an average learner at one new problem a day needs about 3 reviews a day and a weak one about 6; at two new a day even a strong one nears 3 and the list backs up, so over 9 waiting it says to log fewer new problems until it drains.
- The numbers (3 days, × 2.5, × 1.5, × 1.2, 120, three in a row, 14 days, 3 a day) are convention, not measured.
- **The score is unchanged.** A redo already counts by how long since you last saw the problem, so reviewing on schedule helps it and cramming doesn't.

## LLM export format

Markdown, one block per attempt, grouped by problem:

```
## 3. Longest Substring Without Repeating Characters — Medium
Categories: Sliding Window · Acceptance: 36.2%

### Attempt 2 — 2026-10-12, 18m 40s
Outcome: solved with help · Could solve it again without help: probably · Score: 75
Tripped up by: edge cases

```python
...
```

Notes: ...

Transcript (142 wpm, 7 fillers, 4 pauses > 2s):
[00:00.0–00:04.2] okay so we need the longest substring
[00:04.2–00:07.9] um without repeating
(pause 3.4s)
...
```

- Whisper drops fillers by default; we pass an `initial_prompt` with "um, uh, like" so they're kept.
- Export header states scope and date range so the LLM knows what it's looking at.

## Up next

**An ordered list of problems to do next**, kept by you or rearranged by an LLM (`backend/app/queue.py`). One list; the tables allow named plans later without another migration.

- **What's next:** Due for review first (capped, and late reviews cost retention), then Up next from the top. A review you queued yourself keeps its queue place. Rodeo picks no new problems itself: choosing them needs judgment the stats don't hold (your goal, what trips you, which patterns you've seen), so that's the LLM plan's job.
- **Leaving it:** logging an attempt on a queued problem removes it, whatever the outcome; one not solved cleanly comes back through the review schedule. A discarded attempt leaves it in place. Attempts are the history, so items have no done state.
- **Order:** integer positions, rewritten in full by one `PUT` of the ordered ids; lists are short.

**Plan from an LLM.** Free and without keys: Rodeo makes no LLM calls, you carry the text to any chat (ChatGPT, Claude.ai, Gemini, Copilot) and back.
- **Copy for LLM** on Up next copies one prompt: what Rodeo is and how it scores, a blank `Goal:` line to fill in the chat, the rules and reply shape, then topics (score · rating · solved E/M/H · last practised; unstarted on one line), the current queue, problems due, recent attempts (date · problem · difficulty · outcome · time/target · could redo · tripped) and Known problems not to add. No code, notes or transcripts; Copy for LLM on attempts covers those. Capped at 24,000 characters (about 6k tokens, inside Gemini's and ChatGPT's free windows), dropping first Known problems, then recent attempts from 20 to 5, then their tripped detail.
- **Reply:** the whole new order, at most 30, in one JSON block. A full list rather than add / move / remove operations, because weak models write lists reliably and miscount indexes; Rodeo works out the diff. Problems by slug, with the LeetCode number as a check: a mistyped slug usually matches nothing, so it's caught, while a mistyped number is another real problem.

  ```json
  {"rodeo_plan": 1, "summary": "<2 sentences>",
   "items": [{"slug": "number-of-islands", "id": 200, "why": "<under 15 words>"}]}
  ```
- **Reading the paste:** every balanced `{…}` holding `"rodeo_plan"`, in or out of code fences, the last valid one wins (so pasting the prompt's own example back fails). Strict JSON first, then repaired for trailing commas, `//` comments, smart quotes and a BOM. Cut off, no block, or `rodeo_plan` ≠ 1: nothing applies, "Couldn't find a complete plan in the reply. Ask the chat to send only the JSON block." Slugs given as URLs or in odd case are normalised; unknown fields ignored; duplicates keep the first; past 30 truncated; `why` cut to 140 characters. Input capped at 200 KB.
- **Preview before applying:** the new order with each row's change (`+ Added`, `↑3`, `↓2`, unchanged), removed ones struck through at the end, the reply's `summary` and each `why` as plain text, and a tally ("3 added · 1 removed · 2 moved"). Each row has a checkbox; Apply writes only the checked ones. Unchecked to start: an unknown slug (resolved by number, then a close match at 0.85: "Did you mean 630 Course Schedule III?"), a slug and number that disagree, Premium. Known problems get a badge. No change: "Already in this order." Undo in the toast restores the previous list.
- **Untrusted text:** parsed with `json.loads` and pydantic (typed fields, the first 30 items kept), never executed or rendered as markup. A reply can only order problems already in the catalog; titles, URLs and difficulty always come from the catalog.

---

## Steps

### 00 · repo-rules
Rules and docs only.
- `AGENTS.md`, `CLAUDE.md`, `docs/SPEC.md`, `docs/PLAN.md`, `DESIGN.md`, `.gitignore`
- `.githooks/commit-msg`: rejects messages without `[Rodeo-App-NN] ` matching the branch, and any `Co-Authored-By` / AI attribution line
- `git config core.hooksPath .githooks`; Claude Code `attribution` setting off in `.claude/settings.json`
- Private GitHub repo `Rodeo-App`; each branch merges straight to `develop`, the default branch

**Done when:** a test commit with a bad prefix or a co-author line is rejected.

### 01 · backend-scaffold
- `backend/` uv project, FastAPI app, `GET /api/health`, settings (data dir, DB path)
- ruff + pytest configured; Makefile `dev-backend`, `check`

**Done when:** `make dev-backend` serves health; `make check` passes.

### 02 · db-schema
- SQLAlchemy models for the data model above; Alembic initial migration; DB created on startup if missing

**Done when:** migration creates all tables in `data/rodeo.db`.

### 03 · categories
- Seed 18 categories with graph edges (NeetCode roadmap shape)
- `category_tags.json` mapping LeetCode tags → categories; seed command
- Test: every mapped tag resolves to a category

**Done when:** seeding is idempotent and tested.

### 04 · leetcode-sync
- urllib client for `leetcode.com/graphql` (verify current query name first), paginated
- Upsert problems + tags; `make sync-problems` and `POST /api/problems/sync`
- Tests against a saved response fixture (no network in tests)

**Done when:** full sync loads ~3,000+ problems; re-running updates without duplicates.

### 05 · problems-api
- `GET /api/problems` — filter by category, difficulty, attempted/unattempted, search; paginated; includes last attempt + best score
- `GET /api/problems/{id}`; `POST /api/problems` for custom problems
- `category_problems` override table + curated NeetCode 150 slugs for 2-D DP and Intervals (LeetCode has no tag for either)

**Done when:** endpoints tested for filters and pagination.

### 06 · frontend-scaffold
- Vite React TS, Tailwind v4, tokens from `DESIGN.md`, fonts
- Router, TanStack Query, typed API client (generated from OpenAPI), `/api` proxy; Oxlint + `tsc` in `make check`

**Done when:** blank page renders with correct fonts/colors on the dark canvas.

### 07 · app-shell
- Left rail + mobile top bar, page header pattern
- `ui/` components: Button, Input, Textarea, Select, Segmented, DifficultyTag, Stat, Table, EmptyState, Dialog, Toast

**Done when:** a `/dev/ui` page shows every component in all states, 375–1280px.

### 08 · problems-list-ui
- Problems page: table (title, difficulty, categories, acceptance, attempts, best score), filters, search, URL-synced filter state
- Sync button with status line

**Done when:** filtering 3,000 rows feels instant; empty/loading/error states done.

### 09 · attempts-api
- `POST /api/attempts` (start: creates `in_progress` with `started_at`)
- `POST /api/attempts/{id}/log` (questionnaire, code, notes; computes score from the table in Score), `PATCH`, `DELETE`, list by problem
- Score function + tests; only one in-progress attempt at a time

**Done when:** score tests cover every table cell and the time penalty edges.

### 10 · attempt-flow-ui
- "Start attempt" opens LeetCode in a new tab and starts the timer (from server `started_at`, survives refresh)
- Live attempt pill in the rail
- "Finish" → log form: duration/date (editable), outcome, confidence (segmented controls), what tripped you up (chips), code (CodeMirror, language select), notes (Tiptap markdown, behind "Add a note")
- "Log attempt" → toast, go to problem

**Done when:** full flow works after a page refresh mid-attempt.

### 11 · problem-detail-ui
- Problem header (title, difficulty, categories, acceptance, LeetCode link)
- Attempts timeline, newest first; attempt view with answers, code, rendered notes, edit, delete

**Done when:** a problem with 0, 1, many attempts all look right.

### 12 · audio-recording
- Optional "Record" toggle at attempt start; MediaRecorder (webm/opus) keeps running while you're in the LeetCode tab
- Upload on log: `POST /api/attempts/{id}/recording` → `data/audio/`; playback in attempt view
- Mic permission denied / unsupported states

**Done when:** a 20-minute recording uploads and plays back.

### 13 · transcription
- Worker thread with faster-whisper (`small.en` default, configurable), word timestamps, filler-preserving prompt
- Store segments + words; statuses queued → processing → done/failed; retry endpoint
- UI: status line, then clean transcript (no timestamps)

**Done when:** recording transcribes after log; restart mid-job resumes it.

### 14 · stats-api
- `GET /api/stats`: totals by difficulty, attempts per week, streak, per-category counts (E/M/H solved vs. available), category score + rating, time-to-solve trend

**Done when:** aggregates tested against a seeded fixture DB.

### 15 · dashboard-ui
- Topic map (signature), totals row, attempts-per-week bars, category score trend, time-to-solve by difficulty
- Category page: problems in category + its trend

**Done when:** looks right with no data, a little data, and a lot (seed script).

### 16 · export-api
- `GET /api/export?attempt=…|problem=…|categories=…,…|all` → markdown in the format above
- Pause/filler/wpm derived from `words_json`
- Tests for each scope

**Done when:** export snapshots tested for all four scopes.

### 17 · export-ui
- "Copy for LLM" on attempt, problem, and category views
- Export page: multi-select categories, optional date range, preview, size estimate, copy

**Done when:** each scope copies the expected markdown.

### 18 · polish
- Keyboard shortcuts (start/finish attempt, search), responsive pass, empty/error audit, README with setup

**Done when:** fresh clone → `make setup && make dev` works from README alone.

### 19 · ui-foundations
- Floating content frame (lighter `frame` surface, hairline, 12px radius) beside a canvas sidebar with icons; mobile stays full-bleed
- One page header and one `Section` (heading + optional action) so every page shares spacing
- "Record audio" becomes a toggle button beside Start attempt; native date and checkbox controls match the tokens

**Done when:** every page sits in the frame with the same header and section rhythm at 375 / 768 / 1280.

### 20 · ui-data-views
- Tables: 44px single-line rows, quiet empty cells, categories that fit
- Stat rows; problem page attempts list without repeated detail; attempt form in a panel with even field rhythm; one primary action per view while editing

**Done when:** problems, problem and category pages read cleanly with demo data and with none.

### 21 · ui-dashboard
- Topic map legibility (bars, legend), consistent chart sizes and axes, full responsive pass

**Done when:** dashboard looks right with no data, a little and a lot.

### 22 · navigation
- Sidebar: Dashboard and Problems only, collapsible to an icon rail (`[`), remembered
- Navbar above the frame on every page: Export, light / dark theme toggle, Log attempt (problem search that starts an attempt, `L`); the live timer takes its place while an attempt runs
- Light theme on the same tokens

**Done when:** the navbar and both sidebar states work at 375 / 768 / 1280 in both themes.

### 23 · shadcn
- Set up shadcn/ui (components.json, `@/` alias, `cn`, cva, lucide); map its semantic colours onto our tokens
- Rebuild the primitives on shadcn parts: Button, Input, Textarea, Label, Dialog, Select, DropdownMenu, Tooltip, Kbd, Table, ToggleGroup

**Done when:** every screen looks the same as before, in both themes.

### 24 · page-chrome
- Global actions move into each page's title row (no strip above the frame, no phone top bar); pages use the full frame width
- Keep our sidebar: it already collapses to a rail with tooltips, and shadcn's would add ~700 lines and a Sheet for the same

**Done when:** no strip above the frame; content fills the width at 1280 and wider.

### 25 · settings-backups
- Settings page (sidebar bottom): Backups and Problem catalog
- Backups: zip of a consistent database copy, the audio and a manifest, in `data/backups`; one daily in the background, one before every restore; the newest 20 kept
- Restore: pick one, confirm, spinner, the server swaps database and audio (waiting for any transcription), migrates, reloads the page
- Catalog: problem count, last sync, Sync from LeetCode (off the Problems header)

**Done when:** restoring a backup brings back exactly its data and recordings, and restoring the "before restore" one undoes it.

### 26 · dashboard-views
- Topic tabs: Map, Grid (topics with mastery), Radar; cleaner time-to-solve chart; fold in step 21's tweaks

**Done when:** each tab reads well with no data, a little and a lot.

### 27 · attempt-sheet
- Starting an attempt keeps you on your page; the title-row pill (or `F`) opens a right-hand sheet with the timer and the log form; the attempt page goes
- Answers in the sheet survive closing it and a refresh

**Done when:** start, finish, log and discard all work from any page without leaving it.

### 28 · problem-sheet
- A problem opens in a right-hand sheet over the list or category page (`?problem=ID`) instead of its own page
- The attempt sheet opens straight to the log form (opening it stops the clock); Resume timer goes back to solving

**Done when:** opening, editing and logging attempts, Back and direct links all work without leaving the list.

### 29 · attempt-questions
- Questionnaire: How did it go? (4) · Could you solve it again next week without help? (3) · What tripped you up? (chips, required, Nothing rules out the rest); replaces result, help, feel and struggle
- Wording reviewed: each Q1/Q2 answer explains itself; a new "Understanding the problem" tag; the short note folds into notes (one optional "Add a note")
- Migration rebuilds `attempts` and maps old answers; score from the outcome; export and dashboard ("What trips you up", last 30 days) use the new answers

**Done when:** logging, editing, export and stats use the new answers; old attempts survive the migration with their recordings.

### 30 · attempt-detail
- The problem sheet's attempts become a list beside the selected attempt (latest first and selected); no more expanding rows
- Phones: the list, then a tapped attempt in place with a back to the list
- Problem sheet summary: a status line (best result, score bar, attempt facts) instead of four big numbers
- Problem tables: a solve-status icon per problem (its best result); the hover Start column goes
- Difficulty shows as 1–3 signal bars; collapsed sidebar items are 32px squares; Discard is red
- Log form: the start day comes from a Calendar popover (also the export's From/To), time taken is typed as h:mm:ss, picked answers turn blue

**Done when:** picking, editing and deleting attempts work at every width without rows expanding; statuses, dates and durations round-trip.

### 31 · demo-data
- `make demo` gives a dozen classics (Two Sum, LRU Cache, Merge Intervals…) a quarter of the practice, real solutions in several languages, markdown notes, and on five of them a think-aloud recording read aloud by macOS's `say`, its transcript timed to the speech (silence where `say` is missing)

- What the demo showed up: the dashboard's totals become one progress line (solved, a bar split by difficulty, attempts and streak); the Radar topic view goes; recordings play from a waveform; each attempt in a problem's list leads with its solve-status icon; an attempt's Edit, Copy for LLM and Delete are icon buttons instead of a ⋯ menu; the export's Copy for LLM sits on the preview it copies; the Rodeo logo replaces the "R" mark and is the favicon; long code lines scroll inside the editor on phones

**Done when:** every screen looks lived-in on demo data: tables, sheets with code, notes and transcripts, dashboard, export.

### 32 · dashboard-overview
- The dashboard is rebuilt as an overview: a headline panel (solved, readiness, attempts this week, streak, with sparklines), an activity heatmap of up to a year beside an Up next list of problems marked "Not yet" (each with Redo), What trips you up beside time to solve vs target, then every topic in a table, weakest first, with the map as its second view
- `/api/stats` adds attempts per day, newly solved, readiness per week, 30-day solve medians with their targets, and the redo list
- The weekly area charts leave the dashboard (a category's score trend stays on its page); the topic grid gives way to the table

**Done when:** the dashboard reads at a glance at 375 / 768 / 1280+ in both themes, with and without attempts, and Redo starts an attempt.

### 33 · readiness-score
- A single easy no longer makes a topic Interview-ready: topic scores become quality × coverage, where quality is roughly the share of new problems you'd solve on your own, in time (first tries count most, redos by how long since you saw the problem), and Interview-ready needs the target covered and two mediums or hards on your own, in time, on the first try (see "Topic score")
- Each problem is scored under one topic: NeetCode's for the 420 problems on its lists, otherwise the most specific; Readiness averages every topic, unstarted ones as 0; Intervals' tag fixed (`sweep-line`)
- Start times in the future are rejected
- Category page: Rating leads, then Score, Quality and Coverage; an Interview-ready checklist; "Counts toward X" on problems scored elsewhere
- Demo: each topic gets an aptitude, new practice picks unseen problems, redos favour "Not yet" ones a week or more later, and skill plateaus for the last two months, so ratings spread from Learning to Interview-ready

**Done when:** the learner types and every loophole the reviews found are tests, NeetCode problems land on NeetCode's topics, the checklist always agrees with the rating, one easy solve reads Learning, and the demo shows every rating.

### 34 · docker
- One image: the frontend built with Vite, served by the backend alongside the API; unknown paths fall back to `index.html` for client-side routes, `/api/*` still 404s
- `compose.yaml` runs it at `127.0.0.1:8080` (this machine only, 8000 left for `make dev`) with `data/` mounted, so the database, audio, backups and the Whisper model are the same ones `make dev` uses
- `make docker` passes the host's time zone, since days and streaks are local; plain `docker compose up` reads `TZ` from `.env` and falls back to UTC

**Done when:** `make docker` serves the app at :8080 on your data, deep links load, and `make check` passes.

### 35 · review-schedule
- Due dates for problems you didn't solve cleanly (see "Review schedule"); `next_due` and each item's due date and days late on `/api/stats`
- Dashboard: Up next becomes **Due for review**: up to 3 a day, most days late first, each with its due date ("Due Oct 12 · 2 days late", in words, not only color) and Redo, the aside showing how many are due. A problem with a running attempt drops out, and Redo elsewhere waits until that attempt is logged or discarded. Over 9 due, a line suggests logging fewer new problems until they drain. Empty: when the next one is due, "3 reviewed today" once the day's are done, or "Nothing to review. Problems you don't solve cleanly come back here."
- Problems page: a **Due** filter (`due=true`, its own section in the Filter menu), listing every problem due, uncapped
- Retrieval practice: from Start until the attempt is logged or discarded, the problem's sheet hides its past attempts (code, notes, recordings, answers, best score, Copy for LLM) and its topic badges when it has past attempts, with a `role="status"` line saying they come back when you finish and to skip LeetCode's own past submissions
- SPEC, DESIGN (Up next → Due for review) updated
- Not in this step: offering an unsolved problem with the same pattern instead of the redo (better for transfer: Gick & Holyoak 1983), a note prompt asking why the approach failed, and the editorial after a failed review

**Done when:** each rule is a test (first try clean or not, help, solution, slow, Not yet, an early redo, cramming, a late success, the cap, Known and losing it, null duration and answer, attempts reordered by an edited date, the sort, the 3-a-day count, a problem first tried today), a simulation of an average learner at one new problem a day keeps the backlog from growing, a running attempt hides past work, and `make check` passes.

### 36 · up-next
- `plans` and `plan_items` (migration seeds the one "Up next" plan); `GET /api/queue`, `PUT /api/queue {problem_ids}`, `GET /api/queue/prompt` (the copy text), `POST /api/queue/preview {text}` (the reply's rows matched to the catalog; applies nothing, and the dialog works out the changes). Logging an attempt removes its problem (see "Up next")
- **Up next** page at `/queue`, in the nav after Dashboard: a **Next** panel with the first problem and Start attempt (dropping a row on it makes that one next), then **After that**, 44px rows whose position turns into a drag handle on hover or focus, with a ⋯ menu (Do next, Remove). Drag (`@dnd-kit/sortable`: touch after a 200ms press so the page still scrolls, 40px handle on phones); keyboard: Tab to the handle, Space picks up, ↑/↓ move, Space drops, Esc cancels, each move announced ("Moved to 2 of 9"), focus kept on the moved row. Topic drops below 1024px, difficulty below 768px
- Title row: **Plan with LLM** (outline) opens a dialog: Copy for LLM, then: a mono textarea, autofocused, with an example reply and what Rodeo reads, then the preview with Apply (primary) and Cancel; a reply that can't be read shows its message inline in `hard`
- Problem sheet: an icon toggle beside Start attempt, "Add to Up next" / "In Up next · #3"
- Problem rows (Problems, a category, Up next): right-click, or long-press on touch, for Start attempt, Do next, Add to Up next or Remove from Up next, and Open in LeetCode; the same menu sits behind a ⋯ that shows on hover from 768px. Adding toasts "Added to Up next · #6" with View, the others Undo
- Toast gains an action slot for Undo
- Reviews due come onto the page: the first is Next (Redo, aside "Due for review"), the rest a **Due for review** node of rows with Redo.
- Empty (nothing due or queued): "Nothing due and nothing lined up. Plan with an LLM, or add problems from their sheet." with Plan with LLM. Loading: skeleton. Error: "Couldn't load Up next: <reason>" with Try again
- Demo seeds a few unseen problems into Up next (and migrates its copy first, so a database from before this step works)
- SPEC, DESIGN (nav, Up next page, paste dialog) updated
- Not in this step: the queue head on the dashboard and in the Log attempt palette, "Next: X · Start" in the logged toast, a stored goal or date, named plans, a session runner, a `.txt` download for Copilot's 4,000-character limit, a file drop for Codex CLI or Claude Code

**Done when:** the prompt builder (sections, the cap and its drop order) and the reply parser (fences, prose around it, repairs, the last block winning, cut off, wrong version, unknown slug with its suggestion, slug and number disagreeing, duplicates, Premium, Known, over 30, no change) are tests, logging removes from the queue and discarding doesn't, a real reply from free ChatGPT, Claude.ai and Gemini each applies, drag and keyboard reorder work at 375 / 768 / 1280 in both themes, and `make check` passes.

### 37 · lean-backups
- A daily backup is skipped when nothing changed since the newest backup: each manifest stores a fingerprint of the rows (SQLite's dump, so page layout and startup writes that change nothing don't count) and the audio files' names and sizes. A before-restore backup is always made
- The newest 10 kept, of either kind; a restore never prunes the backup it is reading
- Settings copy: "once a day when something changed, and keeps the last 10"

**Done when:** an unchanged day makes no backup, a new attempt or recording does, an older backup without a fingerprint counts as changed, and `make check` passes.

### 38 · readme
- README rewritten for a first-time reader: what Rodeo does, how to run it (Docker or directly), a four-step how-to, shortcuts, data and backups, dev commands
- Shortcuts fixed to the real ones (`L`, `F`, `/`, `[`); the catalog sync is in Settings
- Settings: delete a single backup; a Danger zone deletes everything (problems, attempts, recordings, backups) after a confirm, and the browser's drafts with it
- From a review of the whole codebase: writes from another site are refused (the API has no login, so any open page could have wiped the data), sync follows a renamed LeetCode slug by its number, the dashboard refreshes after an attempt is edited, deleted, discarded or started, a retried audio chunk replaces its first try, a render error shows a reload screen, and `make check` builds the frontend

**Done when:** someone new can run the app and log an attempt from the README alone.

### 39 · polish
- The attempt sheet no longer scrolls sideways when pasted code has long lines; the editor scrolls instead
- Activity heatmap: each day's tooltip shows its date, attempts and problems solved (stats gain `solved_days`); shades step at 1, 2, 3–4 and 5+ attempts

**Done when:** a long pasted line stays inside the editor, hovering a day shows its counts, and `make check` passes.

### 40 · readme-preview
- The README opens with the dashboard (linking to the how-to video), a link to the video, and two smaller screenshots: logging an attempt and Plan with LLM
- Screenshots are frames from `docs/how-to.mp4`, in `docs/screenshots/`

**Done when:** someone on the repo page can see what Rodeo looks like before cloning it.

### 41 · demo-mode
- `RODEO_DEMO=1` runs a public demo on made-up data: it builds the starting data at startup and daily from a bundled catalog (`app/data/demo_catalog.json.gz`, `make demo-catalog`) and skips restore, backups and transcription
- Each visitor gets a private copy of the database on their first change, tied to a `rodeo_demo` cookie; reads before that use the shared starting data, read-only. Copies idle an hour are deleted, at most 100 exist, and a full demo hands the idlest one (10+ minutes) to a newcomer or says it's busy
- Off in the demo: reset, restore and delete backup, LeetCode sync, audio upload and transcription retry. Bodies over 256 KB, a copy grown by 5 MB, and a 21st custom problem are refused
- Think-aloud clips are named by problem slug and come from `app/data/demo_audio` when saved there (`make demo-clips`, Mac), else `say`, else silence
- `GET /api/config` tells the frontend; the demo shows a banner (with a "Run your own copy" link from `RODEO_DEMO_REPO_URL`), hides the mic and auto-record, and trims Settings to one line
- `render.yaml` deploys it on Render's free plan; the image listens on `$PORT`

**Done when:** two browsers on the demo never see each other's changes, local use is unchanged with the flag unset, and `make check` passes.

---

## Decisions

- **Whisper model:** `small.en` (CPU, int8), downloaded to `data/models` on first use. Override with `RODEO_WHISPER_MODEL=medium.en` for more accuracy at ~2–3x the time.
