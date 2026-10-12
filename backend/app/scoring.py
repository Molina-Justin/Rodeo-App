from datetime import datetime
from enum import StrEnum

from app.models import Attempt, Difficulty, Help, Result

# docs/PLAN.md "Score": Result x Help table, minus a time penalty
BASE = {
    Result.solved: {Help.none: 100, Help.hint: 80, Help.ai: 65, Help.solution: 45},
    Result.partial: {Help.none: 55, Help.hint: 45, Help.ai: 35, Help.solution: 25},
    Result.unsolved: {Help.none: 10, Help.hint: 10, Help.ai: 10, Help.solution: 10},
}
TARGET_MINUTES = {Difficulty.easy: 15, Difficulty.medium: 25, Difficulty.hard: 40}
MAX_TIME_PENALTY = 15

# docs/PLAN.md "Category score" and "Rating"
DIFFICULTY_WEIGHT = {Difficulty.easy: 1, Difficulty.medium: 2, Difficulty.hard: 3}
HALF_LIFE_DAYS = 30


class Rating(StrEnum):
    unstarted = "unstarted"
    learning = "learning"
    practicing = "practicing"
    solid = "solid"
    interview_ready = "interview_ready"


RATING_BELOW = [(40, Rating.learning), (65, Rating.practicing), (85, Rating.solid)]


def time_penalty(difficulty: Difficulty, duration_sec: int) -> float:
    """0 at or under target, linear to MAX_TIME_PENALTY at 2x target, flat after."""
    target = TARGET_MINUTES[difficulty] * 60
    over = max(0, duration_sec - target) / target
    return MAX_TIME_PENALTY * min(1, over)


def attempt_score(difficulty: Difficulty, result: Result, help: Help, duration_sec: int) -> int:
    return max(0, round(BASE[result][help] - time_penalty(difficulty, duration_sec)))


def category_score(latest: list[Attempt], at: datetime) -> int | None:
    """Average of each problem's latest attempt score, weighted by difficulty and recency."""
    weights = [
        DIFFICULTY_WEIGHT[a.problem.difficulty]
        * 0.5 ** ((at - a.started_at).total_seconds() / 86400 / HALF_LIFE_DAYS)
        for a in latest
    ]
    if not latest:
        return None
    return round(sum(w * a.score for w, a in zip(weights, latest, strict=True)) / sum(weights))


def rating(score: int | None) -> Rating:
    if score is None:
        return Rating.unstarted
    return next((r for limit, r in RATING_BELOW if score < limit), Rating.interview_ready)
