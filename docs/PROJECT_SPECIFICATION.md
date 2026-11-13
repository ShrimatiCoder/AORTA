# AORTA — Project Specification

Version 1.0 · 23 October 2026 · Source of truth for scope, stack, workflow and priorities.

**AORTA** = Automatic Optimized Resume Tailoring and Addressing. An AI-powered career platform for students and early-career professionals in India: discover credible opportunities, check eligibility, close skill gaps, tailor resumes, and track applications.

## 1. Objectives

- Discover verified jobs, internships, research and early-career openings across India.
- Match opportunities to a user's education, skills, projects, experience and preferences.
- Identify eligibility requirements and skill gaps.
- Tailor resumes to a job description **without inventing qualifications or experience**.
- Help prepare application materials and communications.
- Track deadlines, saved opportunities and application progress; keep the profile continuously updatable.

**Constraints:** strictly free-tier budget, intermediate dev experience, AI is the main priority, 8-week timeline. Providers (LLM, embeddings, opportunity APIs) must be swappable; never assume unlimited free access.

## 2. Tech stack

| Layer | Choice | Role |
|---|---|---|
| Frontend | React + Vite (+ TypeScript) | Dashboard, forms, listings, resume editor |
| Styling | Tailwind CSS | Responsive, consistent UI |
| Backend | Python + FastAPI | REST APIs, business logic, resume processing, matching, AI orchestration |
| Database | PostgreSQL (Supabase) | Single source of truth |
| Auth | Supabase Auth | Sign-up/in, sessions, JWT; protected by RLS |
| AI / NLP | scikit-learn (TF-IDF), embeddings, LLM API | Matching, explanations, tailoring |
| Resume parsing | PyMuPDF + python-docx | PDF text extraction, DOCX read/generate |
| Deployment | Vercel (frontend), Render (backend), Supabase | Free tiers |
| Testing | Pytest, Vitest, Playwright | Backend / component / E2E |
| Opportunity sources | Official APIs, permitted source monitoring | Collection |
| VCS | Git + GitHub | |

## 3. Architecture

Modular client-server: **React UI → FastAPI → Supabase (Postgres, Auth, Storage) + AI/data services** (NLP, LLM, embeddings, opportunity sources).

Flow: user signs in and uploads a resume → frontend sends authorized requests to FastAPI → backend parses, validates and saves a structured profile → ingestion normalizes opportunities → matching evaluates eligibility, relevance and gaps → AI generates explanations and tailored content from the user's *actual* data → results stored and shown in the dashboard → user reviews and explicitly approves any external communication.

**Architectural rule:** API credentials and LLM keys stay on the backend. Enforce per-user access, validate uploads, and never trust opportunity content or AI output unchecked.

## 4. User workflow

1. **Sign up & profile** — education, skills, projects, certifications, experience, preferred domains/locations/opportunity types.
2. **Upload or build resume** — PDF/DOCX parsed into editable structured fields.
3. **Discover & verify opportunities** — collect from official sources, normalize, check credibility, track deadlines, flag duplicates/suspicious listings.
4. **Eligibility & match** — hard rules, relevance score, missing skills, explanation per opportunity.
5. **Tailored resume** — draft for a selected opportunity from existing qualifications only.
6. **Review & prepare** — resume, cover letter, messages; user edits and approves before anything leaves the app.
7. **Track & improve** — save, record status, deadline reminders, update profile → refresh matches.

The loop is continuous: profile updates should trigger refreshed matches and new resume versions.

## 5. Dashboard sections

Overview · Recommended Opportunities · Active · Expired (kept for reference, not actionable) · Saved / Safe for Later · Profile & Resume · Skill-Gap Analysis · Career Roadmap · Applications (planned → prepared → submitted → assessment → interview → offer / rejected / withdrawn) · Communications (drafts) · Notifications.

**Status logic — two independent axes, never overwrite each other:**
- *Deadline status:* active, closing soon, expired, unknown.
- *User status:* new, saved, preparing, applied, etc.

An unconfirmed deadline is labelled **unknown**, never assumed active. Show dates in the user's local time zone.

## 6. Opportunity collection & verification

Quality over quantity. Pipeline: **Collect → Normalize → Verify → Deduplicate → Classify → Monitor.**

Normalized fields: title, organization, location, eligibility, compensation, deadline, source URL, description.

| Label | Meaning |
|---|---|
| Verified source | Backed by an official/trusted source |
| Needs review | Deadline or eligibility uncertain |
| Suspicious / rejected | Credibility concerns; never recommend |
| Expired | Deadline passed or source confirms closure |

Keep source links and verification timestamps; recheck stale listings.

## 7. AI & matching

Hybrid pipeline:
1. **Eligibility rules** — education, graduation year, experience, location, age limits, etc. Exclude known disqualifiers.
2. **TF-IDF / keyword relevance** — profile text vs. opportunity description.
3. **Semantic embeddings** — meaning-level match within budget.
4. **LLM** — explain matches, summarize gaps, suggest improvements, draft materials.

