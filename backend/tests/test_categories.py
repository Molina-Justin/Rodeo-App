from fastapi.testclient import TestClient
from sqlalchemy import select

from app.db import Session
from app.main import app
from app.models import Problem
from app.problems import (
    NEETCODE,
    NEETCODE_TOPIC,
    categories_for,
    in_category,
    load_categories,
    primary_category,
)
from app.seed import seed_categories


def test_list_categories_in_roadmap_order():
    with Session() as session:
        seed_categories(session)
    categories = TestClient(app).get("/api/categories").json()
    assert len(categories) == 18
    assert categories[0] == {"slug": "arrays-hashing", "name": "Arrays & Hashing"}


def test_problems_score_under_neetcode_topics_then_the_most_specific():
    with Session() as session:
        seed_categories(session)
        categories = load_categories(session)
        # every NeetCode topic is one of ours; the list is NeetCode's 150 plus the rest of its site
        assert set(NEETCODE) == {c.slug for c in categories} and len(NEETCODE_TOPIC) == 420
        sizes = {c.slug: 100 for c in categories} | {"arrays-hashing": 3000, "heap": 200}
        by_slug = {c.slug: c for c in categories}
        # coin-change's BFS tag would say Graphs; NeetCode files it under 1-D DP
        assert primary_category(Problem(slug="coin-change"), categories, sizes).slug == "1d-dp"
        arrays, heap = by_slug["arrays-hashing"].tags[0], by_slug["heap"].tags[0]
        other = Problem(slug="not-on-neetcode", tags=[arrays, heap])
        assert primary_category(other, categories, sizes).slug == "heap"
        # equally specific: the earlier topic on the roadmap
        assert primary_category(other, categories, sizes | {"heap": 3000}).slug == "arrays-hashing"


def test_neetcode_problems_belong_to_their_topic_even_without_its_tag():
    # find-the-duplicate-number has no linked-list tag, but NeetCode teaches it as one
    with Session() as session:
        seed_categories(session)
        categories = load_categories(session)
        problem = Problem(slug="find-the-duplicate-number", title="", url="", difficulty="medium")
        session.add(problem)
        session.flush()
        linked = next(c for c in categories if c.slug == "linked-list")
        assert linked in categories_for(problem, categories)
        member = select(Problem.slug).where(in_category(linked, categories))
        assert session.scalars(member).all() == ["find-the-duplicate-number"]
