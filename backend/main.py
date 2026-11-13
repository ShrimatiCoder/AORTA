"""
AORTA Backend Entrypoint
Exposes the FastAPI app from app.main so both `uvicorn app.main:app` and `uvicorn main:app` work.
"""
from app.main import app

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)
