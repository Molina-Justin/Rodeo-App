from app.models import Difficulty, Help, Result

# docs/PLAN.md "Score": Result x Help table, minus a time penalty
BASE = {
    Result.solved: {Help.none: 100, Help.hint: 80, Help.ai: 65, Help.solution: 45},
    Result.partial: {Help.none: 55, Help.hint: 45, Help.ai: 35, Help.solution: 25},
    Result.unsolved: {Help.none: 10, Help.hint: 10, Help.ai: 10, Help.solution: 10},
}
TARGET_MINUTES = {Difficulty.easy: 15, Difficulty.medium: 25, Difficulty.hard: 40}
MAX_TIME_PENALTY = 15


def time_penalty(difficulty: Difficulty, duration_sec: int) -> float:
    """0 at or under target, linear to MAX_TIME_PENALTY at 2x target, flat after."""
    target = TARGET_MINUTES[difficulty] * 60
    over = max(0, duration_sec - target) / target
    return MAX_TIME_PENALTY * min(1, over)


def attempt_score(difficulty: Difficulty, result: Result, help: Help, duration_sec: int) -> int:
    return max(0, round(BASE[result][help] - time_penalty(difficulty, duration_sec)))
