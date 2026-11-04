# Rodeo

Personal DSA interview-practice tracker: log LeetCode attempts, see progress by topic, and copy your attempts as markdown for an LLM to review. Local only, single user.

## Requirements

- [uv](https://docs.astral.sh/uv/) (it installs Python 3.12 for you)
- Node 20.19+ or 22.12+, and [pnpm](https://pnpm.io/installation)

## Setup

```bash
make setup
make dev
```

Open http://localhost:5173 (the API runs on :8000). The database is created on first start. Then go to **Problems → Sync from LeetCode** to load the catalog (about 20 seconds).

## Commands

- `make dev`: backend and frontend with reload
- `make check`: lint, format check, tests and type-check; run before a commit
- `make sync-problems`: the LeetCode sync, from the terminal
- `make demo`: the app on made-up attempts in `data/demo`, built from your synced problems, with code, notes and spoken think-aloud recordings on a dozen classics; your own data is untouched
- `make docker`: build and run the app in Docker at http://localhost:8080, on the same `data/`; `docker compose down` stops it
- `make api-types`: regenerate `frontend/src/api/schema.d.ts` after changing the API

## Data

Everything lives in `data/` (gitignored): `rodeo.db`, recorded `audio/`, and the transcription `models/`. Copy the folder to back it up. `RODEO_DATA_DIR` points the app somewhere else.

Transcription uses faster-whisper `small.en` on the CPU. The model downloads to `data/models` the first time a recording is transcribed. Set `RODEO_WHISPER_MODEL=medium.en` for more accuracy at 2–3x the time.

## Keyboard

- `/` search problems
- `S` start an attempt (problem page)
- `F` finish the running attempt

## Docs

- `docs/SPEC.md`: what the app does
- `docs/PLAN.md`: build steps and the score formula
- `DESIGN.md`: the design system
- `AGENTS.md`: rules for working in this repo
