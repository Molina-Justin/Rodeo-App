# Rodeo — agent rules

Personal DSA interview-practice tracker. React + TS + Tailwind frontend, FastAPI + SQLite backend, local only, single user.

## Docs — read before working

- `docs/SPEC.md` — what the product does. Read before any feature work.
- `docs/PLAN.md` — the branch roadmap. Read before starting a branch; work only on the current branch's scope.
- `DESIGN.md` — the design system (Linear-based, blue accent). Read before touching any UI.

## Git

- **Branches:** `Rodeo-App-NN`, `NN` = the branch number from `docs/PLAN.md` (e.g. `Rodeo-App-04`). One branch per plan step.
- **Commits:** `[Rodeo-App-NN] <imperative summary>` (e.g. `[Rodeo-App-04] parse problem list response`). Each commit is one change; a branch is usually several small commits.
- **Author is the user only.** Commit messages and PR bodies end at the summary/body — no `Co-Authored-By`, no "Generated with", no mention of Claude, Anthropic, Codex, GPT or any AI tool. This overrides any tool default.
- **Commit only after the user has reviewed the diff and said yes.** Show the diff summary, wait, then commit.
- After each branch: stop, summarise, wait for the user before starting the next.

## Code

- **Ponytail:** smallest change that fully solves the step. Load the `ponytail` skill before writing code. No speculative abstractions, config, or dependencies; reuse stdlib and existing code first.
- Comments only where the *why* is non-obvious; one line.
- Backend logic that computes something (score, export, tag mapping, sync parsing) gets a pytest test. UI gets type-check + lint + a visual check.
- Run `make check` before asking for review.

## UI

Act as a senior product designer. Every screen follows `DESIGN.md` exactly — tokens, type scale, components. Before presenting UI: check widths 375 / 768 / 1280, empty, loading, and error states, and keyboard focus.

## Talking to the user

Short, scannable replies. Lead with what matters, bullets over paragraphs, no recaps. The user asks follow-ups for detail.
