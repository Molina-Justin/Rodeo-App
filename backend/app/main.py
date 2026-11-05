from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse

from app import config
from app.backups import start_scheduler
from app.db import Session, migrate
from app.routers import attempts, backups, categories, export, problems, queue, stats
from app.seed import seed_categories
from app.transcription import start_worker


@asynccontextmanager
async def lifespan(_: FastAPI):
    migrate()
    with Session() as session:
        seed_categories(session)
    start_worker()
    start_scheduler()
    yield


app = FastAPI(title="Rodeo", lifespan=lifespan)
app.include_router(attempts.router)
app.include_router(backups.router)
app.include_router(categories.router)
app.include_router(export.router)
app.include_router(problems.router)
app.include_router(queue.router)
app.include_router(stats.router)


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/{path:path}", include_in_schema=False)
def frontend(path: str):
    root = config.STATIC_DIR.resolve()
    if path.startswith("api/") or not root.is_dir():
        raise HTTPException(404)
    file = (root / path).resolve()
    if not (file.is_file() and file.is_relative_to(root)):
        file = root / "index.html"  # a client-side route
    # the page names its hashed bundles, so it must be rechecked for a rebuild to reach the browser
    no_cache = {"Cache-Control": "no-cache"} if file.name == "index.html" else None
    return FileResponse(file, headers=no_cache)
