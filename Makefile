.PHONY: dev-backend check

dev-backend:
	cd backend && uv run uvicorn app.main:app --reload --port 8000

check:
	cd backend && uv run ruff check . && uv run ruff format --check . && uv run pytest -q
