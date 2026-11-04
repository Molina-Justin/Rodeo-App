from dataclasses import dataclass
from datetime import date, datetime, timedelta
from math import ceil

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.models import Attempt, AttemptStatus, Confidence, Outcome
from app.schemas import DueItem, ReviewStats
from app.scoring import GRACE, TARGET_MINUTES

# docs/PLAN.md "Review schedule": problems you didn't solve cleanly come back, spaced out
RELEARN_DAYS = 3
RELEARN_REPEATED_DAYS = 7  # after three solutions or unfinished attempts in a row
GROWTH = 2.5
SLOW_GROWTH = 1.5
HELP_GROWTH = 1.2
MAX_INTERVAL = 120
KNOWN_STREAK = 3
KNOWN_GAP = 14
PER_DAY = 3


def local_date(moment: datetime) -> date:
    # the server runs on the user's machine, so its time zone is theirs
    return moment.astimezone().date()


@dataclass
class Review:
    due: date | None  # None once Known
    interval: float  # days


def clean(a: Attempt) -> bool:
    """Solved on your own, in time, and not "Not yet"; no duration counts as in time."""
    target = TARGET_MINUTES[a.problem.difficulty] * 60
    return (
        a.outcome == Outcome.alone
        and (a.duration_sec is None or a.duration_sec <= GRACE * target)
        and a.confidence != Confidence.not_yet
    )


def schedule(history: list[Attempt]) -> Review:
    """Replay one problem's logged attempts, oldest first."""
    first = history[0]
    known = clean(first)
    last, interval, streak = local_date(first.started_at), float(RELEARN_DAYS), 0
    fails = int(first.outcome in (Outcome.solution, Outcome.unfinished))
    helped = first.outcome == Outcome.hint
    for a in history[1:]:
        day = local_date(a.started_at)
        gap = (day - last).days
        if clean(a):
            # a redo from short-term memory isn't counted, so cramming can't stretch the interval
            if known or gap < max(RELEARN_DAYS, interval / 2):
                continue
            interval = min(MAX_INTERVAL, max(interval, gap * GROWTH))
            streak += 1
            known = streak >= KNOWN_STREAK and gap >= KNOWN_GAP
        elif a.outcome in (Outcome.solution, Outcome.unfinished):
            fails += 1
            interval = RELEARN_REPEATED_DAYS if fails >= 3 else RELEARN_DAYS
        elif a.outcome == Outcome.hint:
            # help again spaces out slowly; help after solving it alone starts over
            interval = (
                max(RELEARN_DAYS, min(interval, gap)) * HELP_GROWTH if helped else RELEARN_DAYS
            )
        else:
            interval = min(MAX_INTERVAL, max(RELEARN_DAYS, min(interval, gap)) * SLOW_GROWTH)
        if not clean(a):
            known, streak = False, 0
        if a.outcome not in (Outcome.solution, Outcome.unfinished):
            fails = 0
        helped = a.outcome == Outcome.hint
        last = day
    return Review(None if known else last + timedelta(days=ceil(interval)), interval)


def schedules(attempts: list[Attempt]) -> dict[int, Review]:
    """Each attempted problem's review, from its logged attempts."""
    histories: dict[int, list[Attempt]] = {}
    for a in sorted(attempts, key=lambda a: a.started_at):
        histories.setdefault(a.problem_id, []).append(a)
    return {problem_id: schedule(history) for problem_id, history in histories.items()}


def logged_attempts(session: Session) -> list[Attempt]:
    return list(
        session.scalars(
            select(Attempt)
            .where(Attempt.status == AttemptStatus.logged)
            .options(selectinload(Attempt.problem))
            .order_by(Attempt.started_at)
        )
    )


def due_ids(session: Session, today: date) -> list[int]:
    return [
        problem_id
        for problem_id, review in schedules(logged_attempts(session)).items()
        if review.due is not None and review.due <= today
    ]


def review_stats(attempts: list[Attempt], running: set[int], today: date) -> ReviewStats:
    """attempts: logged, in start order; running: problems with an attempt in progress."""
    reviews = schedules(attempts)
    first_day: dict[int, date] = {}
    for a in attempts:
        first_day.setdefault(a.problem_id, local_date(a.started_at))
    # a review is an attempt on a problem first tried on an earlier day
    reviewed_today = sum(
        local_date(a.started_at) == today and first_day[a.problem_id] < today for a in attempts
    )
    latest = {a.problem_id: a for a in attempts}
    scheduled = {
        problem_id: r
        for problem_id, r in reviews.items()
        if r.due is not None and problem_id not in running
    }
    due = sorted(
        (problem_id for problem_id, r in scheduled.items() if r.due <= today),
        key=lambda problem_id: (scheduled[problem_id].due, scheduled[problem_id].interval),
    )
    return ReviewStats(
        items=[
            DueItem(
                problem_id=problem_id,
                leetcode_id=(a := latest[problem_id]).problem.leetcode_id,
                title=a.problem.title,
                url=a.problem.url,
                difficulty=a.problem.difficulty,
                outcome=a.outcome,
                due=scheduled[problem_id].due,
                days_late=(today - scheduled[problem_id].due).days,
            )
            for problem_id in due[: max(0, PER_DAY - reviewed_today)]
        ],
        due=len(due),
        reviewed_today=reviewed_today,
        per_day=PER_DAY,
        next_due=min((r.due for r in scheduled.values() if r.due > today), default=None),
    )
