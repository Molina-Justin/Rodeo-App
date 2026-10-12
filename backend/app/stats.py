from collections import Counter, defaultdict
from datetime import date, datetime, time, timedelta
from statistics import median

from sqlalchemy import ColumnElement, func, select
from sqlalchemy.orm import Session, selectinload

from app.models import SOLVED, Attempt, AttemptStatus, Difficulty, Problem
from app.problems import categories_for, in_category, load_categories
from app.schemas import CategoryStats, SolvedCount, Stats, WeekStats
from app.scoring import category_score, rating

MIN_WEEKS = 12
TRIPPED_DAYS = 30


def local_date(moment: datetime) -> date:
    # the server runs on the user's machine, so its time zone is theirs
    return moment.astimezone().date()


def _week_of(day: date) -> date:
    return day - timedelta(days=day.weekday())


def _counts(session: Session, *where: ColumnElement[bool]) -> dict[Difficulty, SolvedCount]:
    solved = select(Attempt.problem_id).where(
        Attempt.status == AttemptStatus.logged, Attempt.outcome.in_(SOLVED)
    )
    rows = session.execute(
        select(Problem.difficulty, func.count(), func.count().filter(Problem.id.in_(solved)))
        .where(*where)
        .group_by(Problem.difficulty)
    )
    counts = {d: SolvedCount(solved=0, total=0) for d in Difficulty}
    for difficulty, total, solved_count in rows:
        counts[difficulty] = SolvedCount(solved=solved_count, total=total)
    return counts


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


def _score_at(attempts: list[Attempt], at: datetime) -> int | None:
    # attempts are in start order, so each problem keeps its latest
    latest = {a.problem_id: a for a in attempts if a.started_at <= at}
    return category_score(list(latest.values()), at)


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
    members = {a.problem_id: categories_for(a.problem, categories) for a in attempts}
    category_stats = []
    for category in categories:
        mine = [a for a in attempts if category in members[a.problem_id]]
        trend = [_score_at(mine, end) for end in ends]
        category_stats.append(
            CategoryStats(
                slug=category.slug,
                name=category.name,
                parents=category.parent_slugs,
                counts=_counts(session, in_category(category, categories)),
                score=trend[-1],
                rating=rating(trend[-1]),
                trend=trend,
            )
        )

    recent = [a for a in attempts if now - a.started_at <= timedelta(days=TRIPPED_DAYS)]
    return Stats(
        counts=_counts(session),
        tripped=Counter(trip for a in recent for trip in a.tripped),
        attempts=len(attempts),
        streak=_streak({local_date(a.started_at) for a in attempts}, local_date(now)),
        weeks=weeks,
        categories=category_stats,
    )
