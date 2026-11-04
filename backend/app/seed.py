import json
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Category, Tag

CATEGORIES = json.loads((Path(__file__).parent / "data" / "categories.json").read_text())


def seed_categories(session: Session) -> None:
    tags = {t.slug: t for t in session.scalars(select(Tag))}
    categories = {c.slug: c for c in session.scalars(select(Category))}

    def tag(slug: str) -> Tag:
        # placeholder name until the LeetCode sync fills in the real one
        return tags.setdefault(slug, Tag(slug=slug, name=slug.replace("-", " ").title()))

    for position, item in enumerate(CATEGORIES):
        category = categories.get(item["slug"]) or Category(slug=item["slug"])
        category.name = item["name"]
        category.position = position
        category.parent_slugs = item["parents"]
        category.problem_slugs = item.get("problems", [])
        category.tags = [tag(s) for s in item["tags"]]
        session.add(category)
    session.commit()
