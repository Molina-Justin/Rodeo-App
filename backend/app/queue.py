"""Up next: the copy-out prompt for an LLM and reading its reply back (docs/PLAN.md "Up next")."""

import difflib
import json
import re
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.export import CONFIDENCE, OUTCOME, TRIP, title
from app.models import Attempt, PlanItem, Problem
from app.review import local_date, logged_attempts, schedules
from app.scoring import BASE, MAX_TIME_PENALTY, RATING_BELOW, READY, TARGET_MINUTES
from app.stats import build_stats

UP_NEXT = 1  # the one plan, seeded by its migration
MAX_CHARS = 24_000  # about 6k tokens, inside free ChatGPT's and Gemini's windows
MAX_ITEMS = 30
MAX_DUE = 10
WHY_CHARS = 140
SUMMARY_CHARS = 600
NOT_FOUND = "Couldn't find a complete plan in the reply. Ask the chat to send only the JSON block."
# what the prompt's budget gives up first: Known problems, then recent attempts, then their detail
FALLBACKS = [
    (True, 20, True),
    (False, 20, True),
    (False, 10, True),
    (False, 5, True),
    (False, 5, False),
]
SMART = str.maketrans({"“": '"', "”": '"', "„": '"', "‘": "'", "’": "'", "\ufeff": ""})
# a JSON string (kept), a // comment or a trailing comma (dropped)
LOOSE = re.compile(r'("(?:\\.|[^"\\])*")|//[^\n]*|,(?=\s*[}\]])')


def queue_ids(session: Session) -> list[int]:
    return list(
        session.scalars(
            select(PlanItem.problem_id)
            .where(PlanItem.plan_id == UP_NEXT)
            .order_by(PlanItem.position)
        )
    )


def _ref(problem: Problem) -> str:
    return f"{problem.leetcode_id} {problem.slug}" if problem.leetcode_id else problem.slug


def _label(rating: str) -> str:
    return rating.replace("_", "-").capitalize()


def _attempt(a: Attempt, tripped: bool) -> str:
    p = a.problem
    minutes = f"{a.duration_sec // 60}m" if a.duration_sec else "—"
    line = (
        f"{local_date(a.started_at)} · {_ref(p)} · {p.difficulty[0].upper()}"
        f" · {OUTCOME[a.outcome]} · {minutes}/{TARGET_MINUTES[p.difficulty]}m"
        f" · could redo: {CONFIDENCE.get(a.confidence, '—')}"
    )
    if tripped and a.tripped:
        line += f" · tripped: {', '.join(TRIP[t] for t in a.tripped)}"
    return line


def prompt(session: Session, now: datetime) -> str:
    """Everything a chat needs to reorder the queue, under MAX_CHARS."""
    today = local_date(now)
    stats = build_stats(session, now)
    attempts = logged_attempts(session)
    reviews = schedules(attempts)
    problems = {a.problem_id: a.problem for a in attempts}

    last: dict[str, date] = {}
    for a in attempts:
        if topic := stats.topic_of.get(a.problem_id):
            last[topic] = local_date(a.started_at)
    topics = []
    for c in stats.categories:
        if c.score is None:
            continue
        solved = "/".join(str(n.solved) for n in c.counts.values())
        ago = f" · {(today - last[c.slug]).days}d ago" if c.slug in last else ""
        topics.append(f"{c.name} {c.score} {_label(c.rating)} · solved {solved}{ago}")
    if unstarted := [c.name for c in stats.categories if c.score is None]:
        topics.append(f"Unstarted: {', '.join(unstarted)}")

    ids = queue_ids(session)
    queued = {p.id: p for p in session.scalars(select(Problem).where(Problem.id.in_(ids)))}
    queue = [
        f"{i}. {_ref(queued[pid])} · {queued[pid].difficulty.capitalize()}"
        for i, pid in enumerate(ids, 1)
    ]
    due = sorted((r.due, pid) for pid, r in reviews.items() if r.due is not None and r.due <= today)
    due_lines = [
        f"{_ref(problems[pid])} · {problems[pid].difficulty.capitalize()} · "
        + (f"{(today - day).days} days late" if day < today else "due today")
        for day, pid in due[:MAX_DUE]
    ]
    known = [_ref(problems[pid]) for pid, r in reviews.items() if r.due is None]
    newest = attempts[::-1]

    bases = ", ".join(f"{OUTCOME[o]} {points}" for o, points in BASE.items())
    targets = ", ".join(f"{d} {m}m" for d, m in TARGET_MINUTES.items())
    bands = " · ".join(f"{_label(r)} under {limit}" for limit, r in RATING_BELOW)
    head = [
        "# Rodeo study plan request (v1)",
        "I practise LeetCode for coding interviews and log every attempt in Rodeo, an app on my"
        " computer. Plan the order of my next problems from my results below. Rodeo checks every"
        " problem you name against its catalog.",
        "",
        'Goal: <write your goal here, e.g. "Google onsite in 3 weeks, 2 problems a day">',
        f"Today: {today}",
        "",
        "Rules:",
        "- Reply with the WHOLE new queue, in the order I should do them,"
        f" at most {MAX_ITEMS} problems.",
        "- Name each problem by its LeetCode URL slug (the part after leetcode.com/problems/)"
        " and its LeetCode number.",
        "- Keep queue problems that still help, drop ones that don't, and add problems for my"
        " weak topics. Prefer the NeetCode 150.",
        "- Don't add problems listed under Known. Problems due for review are fine to include.",
        "- No Premium problems.",
        "- Don't ask me questions. If the goal is blank, plan for interview readiness in general."
        ' State your assumptions in "summary".',
        "- Reply with one ```json block in exactly this shape:",
        '{"rodeo_plan": 1, "summary": "<2 sentences>",'
        ' "items": [{"slug": "<slug>", "id": <number>, "why": "<under 15 words>"}]}',
        "",
        "## How Rodeo scores",
        f"Attempt 0–100: {bases}; minus up to {MAX_TIME_PENALTY} past the target time ({targets}).",
        "Topic 0–100: roughly the chance I'd solve a new problem in it on my own, in time."
        f" {bands} · Interview-ready {READY}+.",
        "",
        "## Topics (score · rating · solved easy/medium/hard · last practised)",
        *topics,
        "",
        "## Current queue",
        *(queue or ["(empty)"]),
        "",
        "## Due for review (most days late first)",
        *(due_lines or ["(none)"]),
    ]
    for with_known, recent, tripped in FALLBACKS:
        lines = [
            *head,
            "",
            "## Recent attempts (newest first: date · problem · difficulty · outcome"
            " · time/target · could redo it next week)",
            *([_attempt(a, tripped) for a in newest[:recent]] or ["(none)"]),
        ]
        if with_known and known:
            lines += ["", "## Known: solved cleanly, don't add", ", ".join(known)]
        text = "\n".join(lines) + "\n"
        if len(text) <= MAX_CHARS:
            break
    return text


