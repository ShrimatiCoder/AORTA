# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

AORTA (Automatic Optimized Resume Tailoring and Addressing) is an AI career-assistance platform for Indian students/early-career users: opportunity discovery, matching, skill-gap analysis, resume tailoring (must never invent qualifications), and application tracking. `docs/PROJECT_SPECIFICATION.md` is the agreed spec (scope, stack, workflow, 8-week roadmap, MVP) — **work according to it**; `README.md` is the original long-form version; `docs/architecture.md` is the architecture overview. Non-negotiables from the spec: never fabricate resume content, never send/submit anything without explicit user approval, keep LLM keys backend-only, unknown deadlines are "unknown" (not active), and stay within free tiers. Much of the AI/matching work (TF-IDF, embeddings, LLM tailoring, resume parsing) is still **planned**, not implemented.

## Layout

- `frontend/` — React 19 + TypeScript + Vite + Tailwind v4 SPA (talks to Supabase directly *and* to the FastAPI backend).
- `backend/` — FastAPI app. `app/main.py` is the real app (CORS only allows `http://localhost:5173`); `backend/main.py` just re-exports it.
- `supabase/migrations/` — authoritative timestamped SQL migrations (profiles, saved_opportunities, resumes + Storage bucket + RLS).
- Python is managed with **uv**: one venv at `backend/.venv` (Python 3.11.7), deps in `backend/pyproject.toml` + `uv.lock`. Don't create other venvs or a requirements.txt.

## Commands

Backend (from `backend/`):
```bash
uv sync                                            # creates/updates the single env at backend/.venv
uv run uvicorn main:app --reload --port 8000       # health: curl localhost:8000/api/health
uv run pytest                                      # all tests
uv run pytest tests/test_resume_api.py::test_name  # single test
uv add <pkg> / uv add --dev <pkg>                  # manage deps (pyproject.toml + uv.lock)
```
Tests set dummy `SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY` in `conftest.py`; no real Supabase needed. Copy `backend/.env.example` to `backend/.env` (git-ignored; loaded by `backend/main.py`, so use `main:app`). Real runs need `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `SUPABASE_JWT_SECRET` (for HS256) in the environment.

Frontend (from `frontend/`):
```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # tsc -b && vite build
npm run lint     # oxlint
npm test         # node --test src/tests/auth_and_persistence.test.js
```
Env: copy `.env.example` to `.env.local` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`); `VITE_API_BASE_URL` must point at the backend for resume features (it throws if unset).

## Architecture notes

- **Two data paths from the frontend:** profile and saved-opportunity data go straight to Supabase via `frontend/src/services/supabaseService.ts` (protected by RLS); resume upload/list/delete go through the FastAPI backend via `services/resumeService.ts`, which attaches the Supabase session access token as a Bearer header.
- **Backend auth** (`backend/app/auth.py`): `verify_supabase_jwt` validates the Supabase JWT (HS256 with `SUPABASE_JWT_SECRET`, or RS256/ES256 via JWKS from `SUPABASE_URL/auth/v1/keys`, cached per process), checks issuer `…/auth/v1`, and returns the `sub` UUID. Routers apply `auth.auth_middleware` as a router-level dependency, which sets `request.state.user_id`.
- **Backend DB access** (`backend/app/supabase_client.py`) uses the **service-role key**, which bypasses RLS — so routers must scope every query/storage path by the verified `user_id` themselves. Importing the module raises if the env vars are missing (covered by `test_missing_supabase_credentials.py`).
- `routers/resume.py` (`/api/resumes`): validates extension, 5 MB limit, MIME type, and magic bytes for PDF/DOCX before storing to Supabase Storage + a `resumes` metadata row.
- Frontend is a single `App.tsx` state container switching among views in `components/views/` (no router); `data/mockOpportunities.ts` and a demo default profile supply mock data when Supabase isn't configured (`isSupabaseConfigured`).
