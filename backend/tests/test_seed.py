from sqlalchemy import func, select

from app.db import Session, migrate
from app.models import Category, Tag
from app.seed import CATEGORIES, seed_categories


def test_seed_categories_is_idempotent_and_consistent():
    migrate()
    with Session() as session:
        seed_categories(session)
        seed_categories(session)

        categories = session.scalars(select(Category)).all()
        slugs = {c.slug for c in categories}
        assert len(categories) == len(CATEGORIES) == 18
        assert all(set(c.parent_slugs) <= slugs for c in categories)

        mapped = [t for c in CATEGORIES for t in c["tags"]]
        assert len(mapped) == len(set(mapped)), "a tag maps to two categories"
        assert session.scalar(select(func.count()).select_from(Tag)) == len(mapped)
