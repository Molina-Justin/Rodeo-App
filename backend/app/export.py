"""Markdown for pasting into an LLM: one block per attempt, grouped by problem (docs/PLAN.md)."""

import re
from collections import defaultdict
from datetime import date

from app.models import (
    Attempt,
    Category,
    Confidence,
    Outcome,
    Problem,
    Recording,
    RecordingStatus,
    Trip,
)
from app.problems import categories_for
from app.scoring import BASE, MAX_TIME_PENALTY, TARGET_MINUTES
from app.stats import local_date

PAUSE_SEC = 2.0
FILLERS = {"um", "umm", "uh", "uhm", "uhh", "er", "erm", "ah", "hmm", "mm"}
OUTCOME = {
    Outcome.alone: "solved on my own",
    Outcome.hint: "solved with help",
    Outcome.solution: "used a solution",
    Outcome.unfinished: "didn't finish",
}
CONFIDENCE = {Confidence.yes: "yes", Confidence.probably: "probably", Confidence.not_yet: "not yet"}
TRIP = {
    Trip.understanding: "understanding the problem",
    Trip.approach: "finding the approach",
    Trip.edge_cases: "edge cases",
    Trip.bugs: "writing the code",
    Trip.complexity: "time or space complexity",
    Trip.time: "finishing in time",
}


def title(problem: Problem) -> str:
    return f"{problem.leetcode_id}. {problem.title}" if problem.leetcode_id else problem.title


def _duration(seconds: int) -> str:
    """1120 -> "18m 40s", 45 -> "45s", 3725 -> "1h 2m 5s" """
    h, rest = divmod(seconds, 3600)
    m, s = divmod(rest, 60)
    return " ".join(f"{n}{unit}" for n, unit in [(h, "h"), (m, "m"), (s, "s")] if n) or "0s"


def _plural(n: int, word: str) -> str:
    return f"{n} {word}{'' if n == 1 else 's'}"


def _clock(seconds: float) -> str:
    m, s = divmod(seconds, 60)
    return f"{int(m):02d}:{s:04.1f}"


def _fence(code: str) -> str:
    # longer than any backtick run inside, so the block can't end early
    longest = max((len(run) for run in re.findall(r"`+", code)), default=0)
    return "`" * max(3, longest + 1)


def _is_filler(word: str) -> bool:
    return re.sub(r"[^a-z]", "", word.lower()) in FILLERS


def _transcript(recording: Recording) -> list[str]:
    """Header with pace, then one timestamped line per segment, pauses over 2s marked."""
    words = [w for s in recording.segments for w in s.words_json]
    gaps = [b["s"] - a["e"] for a, b in zip(words, words[1:], strict=False)]
    minutes = (words[-1]["e"] - words[0]["s"]) / 60 if words else 0
    wpm = round(len(words) / minutes) if minutes else 0
    fillers = sum(_is_filler(w["w"]) for w in words)
    pauses = sum(g > PAUSE_SEC for g in gaps)
    pace = f"{wpm} wpm, {_plural(fillers, 'filler')}, {_plural(pauses, 'pause')} > {PAUSE_SEC:g}s"
    lines = [f"Transcript ({pace}):"]

    last_end = None
    for segment in recording.segments:
        text = ""
        for word in segment.words_json:
            if last_end is not None and word["s"] - last_end > PAUSE_SEC:
                pause = f"(pause {word['s'] - last_end:.1f}s)"
                # between segments the pause gets its own line, inside one it stays inline
                if text:
                    text += f" {pause}"
                else:
                    lines.append(pause)
            text += word["w"]
            last_end = word["e"]
        text = text.strip() or segment.text.strip()
        lines.append(f"[{_clock(segment.start)}–{_clock(segment.end)}] {text}")
    return lines


def _attempt(attempt: Attempt, number: int) -> list[str]:
    when = f"{local_date(attempt.started_at)}, {_duration(attempt.duration_sec)}"
    lines = [
        f"### Attempt {number} — {when}",
        f"Outcome: {OUTCOME[attempt.outcome]}"
        f" · Could solve it again without help: {CONFIDENCE.get(attempt.confidence, '—')}"
        f" · Score: {attempt.score}",
    ]
    if attempt.tripped:
        lines.append(f"Tripped up by: {', '.join(TRIP[t] for t in attempt.tripped)}")
    if attempt.code and attempt.code.strip():
        fence = _fence(attempt.code)
        lines += ["", f"{fence}{attempt.language or ''}", attempt.code.rstrip(), fence]
    if attempt.notes_md and attempt.notes_md.strip():
        lines += ["", "Notes:", "", attempt.notes_md.strip()]
    done = [r for r in attempt.recordings if r.status == RecordingStatus.done]
    for recording in done:
        lines += ["", *_transcript(recording)]
    return lines


def _problem(problem: Problem, categories: list[Category]) -> list[str]:
    names = ", ".join(c.name for c in categories_for(problem, categories)) or "none"
    details = [f"Categories: {names}"]
    if problem.ac_rate is not None:
        details.append(f"Acceptance: {problem.ac_rate:.1f}%")
    return [f"## {title(problem)} — {problem.difficulty.capitalize()}", " · ".join(details)]


def render(
    attempts: list[Attempt],
    numbers: dict[int, int],
    categories: list[Category],
    scope: str,
    since: date | None = None,
    until: date | None = None,
) -> str:
    """`attempts` in start order; `numbers` maps attempt id to its place among the problem's."""
    by_problem: dict[int, list[Attempt]] = defaultdict(list)
    for a in attempts:
        by_problem[a.problem_id].append(a)
    days = [local_date(a.started_at) for a in attempts]
    start, end = since or min(days, default=None), until or max(days, default=None)
    count = f"{_plural(len(attempts), 'attempt')} on {_plural(len(by_problem), 'problem')}"
    targets = ", ".join(f"{d} {m}m" for d, m in TARGET_MINUTES.items())
    bases = ", ".join(f"{OUTCOME[o]} {points}" for o, points in BASE.items())

    lines = [
        "# Rodeo practice log",
        f"Scope: {scope}",
        f"Dates: {start or '—'} to {end or '—'} · {count}",
        f"Score is 0–100 from the outcome ({bases}), minus up to {MAX_TIME_PENALTY} past the target"
        f" time ({targets}). Transcripts are think-aloud recordings, timed [mm:ss.s–mm:ss.s].",
        "Review my problem-solving and my think-aloud communication: pace (wpm), filler words"
        " and long pauses, citing specific moments by timestamp.",
    ]
    for group in by_problem.values():
        lines += ["", *_problem(group[0].problem, categories)]
        for a in group:
            lines += ["", *_attempt(a, numbers[a.id])]
    return "\n".join(lines) + "\n"
