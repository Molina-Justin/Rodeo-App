import re
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse, JSONResponse

from app import config, demo_store
from app.backups import resume_restore, start_scheduler
from app.db import Session, migrate, visitor
from app.routers import attempts, backups, categories, export, problems, queue, stats
from app.schemas import ConfigOut
from app.seed import seed_categories
from app.transcription import start_worker

# off in the demo: destructive for everyone, or needs backups, LeetCode or Whisper
DEMO_OFF = [
    ("POST", re.compile(r"/api/backups/reset/?")),
    ("POST", re.compile(r"/api/backups/[^/]+/restore/?")),
    ("DELETE", re.compile(r"/api/backups/[^/]+/?")),
    ("POST", re.compile(r"/api/problems/sync/?")),
    ("POST", re.compile(r"/api/attempts/\d+/audio/?")),
    ("POST", re.compile(r"/api/recordings/\d+/retry/?")),
]
DEMO_MAX_BODY = 256 * 1024


@asynccontextmanager
async def lifespan(_: FastAPI):
    if config.DEMO:
        demo_store.start()  # no restore, backups or transcription in the demo
        yield
        return
    migrate()
    with Session() as session:
        seed_categories(session)
    resume_restore()
    start_worker()
    start_scheduler()
    yield


app = FastAPI(title="Rodeo", lifespan=lifespan)


@app.middleware("http")
async def refuse_cross_site_writes(request, call_next):
    # no auth here, so any page open in the browser could otherwise post to the API and wipe data
    site = request.headers.get("sec-fetch-site", "same-origin")  # curl and tests send no header
    if request.method not in ("GET", "HEAD") and site not in ("same-origin", "none"):
        return JSONResponse({"detail": "Cross-site request refused"}, 403)
    return await call_next(request)


@app.middleware("http")
async def demo_visitors(request, call_next):
    """In the demo, send each visitor's requests to their own copy, made on their first change,
    and refuse what's off or too big."""
    if not config.DEMO or not request.url.path.startswith("/api/"):
        return await call_next(request)
    refuse = lambda status, detail: JSONResponse({"detail": detail}, status)  # noqa: E731
    path, method = request.url.path, request.method
    if any(method == m and p.fullmatch(path) for m, p in DEMO_OFF):
        return refuse(403, "This is turned off in the demo. Run Rodeo yourself to use it.")
    cookie = request.cookies.get(demo_store.COOKIE, "")
    visitor_id = cookie if demo_store.VISITOR_ID.match(cookie) else None
    new_id = None
    if method not in ("GET", "HEAD"):
        length = request.headers.get("content-length", "0")
        # a body sent in chunks gives no length up front, so it's refused too
        if "transfer-encoding" in request.headers or not length.isdigit():
            return refuse(411, "Send the request's length.")
        if int(length) > DEMO_MAX_BODY:
            return refuse(413, "That's more than the demo takes.")
        visitor_id = visitor_id or (new_id := demo_store.new_visitor_id())
        try:
            demo_store.ensure_copy(visitor_id)
        except demo_store.Busy:
            return refuse(503, "The demo is busy right now. Try again in a few minutes.")
        if demo_store.is_full(visitor_id):
            return refuse(403, "Your demo copy is full. Run Rodeo yourself to keep going.")
    visitor.set(visitor_id)
    response = await call_next(request)
    if new_id:
        https = request.headers.get("x-forwarded-proto", request.url.scheme) == "https"
        response.set_cookie(demo_store.COOKIE, new_id, httponly=True, secure=https, samesite="lax")
    return response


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


@app.get("/api/config")
def get_config() -> ConfigOut:
    """What the frontend needs to know: whether this is the public demo."""
    return ConfigOut(demo=config.DEMO, repo_url=config.DEMO_REPO_URL if config.DEMO else "")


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
