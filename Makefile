.PHONY: dev-backend check sync-problems

dev-backend:
	cd backend && uv run uvicorn app.main:app --reload --port 8000

check:
	cd backend && uv run ruff check . && uv run ruff format --check . && uv run pytest -q

sync-problems:
	cd backend && uv run python -m app.sync
