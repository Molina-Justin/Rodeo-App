from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.db import Session, migrate
from app.routers import attempts, categories, problems
from app.seed import seed_categories
from app.transcription import start_worker


@asynccontextmanager
async def lifespan(_: FastAPI):
    migrate()
    with Session() as session:
        seed_categories(session)
    start_worker()
    yield


app = FastAPI(title="Rodeo", lifespan=lifespan)
app.include_router(attempts.router)
app.include_router(categories.router)
app.include_router(problems.router)


@app.get("/api/health")
def health():
    return {"status": "ok"}