class ReplyItem(BaseModel):
    slug: str
    id: int | None = None
    why: str | None = None


class Reply(BaseModel):
    rodeo_plan: Literal[1]
    summary: str | None = None
    items: list[ReplyItem]


def _objects(text: str) -> list[str]:
    """Every top-level {…}; quotes only count inside one, so prose around it can't unbalance it."""
    found, depth, start, in_string, escaped = [], 0, 0, False, False
    for i, ch in enumerate(text):
        if in_string:
            if escaped:
                escaped = False
            elif ch == "\\":
                escaped = True
            elif ch == '"':
                in_string = False
        elif ch == '"' and depth:
            in_string = True
        elif ch == "{":
            start = i if depth == 0 else start
            depth += 1
        elif ch == "}" and depth:
            depth -= 1
            if depth == 0:
                found.append(text[start : i + 1])
    return found


def _repair(raw: str) -> str:
    return LOOSE.sub(lambda m: m.group(1) or "", raw.translate(SMART))


def parse_reply(text: str) -> tuple[Reply, int]:
    """The last valid plan in the reply, and how many valid ones it held. Raises ValueError."""
    plans = []
    for raw in _objects(text):
        if "rodeo_plan" not in raw:
            continue
        # strict first, so a smart quote inside a string survives
        for candidate in (raw, _repair(raw)):
            try:
                plans.append(Reply.model_validate(json.loads(candidate)))
                break
            except ValueError:  # bad JSON and a failed validation both are
                continue
    if not plans:
        raise ValueError(NOT_FOUND)
    return plans[-1], len(plans)


def normalise(slug: str) -> str:
    """ "https://leetcode.com/problems/Two_Sum/description/" -> "two-sum" """
    slug = slug.strip().lower()
    if match := re.search(r"problems/([^/?#\s]+)", slug):
        slug = match.group(1)
    return re.sub(r"[\s_]+", "-", slug.strip("/ "))


def _close(session: Session, slug: str) -> Problem | None:
    slugs = session.scalars(select(Problem.slug)).all()
    match = difflib.get_close_matches(slug, slugs, n=1, cutoff=0.85)
    return session.scalar(select(Problem).where(Problem.slug == match[0])) if match else None


def resolve(session: Session, reply: Reply) -> tuple[list[dict], list[str]]:
    """Each reply item matched to the catalog; anything doubtful starts unchecked with a note."""
    warnings = []
    items = reply.items
    if len(items) > MAX_ITEMS:
        warnings.append(f"The reply listed {len(items)} problems; kept the first {MAX_ITEMS}.")
        items = items[:MAX_ITEMS]
    slugs = {normalise(i.slug) for i in items}
    numbers = {i.id for i in items if i.id}
    by_slug = {p.slug: p for p in session.scalars(select(Problem).where(Problem.slug.in_(slugs)))}
    by_number = {
        p.leetcode_id: p
        for p in session.scalars(select(Problem).where(Problem.leetcode_id.in_(numbers)))
    }
    known = {pid for pid, r in schedules(logged_attempts(session)).items() if r.due is None}

    rows, seen, repeats = [], set(), 0
    for item in items:
        slug = normalise(item.slug)
        problem, note = by_slug.get(slug), None
        if problem and item.id and problem.leetcode_id != item.id:
            other = by_number.get(item.id)
            note = f"The number says {title(other)}" if other else f"No problem {item.id}"
        elif not problem:
            # a mistyped number is another real problem, so a guess is only ever a suggestion
            problem = by_number.get(item.id) or _close(session, slug)
            note = f"Did you mean {title(problem)}?" if problem else "Not in your catalog"
        elif problem.paid_only:
            note = "Premium"
        key = problem.id if problem else slug
        if key in seen:
            repeats += 1
            continue
        seen.add(key)
        rows.append(
            {
                "given": slug,
                "why": item.why[:WHY_CHARS] if item.why else None,
                "problem_id": problem.id if problem else None,
                "checked": problem is not None and note is None,
                "note": note,
                "known": problem is not None and problem.id in known,
            }
        )
    if repeats:
        warnings.append(f"Dropped {repeats} repeated problem{'s' * (repeats > 1)}.")
    return rows, warnings
