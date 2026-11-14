# AORTA Project Status

Single source of truth for what is **Done**, **In progress**, and **Pending**. Update whenever a milestone changes.
Last updated: 2026-11-14. Spec: [PROJECT_SPECIFICATION.md](PROJECT_SPECIFICATION.md).

**Status vocabulary:** *Done* = implemented and confirmed working. *Implemented* = coded, not verified end-to-end. *Pending* = not started or unconfirmed. Mocked tests do not count as integration verification.

## Milestone tracker

| # | Milestone | Status |
|---|-----------|--------|
| M1 | Project foundation and environment | Done |
| M2 | Frontend and dashboard foundation | Done |
| M3 | Auth, profiles, saved opportunities | Done |
| M4 | Resume upload, storage, extraction | In progress |
| M5 | Complete professional profile | Implemented (migration not yet applied) |
| M6 | AI resume analysis and tailoring | Pending |
| M7 | Opportunity discovery and ingestion | Pending |
| M8 | Sources page / user-provided sources | Pending |
| M9 | Opportunity filters and verification | Pending |
| M10 | AI opportunity matching | Pending |
| M11 | Skill-gap analysis | Pending |
| M12 | Application tracking | Pending |
| M13 | Full dashboard integration | Pending |
| M14 | Security and integration testing | In progress |
| M15 | Deployment (Vercel + Render + Supabase) | Pending |

## Verified in repo (2026-11-14)

- Backend `pytest`: **16 passed** (15 earlier + `test_missing_supabase_credentials.py`, which now passes; the earlier IndentationError is resolved).
- Working tree clean; `supabase/migrations/20261102000000_resumes_schema.sql` is now committed (earlier report said untracked).
- Tests are mocked. **Not** verified against live Supabase.

## Done

- **Foundation:** React 19 + TS + Vite + Tailwind v4; FastAPI with `/api/health`; git; `.gitignore` protects env/keys; Python 3.11.7 (`backend/.venv311`).
- **Frontend:** `App.tsx` state-driven view switching; views for Overview, Opportunities, Profile, Resumes, Skill Gap, Settings.
- **Auth and profiles:** Supabase sign-in/out, session persistence, `handle_new_user()` trigger, profile updates, saved opportunities persisting across refresh.

## In progress

### M4 — Resume management
Implemented, not live-verified: `ResumesView.tsx` (PDF/DOCX, 5 MB validation); `auth.py` JWT verification; `routers/resume.py` upload/list/delete with PyMuPDF and python-docx extraction, owner-scoped storage path `<uid>/<resume_id>.<ext>`, cleanup on DB-insert failure, owner-checked delete.

**Blocker:** execute `20261102000000_resumes_schema.sql` against the real Supabase project (private bucket, 5 MB / PDF+DOCX limits, `resumes` table, RLS, storage policies, indexes, update trigger). Run a read-only query of existing storage policies first.

**Exit criteria (all required before closing M4):**
- [ ] Migration applied; table, columns, indexes, RLS, triggers confirmed
- [ ] Bucket private; storage policies confirmed
- [ ] Browser upload → FastAPI → Supabase works
- [ ] Listing persists after refresh
- [ ] Delete removes DB row and Storage object
- [ ] Real PDF and DOCX extraction (incl. DOCX tables, headers, footers)
- [ ] 5 MB limit enforced server-side, including streaming uploads
- [ ] Failure paths tested (upload, extraction, DB insert)
- [ ] Cross-user access and deletion blocked

### M14 — Security and testing
Done/implemented: Supabase auth, backend JWT verification, resume ownership checks.
Pending: RLS verification, storage policy verification, API authz tests, upload abuse protection, input validation review, error handling, logging/monitoring.

## Pending

- **M5 Profile:** *Implemented 2026-11-14, unverified live.* Education, experience, projects, certifications, skills, preferred locations already existed. Added soft skills, achievements, preferred domains editor and career goals (UI, types, service mapping, migration `20261114000000_profile_extended_fields.sql`). Remaining: apply migration to Supabase and test save/reload in the browser.
- **M6 Resume intelligence:** structured parsing, skill identification, missing-section detection, scoring, ATS analysis, suggestions, job-specific tailoring, multiple versions. *Extraction is not analysis.* Tailoring must never invent qualifications.
- **M7 Discovery:** credible-source ingestion (official portals, company careers, institutions, research orgs), storage, dedup, eligibility/deadline/compensation/location/domain extraction, source attribution, verification status, suspicious/expired detection, refresh. "Official source", "checked listing" and "independently verified" are distinct levels. Unknown deadlines stay "unknown".
- **M8 Sources page:** user URLs and uploaded PDFs/docs through the *same* pipeline as M7; attribution, dedup, refresh status, error reporting.
- **M9 Filters:** work mode (remote/hybrid/on-site), duration (1/2/3/6/12 months), domain, location, compensation, eligibility, deadline, type, organization — combinable.
- **M10 Matching:** rules + TF-IDF + embeddings; documented scoring method; matched/missing skills, eligibility check, explanation per recommendation.
- **M11 Skill gap:** required vs. owned skills, learning resources, progress tracking, recalculation on profile change.
- **M12 Application tracking:** Interested → Preparing → Applied → Assessment → Interview → Selected / Rejected / Expired, tied to saved opportunities. Nothing submitted without explicit user approval.
- **M13 Dashboard:** real user data (profile completion, resume status, recommendations, deadlines, saved, applications, skill gap, next actions) in place of mock data.
- **M15 Deployment:** prod env vars, API base URL, Supabase prod + auth redirects, backend CORS (currently localhost:5173 only), deploy, prod verification.
- **Testing:** Vitest (frontend), Playwright (E2E), API integration tests, live-Supabase tests, production checks.

## Recommended order

1. Finish M4 (migration + live upload/list/extract/delete)
2. M5 profile
3. M6 resume intelligence
4. M7 discovery with a few official sources
5. M9 filters and verification
6. M10 matching
7. M13 dashboard
8. M14/M15 testing, security, deploy

Sources page (M8), skill-gap roadmap (M11) and advanced tracking (M12) follow once discovery and matching work.

## Progress log

| Date | Entry |
|------|-------|
| 2026-11-12 | Storage-policy validation blocks cleaned; redundant `ILIKE '%OR%'` checks removed; next: read-only query of existing policies. |
| 2026-11-14 | Status doc created. Repo check: 16/16 backend tests pass (mocked); resumes migration committed but still unexecuted. |
| 2026-11-14 | M5: added soft skills, achievements, career goals, domain editor; frontend build, lint and 4 tests pass; migration not applied. |
