from fastapi import FastAPI
from .routers import resume
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="AORTA Backend")

# Allow Vite dev server origin
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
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
