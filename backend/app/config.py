import os
from pathlib import Path

DATA_DIR = Path(os.environ.get("RODEO_DATA_DIR", Path(__file__).resolve().parents[2] / "data"))
DB_PATH = DATA_DIR / "rodeo.db"
