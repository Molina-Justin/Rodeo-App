import os
import tempfile

# must run before app.config is imported so tests never touch the real data dir
os.environ["RODEO_DATA_DIR"] = tempfile.mkdtemp(prefix="rodeo-test-")
