from fastapi import FastAPI

app = FastAPI(title="Rodeo")


@app.get("/api/health")
def health():
    return {"status": "ok"}