Each recommendation shows: match score (relative, not a guarantee), eligibility (eligible / ineligible / needs confirmation), why it matches, missing requirements, deadline + source + last-checked, recommended action. **Eligibility failures must never be hidden by a high relevance score.**

**Tailoring safeguards:** never invent skills/achievements/experience; rephrase and prioritize genuine experience; flag missing info instead of filling gaps; keep the original resume and save tailored versions separately; require user review before external use.

## 8. Database (initial schema)

`profiles`, `skills`, `projects`, `experience`, `resumes`, `resume_versions`, `organizations`, `opportunities`, `matches`, `saved_opportunities`, `applications`, `notifications`. Later: source-check history, duplicate records, generated communications.

Rules: store files in controlled storage (not DB rows); stable IDs, foreign keys, timestamps, indexes; **RLS on everything** — a user's profile, resumes and applications are never visible to others.

## 9. Roadmap (8 weeks)

| Week | Focus |
|---|---|
| 1 | Foundation: GitHub, Vite, Tailwind, FastAPI, Supabase, env vars, health endpoint, migrations |
| 2 | Auth + profile CRUD, protected routes, education/skills/projects/experience forms |
| 3 | Resume processing: upload, extraction, structured parsing, editable fields, original storage |
| 4 | Opportunity pipeline: schema, source adapters, normalization, dedup, deadline classification |
| 5 | Matching engine: eligibility, TF-IDF, scoring, skill gaps, explanations |
| 6 | AI tailoring: LLM integration, grounded drafts, versions, mandatory review |
| 7 | Dashboard & applications: views, saved/expired, tracking, notifications, communication drafts |
| 8 | Testing (Pytest/Vitest/Playwright), security/UX fixes, deploy, E2E, document limitations |

Priority order: **Secure foundation → Profile & resume → Opportunity verification → Matching → AI tailoring → Application tracking → Testing & deployment.** Broad India-wide coverage and fresh verification may exceed 8 weeks.

## 10. First milestone

Resume upload → structured profile. Deliverables: frontend connected to FastAPI; Supabase Auth + Postgres; health endpoint; resume parse endpoint; profile create and get-current-user endpoints; PDF/DOCX extraction; editable parsed fields (education, skills, projects, experience); validation, error handling, tests.

**Done when:** a user can sign in, upload a resume, review and correct extracted data, save the profile, and retrieve it after signing in again; unauthorized users cannot access it.

> Spec names `GET /health`, `POST /resumes/parse`, `POST /profiles`, `GET /profiles/me`. The current code uses `/api/health` and `/api/resumes` (upload/list/delete); no parse or profiles endpoints exist yet — profiles currently go directly frontend → Supabase.

## 11. Security, privacy, reliability

- Supabase Auth for private routes and API operations; RLS plus server-side ownership checks (the backend uses the service-role key, so it must scope queries itself).
- Restrict upload types/sizes, validate files, block unauthorized document access.
- Secrets only in env vars / deployment secrets.
- AI output is a draft: validate facts, require approval.
- Collect minimal personal data; offer deletion/export; define retention.
- Preserve source URLs, verification timestamps, uncertainty indicators.
- **Never submit an application or send a message without explicit user approval.**
- Handle API failures, rate limits, AI outages, malformed resumes, expired sessions gracefully.

## 12. Testing & deployment

| Layer | Tool | Covers |
|---|---|---|
| Backend | Pytest | Parsing, eligibility, scoring, validation, API |
| Frontend components | Vitest | Forms, dashboard, state, rendering |
| End-to-end | Playwright | Sign-in, upload, profile, opportunity review, tracking |
| Deployment | Manual + automated | Env config, DB access, CORS, HTTPS, prod errors |

Check free-tier quotas, cold-start/sleep behavior, storage limits and external API costs before deploying and throughout development.

## 13. MVP vs. future

**MVP:** auth + editable profile; PDF/DOCX parsing; initial verified opportunities; eligibility checks + explainable matching; resume tailoring with version history; active/expired/saved views; application tracking + user-approved communication.

**Later:** broader automated source coverage, scheduled verification/stale detection, advanced semantic matching and model evaluation, career roadmaps, more resume templates/exports, analytics and reminders.

## 14. Success criteria

Evaluate on result quality, not feature count: traceable opportunity sources; correct active/expired/unknown distinction; relevant matches with visible eligibility failures; resume content grounded in the real profile; user approval before anything is sent; strict per-user data access; full sign-in → tailored resume → tracked application flow without data loss. Measure with test cases and real usage; don't assume targets are met.

## 15. Planned docs

`docs/` should grow to include: `TECH_STACK.md`, `ARCHITECTURE.md` (exists as `architecture.md`), `WORKFLOW.md`, `DATABASE_SCHEMA.md`, `API_REFERENCE.md`, `AI_MATCHING.md`, `TESTING_DEPLOYMENT.md`, `ROADMAP.md`.

## Final definition

AORTA is a verified-opportunity discovery and AI-assisted career preparation platform: credible opportunities, eligibility-aware matching, evidence-based resume tailoring, skill-gap analysis, and application tracking in one interface.
