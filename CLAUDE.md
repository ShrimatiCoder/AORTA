# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

AORTA (Automatic Optimized Resume Tailoring and Addressing) is an AI career-assistance platform for Indian students/early-career users: opportunity discovery, matching, skill-gap analysis, resume tailoring (must never invent qualifications), and application tracking. `docs/PROJECT_SPECIFICATION.md` is the agreed spec (scope, stack, workflow, 8-week roadmap, MVP) — **work according to it**; `README.md` covers navigation and local setup; `docs/architecture.md` is the architecture overview. Non-negotiables from the spec: never fabricate resume content, never send/submit anything without explicit user approval, keep LLM keys backend-only, unknown deadlines are "unknown" (not active), and stay within free tiers. Much of the AI/matching work (TF-IDF, embeddings, LLM tailoring, resume parsing) is still **planned**, not implemented.

## Current implementation

Read `docs/architecture.md` for the implemented data flow. The React frontend calls Supabase directly for profiles, bookmarks, and resume storage, and invokes `extract-resume` for text extraction. It does not call FastAPI or require `VITE_API_BASE_URL`.

- `frontend/`: Astro + React + TypeScript + Tailwind.
- `supabase/migrations/`: authoritative database and Storage policies.
- `supabase/functions/extract-resume/`: PDF/DOCX extraction with caller authentication and RLS.
- `backend/`: retained Python/FastAPI implementation, not used by the frontend. Its asymmetric JWT verification requires repair before reuse.

## Commands

Frontend, from `frontend/`: `npm install`, `npm run dev`, `npm test`, `npm run build`, `npm run lint`.
Copy `.env.example` to `.env.local` and configure the Supabase URL and publishable key. Never put provider or service-role secrets in frontend environment variables.

Retained backend, from `backend/`: `uv sync`, `uv run pytest`, `uv run uvicorn main:app --reload --port 8000`.
Use the single `backend/.venv`, `pyproject.toml`, and `uv.lock`. Do not create another environment or requirements.txt.

## Boundaries

Preserve RLS on profiles, saved opportunities, resumes, and the private Storage bucket. Delete private files before metadata, preserving a retry path for failures. Report extraction independently of successful upload, and offer explicit recovery. Keep demo reset unavailable to signed-in users.

JSearch imports Indian jobs and internships into the shared catalog through `supabase/functions/import-jsearch/`. The first live import is pending. Demo mode uses fixtures and illustrative scores. Astro serves the dashboard and opportunities routes. Avoid duplicating the active Supabase workflow in the retained FastAPI implementation.
