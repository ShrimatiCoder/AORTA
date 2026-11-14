"""
AORTA Backend Entrypoint
Exposes the FastAPI app from app.main so both `uvicorn app.main:app` and `uvicorn main:app` work.
"""
from pathlib import Path

from dotenv import load_dotenv

# Load backend/.env before importing the app (real env vars take precedence).
load_dotenv(Path(__file__).parent / ".env")

from app.main import app  # noqa: E402

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)
