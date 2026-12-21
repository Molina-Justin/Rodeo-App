import re
from datetime import UTC, datetime
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query
from sqlalchemy import case, func, or_, select
from sqlalchemy.orm import selectinload

from app import config
from app.db import DbSession
from app.models import Attempt, AttemptStatus, Difficulty, Outcome, Problem, Tag
from app.problems import categories_for, in_category, load_categories
from app.review import due_ids, local_date
from app.schemas import CatalogOut, CategoryRef, ProblemCreate, ProblemOut, ProblemPage
from app.sync import LeetCodeUnavailable, sync_problems

router = APIRouter(prefix="/api/problems")
DEMO_MAX_CUSTOM = 20

stats = (
    select(
        Attempt.problem_id,
        func.count().label("attempt_count"),
        func.max(Attempt.score).label("best_score"),
        func.max(Attempt.started_at).label("last_attempt_at"),
        # Outcome lists the best result first, so the lowest index is the best one
        func.min(case({o: i for i, o in enumerate(Outcome)}, value=Attempt.outcome)).label("best"),
    )
    .where(Attempt.status == AttemptStatus.logged)
    .group_by(Attempt.problem_id)
    .subquery()
)

SORTS = {
    "number": Problem.leetcode_id,
    "title": func.lower(Problem.title),
    "difficulty": case({d: i for i, d in enumerate(Difficulty)}, value=Problem.difficulty),
    "acceptance": Problem.ac_rate,
    "attempts": func.coalesce(stats.c.attempt_count, 0),
    "best_score": stats.c.best_score,
    "last_attempted": stats.c.last_attempt_at,
}


def _select():
    return (
        select(
            Problem,
            stats.c.attempt_count,
            stats.c.best_score,
            stats.c.last_attempt_at,
            stats.c.best,
        )
        .outerjoin(stats, stats.c.problem_id == Problem.id)
        .options(selectinload(Problem.tags))
    )


def _out(row, categories) -> ProblemOut:
    problem, attempt_count, best_score, last_attempt_at, best = row
    return ProblemOut(
        id=problem.id,
        leetcode_id=problem.leetcode_id,
        slug=problem.slug,
        title=problem.title,
        url=problem.url,
        difficulty=problem.difficulty,
        ac_rate=problem.ac_rate,
        paid_only=problem.paid_only,
        is_custom=problem.is_custom,
        categories=[
            CategoryRef(slug=c.slug, name=c.name) for c in categories_for(problem, categories)
        ],
        tags=[t.name for t in problem.tags],
        attempt_count=attempt_count or 0,
        best_score=best_score,
        last_attempt_at=last_attempt_at,
        best_outcome=None if best is None else list(Outcome)[best],
    )


@router.get("")
def list_problems(
    session: DbSession,
    category: Annotated[list[str] | None, Query()] = None,
    difficulty: Annotated[list[Difficulty] | None, Query()] = None,
    attempted: bool | None = None,
    due: bool = False,
    q: str | None = None,
    sort: Literal[tuple(SORTS)] = "number",
    order: Literal["asc", "desc"] = "asc",
    limit: int = Query(50, ge=1, le=500),
    offset: int = Query(0, ge=0),
) -> ProblemPage:
    categories = load_categories(session)
    query = _select()
    if category:
        by_slug = {c.slug: c for c in categories}
        if unknown := [slug for slug in category if slug not in by_slug]:
            raise HTTPException(404, f"Unknown category '{unknown[0]}'")
        query = query.where(or_(*(in_category(by_slug[slug], categories) for slug in category)))
    if difficulty:
        query = query.where(Problem.difficulty.in_(difficulty))
    if attempted is not None:
        has_attempts = stats.c.attempt_count.is_not(None)
        query = query.where(has_attempts if attempted else ~has_attempts)
    if due:
        query = query.where(Problem.id.in_(due_ids(session, local_date(datetime.now(UTC)))))
    if q:
        term = q.strip()
        conditions = [Problem.title.icontains(term, autoescape=True)]
        if term.isdigit():
            conditions.append(Problem.leetcode_id == int(term))
        query = query.where(or_(*conditions))

    column = SORTS[sort]
    total = session.scalar(select(func.count()).select_from(query.subquery()))
    rows = session.execute(
        # blanks sort last either way; leetcode number breaks ties
        query.order_by(
            column.is_(None),
            column.desc() if order == "desc" else column,
            Problem.leetcode_id.is_(None),
            Problem.leetcode_id,
            Problem.id,
        )
        .limit(limit)
        .offset(offset)
    )
    return ProblemPage(total=total, items=[_out(row, categories) for row in rows])


@router.get("/catalog")
def catalog(session: DbSession) -> CatalogOut:
    """How many problems are loaded and when LeetCode was last synced."""
    problems, synced_at = session.execute(select(func.count(), func.max(Problem.synced_at))).one()
    return CatalogOut(problems=problems, synced_at=synced_at)


@router.get("/{problem_id}")
def get_problem(problem_id: int, session: DbSession) -> ProblemOut:
    row = session.execute(_select().where(Problem.id == problem_id)).first()
    if not row:
        raise HTTPException(404, "Problem not found")
    return _out(row, load_categories(session))


@router.post("", status_code=201)
def create_problem(body: ProblemCreate, session: DbSession) -> ProblemOut:
    custom = select(func.count()).where(Problem.is_custom.is_(True))
    if config.DEMO and session.scalar(custom) >= DEMO_MAX_CUSTOM:
        raise HTTPException(403, f"The demo takes up to {DEMO_MAX_CUSTOM} of your own problems.")
    slug = "custom-" + re.sub(r"[\W_]+", "-", body.title.lower()).strip("-")
    if session.scalar(select(Problem).where(Problem.slug == slug)):
        raise HTTPException(409, f"A problem named '{body.title}' already exists")
    tags = list(session.scalars(select(Tag).where(Tag.slug.in_(body.tag_slugs))))
    if len(tags) != len(set(body.tag_slugs)):
        raise HTTPException(422, "Unknown tag in tag_slugs")
    problem = Problem(
        slug=slug,
        title=body.title,
        url=body.url or "",
        difficulty=body.difficulty,
        is_custom=True,
        tags=tags,
    )
    session.add(problem)
    session.commit()
    return get_problem(problem.id, session)


@router.post("/sync")
def sync(session: DbSession):
    try:
        return {"synced": sync_problems(session)}
    except LeetCodeUnavailable as error:
        raise HTTPException(502, str(error)) from error
