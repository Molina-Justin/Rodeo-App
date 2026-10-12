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

- Totals: solved by difficulty, attempts over time, streak.
- Per category: easy / medium / hard counts, score, rating.
- Charts: attempts per day/week, score trend per category, time-to-solve trend.
- Score derived from questionnaire answers (result, help, time vs. difficulty). Formula in `docs/PLAN.md`.

## Problem view

- Problem metadata + all attempts in order.
- Each attempt: questionnaire answers, code, notes, audio playback, transcript.

## LLM export ("Copy for LLM")

Scopes:
- One attempt
- All attempts for one problem
- All attempts for one category
- All attempts for selected categories (multi-select) or all

Output: Markdown/structured text with problem metadata, questionnaire, code, notes, and timestamped transcript. Copied to clipboard.
