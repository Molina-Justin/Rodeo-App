# One image: the built frontend, served by the backend on :8000. Data lives in the /app/data volume.
FROM node:24-slim AS frontend
WORKDIR /app/frontend
RUN npm install -g pnpm@12.4.2
COPY frontend/package.json frontend/pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY frontend ./
RUN pnpm build

FROM python:3.12-slim
COPY --from=ghcr.io/astral-sh/uv:0.13.0 /uv /usr/local/bin/uv
WORKDIR /app/backend
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy
COPY backend/pyproject.toml backend/uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project
COPY backend ./
COPY --from=frontend /app/frontend/dist /app/frontend/dist
EXPOSE 8000
# Render sets PORT; everywhere else it's 8000. One worker: the demo keeps its visitors in memory.
CMD ["sh", "-c", "exec .venv/bin/uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
