from sqlalchemy import ColumnElement, select
from sqlalchemy.orm import Session

from app.models import Category, Problem, Tag


def load_categories(session: Session) -> list[Category]:
    return list(session.scalars(select(Category).order_by(Category.position)))


def overridden_slugs(categories: list[Category]) -> set[str]:
    return {slug for c in categories for slug in c.problem_slugs}


def categories_for(problem: Problem, categories: list[Category]) -> list[Category]:
    """A problem listed explicitly in any category belongs only to those; otherwise to its tags'."""
    if problem.slug in overridden_slugs(categories):
        return [c for c in categories if problem.slug in c.problem_slugs]
    tag_ids = {t.id for t in problem.tags}
    return [c for c in categories if tag_ids & {t.id for t in c.tags}]


def in_category(category: Category, categories: list[Category]) -> ColumnElement[bool]:
    """SQL twin of categories_for, for filtering."""
    by_tag = Problem.tags.any(Tag.id.in_([t.id for t in category.tags])) & Problem.slug.not_in(
        overridden_slugs(categories)
    )
    return by_tag | Problem.slug.in_(category.problem_slugs)
