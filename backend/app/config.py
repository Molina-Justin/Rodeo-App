import os
from pathlib import Path

DATA_DIR = Path(os.environ.get("RODEO_DATA_DIR", Path(__file__).resolve().parents[2] / "data"))
DB_PATH = DATA_DIR / "rodeo.db"
# the built frontend, served by the backend when present (the Docker image); `make dev` uses Vite
STATIC_DIR = Path(__file__).resolve().parents[2] / "frontend" / "dist"
# faster-whisper model; small.en balances speed and accuracy on a laptop CPU
WHISPER_MODEL = os.environ.get("RODEO_WHISPER_MODEL", "small.en")
# a public demo on made-up data, each visitor on a private copy (app.demo_store); read as
# config.DEMO at call time so tests can flip it
DEMO = os.environ.get("RODEO_DEMO") == "1"
# the "Run your own copy" link in the demo banner; none when empty
DEMO_REPO_URL = os.environ.get("RODEO_DEMO_REPO_URL", "")
