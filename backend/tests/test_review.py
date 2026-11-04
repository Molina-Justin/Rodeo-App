from datetime import UTC, date, datetime, timedelta

import pytest

from app.models import Attempt, Confidence, Difficulty, Outcome, Problem
from app.review import PER_DAY, clean, review_stats, schedule, schedules
from app.scoring import TARGET_MINUTES

DAY0 = datetime(2026, 9, 1, 9, tzinfo=UTC)
MEDIUM = Problem(id=1, title="Medium", url="u", difficulty=Difficulty.medium)
SLOW = 60  # minutes, past 1.2x a medium's 25


def attempt(day, outcome=Outcome.alone, confidence=Confidence.yes, minutes=20, problem=MEDIUM):
    return Attempt(
        problem=problem,
        problem_id=problem.id,
        started_at=DAY0 + timedelta(days=day),
        outcome=outcome,
        confidence=confidence,
        duration_sec=None if minutes is None else minutes * 60,
    )


def due(*attempts):
    """The due date as a day number, or None when Known."""
    review = schedule(list(attempts))
    return None if review.due is None else (review.due - DAY0.date()).days


def test_a_clean_first_try_is_known():
    assert due(attempt(0)) is None
    assert due(attempt(0, minutes=10, problem=Problem(id=2, difficulty=Difficulty.easy))) is None


@pytest.mark.parametrize("outcome", [Outcome.hint, Outcome.solution, Outcome.unfinished])
def test_a_first_try_that_isnt_clean_comes_back_in_3_days(outcome):
    assert due(attempt(0, outcome)) == 3
    assert due(attempt(0, minutes=SLOW)) == 3
    assert due(attempt(0, confidence=Confidence.not_yet)) == 3


def test_clean_means_alone_in_time_and_not_not_yet():
    assert clean(attempt(0, minutes=None))  # no duration counts as in time
    assert clean(attempt(0, confidence=None))  # no answer isn't "Not yet"
    assert clean(attempt(0, minutes=TARGET_MINUTES[Difficulty.medium] * 1.2))
    assert not clean(attempt(0, minutes=31))
    assert not clean(attempt(0, Outcome.hint))


def test_solutions_relearn_in_3_days_then_7_after_three_in_a_row():
    s = Outcome.solution
    assert due(attempt(0, s), attempt(3, s)) == 6
    assert due(attempt(0, s), attempt(3, s), attempt(6, Outcome.unfinished)) == 13


def test_help_each_time_spaces_out_slowly():
    h = Outcome.hint
    assert due(attempt(0, h), attempt(3, h)) == 3 + 4  # 3 x 1.2 = 3.6, rounded up
    assert due(attempt(0, h), attempt(3, h), attempt(7, h)) == 7 + 5  # 3.6 x 1.2 = 4.32
    # help after solving it alone starts over
    assert due(attempt(0, h), attempt(3), attempt(11, h)) == 11 + 3


def test_a_clean_redo_stretches_the_interval():
    assert due(attempt(0, Outcome.solution), attempt(3)) == 3 + 8  # 3 x 2.5 = 7.5


def test_slow_and_not_yet_grow_more_slowly_and_dont_count_toward_known():
    assert due(attempt(0, Outcome.solution), attempt(3, minutes=SLOW)) == 3 + 5  # 3 x 1.5
    assert due(attempt(0, Outcome.solution), attempt(3, confidence=Confidence.not_yet)) == 8


def test_an_early_redo_isnt_counted_so_cramming_cant_stretch_it():
    assert due(attempt(0, Outcome.solution), attempt(0), attempt(1)) == 3
    # 7.5 after day 3; day 5 is under half of it, so the due date stays day 11
    assert due(attempt(0, Outcome.solution), attempt(3), attempt(5)) == 11


def test_known_after_three_clean_in_a_row_the_last_14_days_on():
    history = [attempt(0, Outcome.solution), attempt(3), attempt(11)]  # 7.5, then 20
    assert due(*history) == 11 + 20
    assert due(*history, attempt(31)) is None
    # a later miss puts it back
    assert due(*history, attempt(31), attempt(90, Outcome.hint)) == 90 + 3


def test_a_streak_needs_the_14_day_gap_to_finish():
    history = [attempt(0, Outcome.solution), attempt(3), attempt(11), attempt(24)]  # gap 13
    assert due(*history) == 24 + 33  # streak 3 but not Known; 32.5 days
    assert due(*history, attempt(24 + 17)) is None


def test_a_late_success_counts_its_real_gap_up_to_120_days():
    assert due(attempt(0, Outcome.solution), attempt(30)) == 30 + 75
    assert due(attempt(0, Outcome.solution), attempt(200)) == 200 + 120


def test_attempts_are_replayed_in_start_order():
    shuffled = [attempt(3), attempt(0, Outcome.solution)]
    assert (schedules(shuffled)[1].due - DAY0.date()).days == 11


def problem(id):
    return Problem(id=id, title=f"P{id}", url="u", difficulty=Difficulty.medium)


def test_review_list_most_days_late_first_ties_to_the_shorter_interval():
    attempts = [
        attempt(0, Outcome.solution, problem=problem(1)),  # due 3
        attempt(0, Outcome.hint, problem=problem(2)),  # due 3
        attempt(3, Outcome.hint, problem=problem(2)),  # 3.6 -> due 7
        attempt(1, Outcome.solution, problem=problem(3)),  # due 4
        attempt(0, Outcome.solution, problem=problem(4)),
        attempt(3, problem=problem(4)),  # 7.5 -> due 11
    ]
    review = review_stats(attempts, set(), date(2026, 9, 12))
    assert [i.problem_id for i in review.items] == [1, 3, 2]
    assert [i.days_late for i in review.items] == [8, 7, 4]
    assert review.due == 4  # every due problem, past the daily cap
    assert review.next_due is None


def test_the_daily_cap_counts_reviews_done_today_but_not_first_tries():
    today = date(2026, 9, 10)
    attempts = [attempt(0, Outcome.solution, problem=problem(i)) for i in range(1, 6)]
    attempts += [attempt(9, Outcome.solution, problem=problem(9))]  # tried today for the first time
    assert len(review_stats(attempts, set(), today).items) == PER_DAY
    attempts.append(attempt(9, Outcome.hint, problem=problem(1)))  # a review today
    review = review_stats(attempts, set(), today)
    assert review.reviewed_today == 1
    assert len(review.items) == PER_DAY - 1
    assert review.next_due == date(2026, 9, 13)  # problems 1 and 9, 3 days after today


def test_a_problem_with_a_running_attempt_drops_out():
    attempts = [attempt(0, Outcome.solution, problem=problem(1))]
    review = review_stats(attempts, {1}, date(2026, 9, 10))
    assert review.items == [] and review.due == 0
