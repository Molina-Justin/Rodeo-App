from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.db import DbSession, Session, migrate
from app.seed import seed_categories
from app.sync import sync_problems


@asynccontextmanager
async def lifespan(_: FastAPI):
    migrate()
    with Session() as session:
        seed_categories(session)
    yield


app = FastAPI(title="Rodeo", lifespan=lifespan)


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.post("/api/problems/sync")
def sync(session: DbSession):
    return {"synced": sync_problems(session)}
