.PHONY: setup dev dev-backend dev-frontend demo demo-catalog demo-clips check sync-problems api-types docker

setup:
	cd backend && uv sync
	cd frontend && pnpm install

dev:
	$(MAKE) -j2 dev-backend dev-frontend

dev-backend:
	cd backend && uv run uvicorn app.main:app --reload --port 8000

dev-frontend:
	cd frontend && pnpm dev

# the app on made-up attempts, in data/demo; your own data is untouched
demo:
	cd backend && RODEO_DATA_DIR=$(CURDIR)/data/demo uv run python -m app.demo $(CURDIR)/data/rodeo.db
	RODEO_DATA_DIR=$(CURDIR)/data/demo $(MAKE) dev

# the hosted demo's problem list (backend/app/data/demo_catalog.json.gz); commit the result
demo-catalog:
	cd backend && uv run python -m app.sync --snapshot app/data/demo_catalog.json.gz

# the hosted demo's think-aloud clips (backend/app/data/demo_audio), read by `say`; Mac only
demo-clips:
	cd backend && uv run python -m app.demo record

check:
	cd backend && uv run ruff check . && uv run ruff format --check . && uv run pytest -q
	cd frontend && pnpm lint && pnpm build

sync-problems:
	cd backend && uv run python -m app.sync

# the host's time zone, so days and streaks match it inside the container
docker:
	TZ=$$(readlink /etc/localtime | sed 's|.*/zoneinfo/||') docker compose up --build -d

# regenerate frontend types from the backend's OpenAPI schema
api-types:
	cd backend && uv run python -c "import json; from app.main import app; print(json.dumps(app.openapi()))" > ../frontend/node_modules/.openapi.json
	cd frontend && pnpm exec openapi-typescript node_modules/.openapi.json -o src/api/schema.d.ts
