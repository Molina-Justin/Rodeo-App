# Rodeo

A practice tracker for LeetCode interview prep. You log every attempt, and Rodeo tells you how ready you are, topic by topic, and what to solve next.

It runs on your own computer, for one person. Nothing leaves your machine.

**Try it:** [rodeo-demo.onrender.com](https://rodeo-demo.onrender.com) is a hosted demo with made-up data. It runs on Render's free plan, so the first visit can take about a minute to wake up.

[![The Rodeo dashboard: readiness, problems solved, attempts this week, activity, and problems due for review](docs/screenshots/dashboard.jpg)](docs/how-to.mp4)

▶ [Watch the one-minute how-to video](docs/how-to.mp4)

<p>
  <img src="docs/screenshots/log-attempt.jpg" width="49%" alt="Logging an attempt: how it went, what tripped you up, and notes">
  <img src="docs/screenshots/plan-with-llm.jpg" width="49%" alt="Plan with LLM: reviewing the changes a chat LLM made to the queue">
</p>

## What it does

- **Logs each attempt.** The time it took, how it went, what tripped you up, your code, notes, and an optional voice recording that gets transcribed.
- **Scores each topic.** The score is how likely you'd solve a new problem in that topic on your own and in time. First tries count most. Readiness is the average across all 18 topics.
- **Brings problems back.** Anything you didn't solve cleanly comes back for review, spaced further apart each time, until it sticks.
- **Keeps a list of what's next.** Reviews come first, then your own queue. You can have any chat LLM (ChatGPT, Claude, Gemini) plan the queue for you. No API keys needed.
- **Exports for an LLM.** Copy any set of attempts as Markdown and paste it into a chat for feedback.

## Run it

You need one of these two setups.

### Option 1: Docker

Needs [Docker Desktop](https://www.docker.com/products/docker-desktop/), nothing else. In the Rodeo folder, run:

```sh
docker compose up -d --build
```

Open http://localhost:8080. To stop it, run `docker compose down`.

Days and streaks follow your time zone, which Docker can't see. Tell it once: make a file named `.env` next to `compose.yaml` with your zone from [this list](https://en.wikipedia.org/wiki/List_of_tz_database_time_zones), then run the command above again.

```
TZ=America/New_York
```

### Option 2: Run it directly

Needs [uv](https://docs.astral.sh/uv/) (it installs Python for you), Node 20.19 or newer, and [pnpm](https://pnpm.io/installation).

```sh
make setup
make dev
```

Open http://localhost:5173.

### First time only

Go to **Settings** and click **Sync from LeetCode**. It loads the full problem list and takes about 20 seconds.

## How to use it
Watch the [one-minute how-to video](docs/how-to.mp4), or read the steps below.


### 1. Start a problem

Open **Problems**, find one (press `/` to search), and click **Start attempt**. LeetCode opens in a new tab and the clock starts.

### 2. Log it

When you're done, come back and click **Log attempt** (or press `L`). Answer three quick questions, paste your code, and add a note if you want. Click the mic beside Start attempt to record yourself thinking out loud.

### 3. See what's next

**Up next** shows the one problem to do now. Reviews that are due come first, then your queue. Drag to reorder.

To have an LLM plan it: click **Plan with LLM**, then **Copy for LLM**. Paste that into any chat, add your goal ("Google onsite in 6 weeks"), and paste the reply back. You see every change before anything is saved.

### 4. Check a topic

Click any topic on the dashboard to see its score over time, what it still needs to reach Interview-ready, and every problem you've tried there.

## Keyboard shortcuts

| Key | Does |
| --- | --- |
| `L` | Log an attempt |
| `F` | Open the running attempt |
| `/` | Search problems |
| `[` | Show or hide the sidebar |

## Your data

Everything is in the `data/` folder: the database, your recordings and the transcription model. It's not tracked by git.

Rodeo backs it up once a day when something changed and keeps the last 10. You can restore or delete one from **Settings**. **Delete all data**, at the bottom of Settings, wipes everything, backups included. To keep the data somewhere else, set `RODEO_DATA_DIR`.

Recordings are transcribed on your computer with Whisper. The model (about 500 MB) downloads the first time you record. For better accuracy at 2 to 3 times the wait, set `RODEO_WHISPER_MODEL=medium.en`.

## For development

| Command | Does |
| --- | --- |
| `make dev` | Runs the backend (port 8000) and frontend (port 5173) with live reload |
| `make check` | Lint, tests, type-check and a frontend build. Run it before every commit |
| `make demo` | Runs the app on made-up data in `data/demo`. Your own data isn't touched |
| `make demo-catalog` | Saves LeetCode's problem list for the hosted demo. Commit the result |
| `make demo-clips` | Records the hosted demo's think-aloud clips with `say` (Mac only). Commit the result |
| `make sync-problems` | Syncs the LeetCode problem list from the terminal |
| `make api-types` | Regenerates the frontend's API types after you change the backend |

### Hosted demo

`RODEO_DEMO=1` runs Rodeo as a public demo: it builds made-up practice data at startup and every day, gives each visitor a private copy on their first change (deleted after an hour idle), and turns off backups, recording, transcription and LeetCode sync. Point `RODEO_DATA_DIR` at an empty folder; it refuses a folder with your own attempts. `RODEO_DEMO_REPO_URL` sets the banner's "Run your own copy" link. `render.yaml` deploys it on Render's free plan.

More detail lives in these files:

- [docs/SPEC.md](docs/SPEC.md): what the app does
- [docs/PLAN.md](docs/PLAN.md): how it's built, step by step, and how the scores work
- [DESIGN.md](DESIGN.md): the design system
- [AGENTS.md](AGENTS.md): rules for working in this repo

Built with React, TypeScript and Tailwind on the front, FastAPI and SQLite on the back.
