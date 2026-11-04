# Rodeo — DSA Interview Practice Tracker

Single-user, local app to log LeetCode attempts, track progress over time, and export attempt data for LLM review.

## Stack

- **Frontend:** React + TypeScript + Vite + Tailwind
- **Backend:** Python (FastAPI) + SQLAlchemy + SQLite
- **Transcription:** local `faster-whisper`, word-level timestamps, run as a background job
- **No auth** — runs on localhost

## Problem catalog

- Synced from LeetCode's public GraphQL endpoint (`leetcode.com/graphql`, unofficial).
- Stored per problem: id, title, slug, URL, difficulty, acceptance rate, topic tags, paid-only flag.
- LeetCode tags map onto NeetCode-style categories (Arrays & Hashing, Two Pointers, Sliding Window, Stack, Binary Search, Linked List, Trees, Tries, Heap / Priority Queue, Backtracking, Graphs, Advanced Graphs, 1-D DP, 2-D DP, Greedy, Intervals, Math & Geometry, Bit Manipulation).
- Manual re-sync button; custom problems allowed.

## Logging an attempt

1. Pick a problem → **Start attempt**: opens the LeetCode URL in a new tab and starts a timer. Optional audio recording starts in-browser.
2. Come back → **Finish**: timer stops, form prefilled with duration + date (both editable).
3. Questionnaire (three answers, all required):
   - How did it go? Solved on my own / Solved with help / Used a solution / Didn't finish
   - Could you solve it again next week without help? Yes / Probably / Not yet
   - What tripped you up? Any of: understanding the problem, finding the approach, edge cases, writing the code, time or space complexity, finishing in time; or Nothing
4. Code snippet (code editor with syntax highlighting).
5. Notes, optional behind "Add a note" (Tiptap editor: bold, italics, lists, code; stored as markdown).
6. **Log** → saved; audio (if any) queued for transcription. UI shows "processing", then the transcript.

## Transcripts

- UI shows plain transcript text only.
- Word/segment timestamps are stored and included only in LLM exports (pauses, stutters, pacing).

## Dashboard

- Headline: problems solved (and newly solved in 30 days), readiness (every topic's average score, unstarted ones as 0, and its trend), attempts this week, streak.
- Activity: attempts per day, as many weeks as fit, up to a year.
- Due for review: problems you didn't solve cleanly (on your own, in time, not "Not yet") come back to be solved again from memory, spaced further apart each time you get them, until they stick; up to 3 a day, most days late first, with a button to redo each. The Problems page filters to every problem due. Rules in `docs/PLAN.md` "Review schedule".
- What trips you up and median time to solve vs target, over the last 30 days.
- Per category: easy / medium / hard counts, score, rating, its last 8 weeks and the change over them; as a table (weakest first) or the roadmap map.
- A category's score estimates how likely you'd solve a new problem in it on your own, in time: first tries count most, help and slow solves count less, redos of problems you've seen count little, practice fades after a month off, and too few solved problems can't score high. Interview-ready also needs two mediums or hards solved on your own, in time, on the first try. Each problem counts toward one topic (NeetCode's where it has one). Readiness averages every topic.
- A category's page: its score, rating and trend; reviews due in it; the three things Interview-ready needs, each against its target; and its problems.
- Score derived from questionnaire answers (result, help, time vs. difficulty). Formula in `docs/PLAN.md`.

## Up next

- One answer to "what do I solve now?": Next is the first review due, else the top of your queue, with Redo or Start attempt. Then the other reviews due and your queue (add one from its sheet, drag to reorder or use the keyboard, Do next, Remove; logging an attempt on a queued problem takes it off). Rodeo doesn't pick new problems itself; that's the LLM plan's job.
- Plan with LLM, free and without API keys: Copy for LLM copies a prompt with your topic scores, queue, due reviews and recent attempts; paste it into any chat (ChatGPT, Claude.ai, Gemini), fill in your goal, then paste the reply back. Rodeo shows what it would add, remove and move, and changes nothing until you apply it. Rules in `docs/PLAN.md` "Up next".

## Problem view

- Problem metadata + all attempts in order. A toggle beside Start attempt adds it to Up next or takes it off. While an attempt on it is running, past attempts and its topics are hidden, so it's solved from memory.
- Each attempt: questionnaire answers, code, notes, audio playback, transcript.

## LLM export ("Copy for LLM")

Scopes:
- One attempt
- All attempts for one problem
- All attempts for one category
- All attempts for selected categories (multi-select) or all

Output: Markdown/structured text with problem metadata, questionnaire, code, notes, and timestamped transcript. Copied to clipboard.
