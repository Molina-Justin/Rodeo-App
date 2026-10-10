from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.db import migrate


@asynccontextmanager
async def lifespan(_: FastAPI):
    migrate()
    yield


app = FastAPI(title="Rodeo", lifespan=lifespan)


@app.get("/api/health")
def health():
    return {"status": "ok"}
