# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

One developer preparing for coding interviews a few months out. Two situations: practice sessions at a desk, with Rodeo beside a LeetCode tab (start, solve, log, then read the dashboard), and quick check-ins between other things to see what's due and how topics are trending. The project may be open-sourced later, so other developers could clone and run it for themselves; each install still has one user.

## Product Purpose

Rodeo turns LeetCode practice into an honest read on interview readiness. It logs every attempt (time, a three-question self-assessment, code, notes, optional audio with a transcript), scores each topic by how likely a new problem in it would be solved alone and in time, and brings back problems that weren't solved cleanly until they stick. Success is knowing what to practice next and trusting the readiness number when the interview date arrives.

## Positioning

- Readiness is estimated from first tries, help, time, and recency, not from a count of solved problems.
- Spaced review is built in: problems not solved cleanly return on a schedule, and past work is hidden during the redo so it's solved from memory.
- LLM review and planning without API keys: Copy for LLM exports attempts, transcripts, and scores to paste into any free chat, and a pasted plan is previewed before anything changes.
- Local and private: no account, no cloud, data stays on the machine.

## Operating Context

- Runs on localhost (`make dev`, or Docker at 127.0.0.1:8080); used in a desktop browser, sometimes a narrow window.
- LeetCode is open in another tab; Start attempt opens it and starts a timer.
- The problem catalog syncs from LeetCode's public GraphQL endpoint; topics map to NeetCode-style categories.
- External LLM chats (ChatGPT, Claude.ai, Gemini) are part of the loop through copy and paste.

## Capabilities and Constraints

- Single user, no auth, SQLite, local Whisper transcription.
- Terminology: attempt, problem, topic/category, readiness, score, rating (Interview-ready), Due for review, Up next, Copy for LLM.
- Score rules live in `docs/PLAN.md`; product behavior in `docs/SPEC.md`. UI copy must match those rules.
- Open: whether and how it is open-sourced.

## Brand Commitments

- Name: Rodeo.
- Voice: plain, direct, sentence case, specific numbers over adjectives. Status in words, not only color.

## Evidence on Hand

- The user's own attempt history in `data/`. No testimonials, users, or benchmarks exist; never invent them.
- Demo data (`make demo`) exists for development only and is generated only when the user asks.

## Product Principles

1. Honest over encouraging: readiness and scores never flatter.
2. Next action first: every screen answers "what should I do now?"
3. Fast logging: finishing an attempt takes seconds, so it always gets logged.
4. Local and keyless: nothing requires an account, a server, or an API key.

## Accessibility & Inclusion

Full keyboard use with visible focus, light and dark themes, readable at 375 / 768 / 1280 widths, and color never the only signal.
