from fastapi.testclient import TestClient

from app.db import Session
from app.main import app
from app.seed import seed_categories


def test_list_categories_in_roadmap_order():
    with Session() as session:
        seed_categories(session)
    categories = TestClient(app).get("/api/categories").json()
    assert len(categories) == 18
    assert categories[0] == {"slug": "arrays-hashing", "name": "Arrays & Hashing"}
