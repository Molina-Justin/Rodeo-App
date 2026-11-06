from collections import Counter, defaultdict
from datetime import date, datetime, time, timedelta
from statistics import median

from sqlalchemy import ColumnElement, func, select
from sqlalchemy.orm import Session, selectinload

from app.models import SOLVED, Attempt, AttemptStatus, Difficulty, Problem
from app.problems import in_category, load_categories, primary_category
from app.review import local_date, review_stats
from app.schemas import CategoryStats, ReadyNeeds, SolvedCount, Stats, WeekStats
from app.scoring import (
    FIRST_TRIES_NEEDED,
    READY,
    TARGET_MINUTES,
    TopicScore,
    rating,
    topic_score,
    topic_target,
)

MIN_WEEKS = 12
MAX_WEEKS = 26  # the longest chart
RECENT_DAYS = 30
ACTIVITY_DAYS = 365


def _week_of(day: date) -> date:
    return day - timedelta(days=day.weekday())


def _counts(
    session: Session, *where: ColumnElement[bool]
) -> tuple[dict[Difficulty, SolvedCount], dict[Difficulty, int]]:
    """Solved and total per difficulty, and how many of the total are free."""
    solved = select(Attempt.problem_id).where(
        Attempt.status == AttemptStatus.logged, Attempt.outcome.in_(SOLVED)
    )
    rows = session.execute(
        select(
            Problem.difficulty,
            func.count(),
            func.count().filter(Problem.id.in_(solved)),
            func.count().filter(Problem.paid_only.is_(False)),
        )
        .where(*where)
        .group_by(Problem.difficulty)
    )
    counts = {d: SolvedCount(solved=0, total=0) for d in Difficulty}
    free = dict.fromkeys(Difficulty, 0)
    for difficulty, total, solved_count, free_count in rows:
        counts[difficulty] = SolvedCount(solved=solved_count, total=total)
        free[difficulty] = free_count
    return counts, free


def _streak(days: set[date], today: date) -> int:
    """Practice days in a row, ending today, or yesterday while today is still open."""
    day = today if today in days else today - timedelta(days=1)
    streak = 0
    while day in days:
        streak += 1
        day -= timedelta(days=1)
    return streak


def _median(values: list[int]) -> int | None:
    return round(median(values)) if values else None


def _readiness(scores: list[int | None]) -> int | None:
    """Every topic averaged, unstarted ones as 0; nothing before the first attempt."""
    if all(s is None for s in scores):
        return None
    return round(sum(s or 0 for s in scores) / len(scores))


def _topic_at(histories: list[list[Attempt]], at: datetime, target: int) -> TopicScore:
    upto = [kept for h in histories if (kept := [a for a in h if a.started_at <= at])]
    return topic_score(upto, at, target)


def build_stats(session: Session, now: datetime) -> Stats:
    attempts = list(
        session.scalars(
            select(Attempt)
            .where(Attempt.status == AttemptStatus.logged)
            .options(selectinload(Attempt.problem).selectinload(Problem.tags))
            .order_by(Attempt.started_at)
        )
    )
    by_week = defaultdict(list)
    for a in attempts:
        by_week[_week_of(local_date(a.started_at))].append(a)

    this_week = _week_of(local_date(now))
    first = min([*by_week, this_week - timedelta(weeks=MIN_WEEKS - 1)])
    first = max(first, this_week - timedelta(weeks=MAX_WEEKS - 1))
    starts = [first + timedelta(weeks=i) for i in range((this_week - first).days // 7 + 1)]
    # the current week's trend point is now, so a category's trend ends on its score
    ends = [min(datetime.combine(s + timedelta(weeks=1), time()).astimezone(), now) for s in starts]

    weeks = [
        WeekStats(
            start=start,
            attempts=len(by_week[start]),
            solve_sec={
                d: _median(
                    [
                        a.duration_sec
                        for a in by_week[start]
                        if a.outcome in SOLVED and a.problem.difficulty == d
                    ]
                )
                for d in Difficulty
            },
        )
        for start in starts
    ]

    categories = load_categories(session)
    counted = {c.slug: _counts(session, in_category(c, categories)) for c in categories}
    counts = {slug: by for slug, (by, _) in counted.items()}
    sizes = {slug: sum(n.total for n in by.values()) for slug, by in counts.items()}
    topic_of: dict[int, str] = {}
    # category slug -> problem id -> its attempts, oldest first
    histories: dict[str, dict[int, list[Attempt]]] = defaultdict(lambda: defaultdict(list))
    for a in attempts:
        if a.problem_id not in topic_of and (
            primary := primary_category(a.problem, categories, sizes)
        ):
            topic_of[a.problem_id] = primary.slug
        if a.problem_id in topic_of:
            histories[topic_of[a.problem_id]][a.problem_id].append(a)

    category_stats = []
    for category in categories:
        mine = list(histories[category.slug].values())
        target = topic_target(counted[category.slug][1])
        # the last point is now and counts every attempt, even one a few minutes ahead of the clock
        topic = topic_score(mine, now, target)
        trend = [_topic_at(mine, end, target).score for end in ends[:-1]] + [topic.score]
        category_stats.append(
            CategoryStats(
                slug=category.slug,
                name=category.name,
                parents=category.parent_slugs,
                counts=counts[category.slug],
                score=topic.score,
                rating=rating(topic.score),
                quality=topic.quality,
                points=topic.points,
                target=topic.target,
                first_tries=topic.first_tries,
                trend=trend,
            )
        )

    recent = [a for a in attempts if now - a.started_at <= timedelta(days=RECENT_DAYS)]
    first_solved = {}
    for a in attempts:
        if a.outcome in SOLVED:
            first_solved.setdefault(a.problem_id, a.started_at)
    since = local_date(now) - timedelta(days=ACTIVITY_DAYS)
    return Stats(
        counts=_counts(session)[0],
        newly_solved=sum(now - at <= timedelta(days=RECENT_DAYS) for at in first_solved.values()),
        tripped=Counter(trip for a in recent for trip in a.tripped),
        attempts=len(attempts),
        streak=_streak({local_date(a.started_at) for a in attempts}, local_date(now)),
        days=Counter(d for a in attempts if (d := local_date(a.started_at)) > since),
        solved_days=Counter(
            d
            for d, _ in {
                (local_date(a.started_at), a.problem_id) for a in attempts if a.outcome in SOLVED
            }
            if d > since
        ),
        weeks=weeks,
        readiness=[_readiness([c.trend[i] for c in category_stats]) for i in range(len(starts))],
        solve_sec={
            d: _median(
                [
                    a.duration_sec
                    for a in recent
                    if a.outcome in SOLVED and a.problem.difficulty == d
                ]
            )
            for d in Difficulty
        },
        target_min=TARGET_MINUTES,
        review=review_stats(
            attempts,
            set(
                session.scalars(
                    select(Attempt.problem_id).where(Attempt.status == AttemptStatus.in_progress)
                )
            ),
            local_date(now),
        ),
        categories=category_stats,
        ready_needs=ReadyNeeds(quality=READY, first_tries=FIRST_TRIES_NEEDED),
        topic_of=topic_of,
    )
