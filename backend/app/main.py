import os

from fastapi import FastAPI
from .routers import resume
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="AORTA Backend")

# Allowed browser origins: local Vite dev server plus any comma-separated CORS_ORIGINS
_extra_origins = [o.strip().rstrip("/") for o in os.getenv("CORS_ORIGINS", "").split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", *_extra_origins],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include resume router
app.include_router(resume.router)

@app.get("/api/health", response_class=JSONResponse)
async def health_check():
    """Minimal health‑check endpoint."""
    return {"status": "ok", "service": "aorta-api", "healthy": True}
