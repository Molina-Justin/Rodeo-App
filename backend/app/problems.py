import json
from pathlib import Path

from sqlalchemy import ColumnElement, select
from sqlalchemy.orm import Session

from app.models import Category, Problem, Tag

# NeetCode's topic for each problem on its lists (the 150 and the rest), the most practised
NEETCODE: dict[str, list[str]] = json.loads(
    (Path(__file__).parent / "data" / "neetcode.json").read_text()
)
NEETCODE_TOPIC = {slug: topic for topic, slugs in NEETCODE.items() for slug in slugs}


def load_categories(session: Session) -> list[Category]:
    return list(session.scalars(select(Category).order_by(Category.position)))


def overridden_slugs(categories: list[Category]) -> set[str]:
    return {slug for c in categories for slug in c.problem_slugs}


def categories_for(problem: Problem, categories: list[Category]) -> list[Category]:
    """A problem listed explicitly in any category belongs only to those, otherwise to its tags';
    a NeetCode problem also belongs to its NeetCode topic."""
    neetcode = NEETCODE_TOPIC.get(problem.slug)
    if problem.slug in overridden_slugs(categories):
        return [c for c in categories if problem.slug in c.problem_slugs or c.slug == neetcode]
    tag_ids = {t.id for t in problem.tags}
    return [c for c in categories if tag_ids & {t.id for t in c.tags} or c.slug == neetcode]


def primary_category(
    problem: Problem, categories: list[Category], sizes: dict[str, int]
) -> Category | None:
    """The one category a problem's attempts are scored under: NeetCode's topic for its problems,
    otherwise the most specific, the one with the fewest problems (Arrays & Hashing's tags cover
    most of LeetCode). Ties go to the earlier, more fundamental one on the roadmap."""
    if neetcode := next(
        (c for c in categories if c.slug == NEETCODE_TOPIC.get(problem.slug)), None
    ):
        return neetcode
    return min(
        categories_for(problem, categories),
        key=lambda c: (sizes[c.slug], c.position),
        default=None,
    )


def in_category(category: Category, categories: list[Category]) -> ColumnElement[bool]:
    """SQL twin of categories_for, for filtering."""
    by_tag = Problem.tags.any(Tag.id.in_([t.id for t in category.tags])) & Problem.slug.not_in(
        overridden_slugs(categories)
    )
    neetcode = Problem.slug.in_(NEETCODE.get(category.slug, []))
    return by_tag | Problem.slug.in_(category.problem_slugs) | neetcode
