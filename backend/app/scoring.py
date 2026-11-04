from dataclasses import dataclass
from datetime import datetime
from enum import StrEnum
from math import ceil

from app.models import Attempt, Confidence, Difficulty, Outcome

# docs/PLAN.md "Score": the outcome's base, minus a time penalty
BASE = {Outcome.alone: 100, Outcome.hint: 75, Outcome.solution: 45, Outcome.unfinished: 20}
TARGET_MINUTES = {Difficulty.easy: 15, Difficulty.medium: 25, Difficulty.hard: 40}
MAX_TIME_PENALTY = 15

# docs/PLAN.md "Topic score": how likely you'd solve a new problem in the topic on your own, in time
CREDIT = {Outcome.alone: 1.0, Outcome.hint: 0.6, Outcome.solution: 0.3, Outcome.unfinished: 0.1}
CONFIDENCE = {Confidence.yes: 1.0, Confidence.probably: 0.95, Confidence.not_yet: 0.9}
UNANSWERED = 0.95  # attempts logged without the question count as "probably"
GRACE = 1.2  # up to this times the target time still counts as in time
HALF_CREDIT_AT = 2.0  # times the target time: credit falls linearly to half here
SLOWEST_CREDIT = 0.3
EVIDENCE_HALF_LIFE_DAYS = 60
FADE_GRACE_DAYS = 30  # a month off isn't rust
FADE_HALF_LIFE_DAYS = 90
FADE_FLOOR = 0.6
REDO_WEIGHT = 0.25
REDO_RECOVERY_DAYS = 30
REDO_CAP = 0.5  # all of a problem's redos together count for at most half a first try
POINTS = {Difficulty.easy: 1, Difficulty.medium: 2, Difficulty.hard: 3}
QUALITY_WEIGHT = {Difficulty.easy: 0.25, Difficulty.medium: 2, Difficulty.hard: 3}
SOLVED_YOURSELF = (Outcome.alone, Outcome.hint)  # coverage: problems you got to an answer
TARGET_POINTS = 12
READY = 85
FIRST_TRIES_NEEDED = 2


class Rating(StrEnum):
    unstarted = "unstarted"
    learning = "learning"
    practicing = "practicing"
    solid = "solid"
    interview_ready = "interview_ready"


RATING_BELOW = [(40, Rating.learning), (65, Rating.practicing), (READY, Rating.solid)]


@dataclass
class TopicScore:
    score: int | None
    quality: int | None
    points: int
    target: int
    first_tries: int  # mediums and hards solved on your own, in time, the first time


def time_penalty(difficulty: Difficulty, duration_sec: int) -> float:
    """0 at or under target, linear to MAX_TIME_PENALTY at 2x target, flat after."""
    target = TARGET_MINUTES[difficulty] * 60
    over = max(0, duration_sec - target) / target
    return MAX_TIME_PENALTY * min(1, over)


def attempt_score(difficulty: Difficulty, outcome: Outcome, duration_sec: int) -> int:
    return max(0, round(BASE[outcome] - time_penalty(difficulty, duration_sec)))


def _days(later: datetime, earlier: datetime) -> float:
    # a start after `at` (clock skew) counts as just now
    return max(0.0, (later - earlier).total_seconds() / 86400)


def _time_factor(a: Attempt) -> float:
    """1 up to GRACE x the target time, half at HALF_CREDIT_AT x, never below SLOWEST_CREDIT."""
    if a.duration_sec is None:
        return 1.0
    ratio = a.duration_sec / (TARGET_MINUTES[a.problem.difficulty] * 60)
    slope = 0.5 / (HALF_CREDIT_AT - GRACE)
    return max(SLOWEST_CREDIT, min(1.0, 1 - (ratio - GRACE) * slope))


def novelty(gap_days: float) -> float:
    """How much a redo `gap_days` after you last saw the problem says about a new one: REDO_WEIGHT
    right after, recovering toward a first try's 1 as you forget it."""
    return 1 - (1 - REDO_WEIGHT) * 0.5 ** (gap_days / REDO_RECOVERY_DAYS)


def _evidence(history: list[Attempt], at: datetime) -> list[tuple[float, float]]:
    """(weight, credit 0-1) for each attempt at one problem, oldest first.

    Credit asks whether you solved it on your own, in time: the outcome's credit, scaled by
    speed and confidence, fading toward FADE_FLOOR once it's over FADE_GRACE_DAYS old. Weight is
    difficulty, halving with age, and how new the problem was: a first try counts in full, a
    redo soon after counts REDO_WEIGHT, recovering as the problem is forgotten; all of a
    problem's redos together count no more than REDO_CAP of a first try.
    """
    evidence, previous, redos = [], None, 0.0
    for a in history:
        age = _days(at, a.started_at)
        new = 1.0
        if previous is not None:
            new = min(novelty(_days(a.started_at, previous)), REDO_CAP - redos)
            redos += new
        weight = QUALITY_WEIGHT[a.problem.difficulty] * 0.5 ** (age / EVIDENCE_HALF_LIFE_DAYS) * new
        rust = max(0.0, age - FADE_GRACE_DAYS) / FADE_HALF_LIFE_DAYS
        fade = FADE_FLOOR + (1 - FADE_FLOOR) * 0.5**rust
        credit = (
            CREDIT[a.outcome] * _time_factor(a) * CONFIDENCE.get(a.confidence, UNANSWERED) * fade
        )
        evidence.append((weight, credit))
        previous = a.started_at
    return evidence


def topic_target(free: dict[Difficulty, int]) -> int:
    """TARGET_POINTS, or two-thirds of a small topic's free problems' points."""
    available = sum(POINTS[d] * n for d, n in free.items())
    return max(1, min(TARGET_POINTS, ceil(available * 2 / 3)))


def _first_try_in_time(history: list[Attempt]) -> bool:
    first = history[0]
    return (
        first.problem.difficulty != Difficulty.easy
        and first.outcome == Outcome.alone
        and first.duration_sec is not None
        and first.duration_sec <= GRACE * TARGET_MINUTES[first.problem.difficulty] * 60
    )


def topic_score(histories: list[list[Attempt]], at: datetime, target: int) -> TopicScore:
    """Quality (every attempt's credit, weighted) times coverage (points of problems you've solved,
    on your own or with help, over the target); Interview-ready also needs the target covered and
    FIRST_TRIES_NEEDED."""
    if not histories:
        return TopicScore(None, None, 0, target, 0)
    evidence = [e for h in histories for e in _evidence(h, at)]
    quality = sum(w * c for w, c in evidence) / sum(w for w, _ in evidence)
    solved = [
        h[-1].problem.difficulty for h in histories if any(a.outcome in SOLVED_YOURSELF for a in h)
    ]
    # easies fill at most a quarter of the target: warm-ups say little about mediums
    easy = solved.count(Difficulty.easy)
    points = min(easy, ceil(target / 4)) + sum(POINTS[d] for d in solved if d != Difficulty.easy)
    first_tries = sum(_first_try_in_time(h) for h in histories)
    score = round(100 * quality * min(1, points / target))
    if points < target or first_tries < FIRST_TRIES_NEEDED:
        score = min(score, READY - 1)
    return TopicScore(score, round(100 * quality), points, target, first_tries)


def rating(score: int | None) -> Rating:
    if score is None:
        return Rating.unstarted
    return next((r for limit, r in RATING_BELOW if score < limit), Rating.interview_ready)
