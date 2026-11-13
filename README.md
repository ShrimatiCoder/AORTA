# AORTA
# AORTA — Project Documentation

Version 1.0 · Consolidated project specification · 23 October 2026

## 1. Project overview

AORTA stands for Automatic Optimized Resume Tailoring and Addressing.

AORTA is an AI-powered career assistance platform designed primarily for students and early-career professionals. It helps users discover credible career opportunities across India, evaluate their suitability, improve their profiles, and prepare tailored resumes and applications.

The platform will combine a user's education, skills, projects, certifications, experience, and career preferences with opportunity requirements to provide personalized recommendations.

### Core objectives

- Discover verified jobs, internships, research opportunities, and relevant early-career openings across India.
- Match opportunities with a user's qualifications and career interests.
- Identify eligibility requirements and skill gaps.
- Tailor resumes to specific job descriptions without inventing qualifications or experience.
- Help users prepare application materials and professional communications.
- Track deadlines, saved opportunities, and application progress.
- Support continuous profile updates as users gain new skills, projects, and experience.

## 2. Problem statement

Students and early-career professionals often struggle to find credible opportunities, determine whether they meet eligibility requirements, customize resumes for different positions, and manage application deadlines.

AORTA addresses these problems through a centralized platform that combines verified opportunity discovery, AI-assisted resume optimization, personalized matching, and application tracking.

## 3. Technology stack

The following stack reflects the decisions finalized for the project: a strictly free-tier budget, intermediate development experience, AI as the main priority, and an eight-week implementation timeline.

[React Logo, Interactive, JavaScript, Web Development, Library PNG](https://images.openai.com/static-rsc-4/Fl2k_M2MV9G60-G7WybCJohvSsz5vwqQsQppvr32F68EV081GHJtW9RJC9qzUmIyqYoKRib8QukYMDHeoi9S68vPmo6QWCkUSZ04wokMQon4iVyQtTjASZavNLZps_OHoxGIXYHG61QQxMlUTbtbDTcfPlPzUqtZndtSvw9CQCM?purpose=inline)

Frontend — React + Vite

Builds the interactive web application, dashboard, forms, opportunity listings, and resume editor. Vite provides the development server and build tooling.

[Logo Tailwind CSS – Logos PNG](https://images.openai.com/static-rsc-4/p2CaJ-lTaLliSDsT11iqWnIoGte3Nn-TqPb9vx0DnyG3pNRUFwKyiTrRHTwujxkE6-RzemIctP2lxY9E0XJeCNWCKYEUVo0TyTjc4LaSTeziWZAyyGkkz-wN5Ks1fjXzGErpQ9TRRBN7BQ3LHCxkpLKHwRbW6Cr8Hq8vCvRr4x0?purpose=inline)

UI styling — Tailwind CSS

Provides responsive layouts, reusable styling patterns, and a consistent interface across desktop and mobile screens.

[File:Python logo 01.svg - Wikimedia Commons](https://images.openai.com/static-rsc-4/4WQnbUUJdvO4G_O54H-9RXYeiNC8ap-hadl7zQO_37z43QV44clQv_3mffdRKUsamUYFp5veqRIRVDSmAnDHlkj1JtcAh46t9rVGeEsTz7Kfg4qMWcGYIrrsCkO7nIRnHcOOcRu-Lm-tFOE47ydEtspq6XPPqxxyX0kFOlIlqkM?purpose=inline)

Backend — Python + FastAPI

Implements REST APIs, business logic, resume processing, matching, eligibility checks, and communication between the frontend, database, and AI services.

[Supabase SVG Icon - Free Supabase PNG & SVG Download](https://images.openai.com/static-rsc-4/mmSzpSnWSlpeTtirj4LRa5yelpKFVGj-uv7pn-D81vZkzPqVqUV1bJHyLAr4izbxBYsejC4D4vGX3gFJnIS53_-ZqavT6K9DFtbaBX-bK2aUd6oJkukWLm69khpAmV0I7YM8S00ro97kFnZ3RIJGuPKf8WV8OlBMxX_OoNWlRNM?purpose=inline)

Database — PostgreSQL through Supabase

Stores user profiles, skills, projects, opportunity records, matching results, saved items, and application statuses.

Authentication — Supabase Auth

Manages sign-up, sign-in, sessions, and user identity. Database access must be protected with appropriate authorization and Row Level Security policies.

[Learn Logo PNG Vectors Free Download](https://images.openai.com/static-rsc-4/cm6QRPaJr-Z8y6AAaM41VhKXFS4PNFfe7VurLShSYRnHXYy8jAPB9KB3Q2-2u-obuVSu2phb_6NtBTzBBQwbnqN3FhWJ94xrDWBaCjrVdd3-qNlqAlVHPRpQhAQVBmr6NWrsqrAWvXgiX1pxmoygmbj1LHzq1B-7PNIfvPwfGPM?purpose=inline)

AI and NLP — scikit-learn + LLM API

Uses conventional machine learning and text processing for matching, alongside a language model for resume tailoring, explanations, and drafting assistance.

[About – PyMuPDF – Medium](https://images.openai.com/static-rsc-4/za4-DfCwFnt2OhrH2Q8PSFiO-97b6R9vFJ_f7B0yRJ-Zy3jeFfgbsseYPV71hUlMLnE_PzHhjQOHPP1LMfLhNo26Gtin8P28CMa2wthafL4EWybSBV9gW4WePOwmJB5GPT-awIi0GGcaMbTdw76v12xaWkyrLMUJYhbC8191RmM?purpose=inline)

Resume processing — PyMuPDF + python-docx

Extracts text from PDFs and reads or generates DOCX documents, enabling resume parsing and structured profile creation.

[How to Use Vercel - Getting Started Guide (2026) | Delv](https://images.openai.com/static-rsc-4/II9DBEprjDf0_Y2RIUGxgZ4bjOULzr-2p-vKNBRgqy7HlRqGOMqEpPcOwUNksEJ5cF_VNDkA9VOZEQMGM7tEd68wU6Qq1Ie8oBMWk56TuhpHeXCmYhRbaAIW1gPry2H2caHr25d3R9XsGDeBbGjL3gVZdw_ZqTY_kipySshbK7A?purpose=inline)

Deployment — Vercel + Render + Supabase

Vercel hosts the frontend, Render hosts the FastAPI backend, and Supabase provides the database and authentication services.

### Supporting tools

| Purpose                | Selected tools                                |
| ---------------------- | --------------------------------------------- |
| Opportunity collection | Official APIs and permitted source monitoring |
| Matching               | Rules, TF-IDF, semantic embeddings            |
| Backend testing        | Pytest                                        |
| Frontend testing       | Vitest                                        |
| End-to-end testing     | Playwright                                    |
| Version control        | Git + GitHub                                  |

Free-tier constraint: All services should be selected and configured to remain within available free quotas. An LLM API, embedding service, or third-party opportunity API may have limited free usage or require payment. The architecture must allow provider changes and must not assume unlimited free access.

## 4. System architecture

AORTA will use a modular client-server architecture. The frontend handles user interaction, the FastAPI backend processes requests, and Supabase provides persistent storage and authentication.

User interface

React + Vite + Tailwind CSS

Dashboard · Resume editor · Opportunities · Applications

Backend API

Python + FastAPI

Validation · Business rules · Matching · AI orchestration

Supabase

PostgreSQL, Auth, access policies

AI and data services

NLP, LLM API, embeddings, opportunity sources

### How the components interact

1. The user signs in and submits profile information or uploads a resume.
2. The frontend sends authorized requests to FastAPI.
3. The backend parses the resume, validates the data, and saves the structured profile.
4. Opportunity ingestion services collect and normalize records from permitted sources.
5. Matching services evaluate eligibility, relevance, and skill gaps.
6. The AI service generates explanations and tailored resume content using the user's actual qualifications.
7. Results are stored and displayed in the dashboard.
8. The user reviews application materials, explicitly approves external communications, and tracks application progress.

Architectural rule: Keep API credentials and LLM keys on the backend. Enforce user-specific access controls, validate uploaded files, and never trust opportunity content or AI-generated output without appropriate checks.

## 5. Complete user workflow

### 01

Sign up and create a profile

Register, sign in, and enter education, skills, projects, certifications, experience, preferred domains, locations, and opportunity types.

### 02

Upload or create a resume

Upload a PDF/DOCX resume or build one from scratch. Extract its contents into editable, structured profile fields.

### 03

Discover and verify opportunities

Collect opportunities from official sources, normalize their details, check source credibility, track deadlines, and flag duplicates or suspicious listings.

### 04

Evaluate eligibility and match

Apply hard eligibility rules, calculate relevance scores, identify missing skills, and explain why each opportunity is suitable or unsuitable.

### 05

Generate a tailored resume

Select an opportunity and produce a targeted resume draft using relevant existing qualifications, projects, skills, and experience.

### 06

Review and prepare application

Review the resume, cover letter, and other application material. Edit and approve everything before external submission or communication.

### 07

Track and improve

Save opportunities, record application statuses, monitor deadlines, receive reminders, and update the profile as new experience is gained.

The workflow is continuous, not one-time: when a user updates a project, skill, or experience, AORTA should refresh relevant matches and support future resume versions.

## 6. Dashboard and interface design

The dashboard should centralize opportunity discovery, application management, and career improvement. Each section should have a clear purpose.

| Section                   | Main functionality                                                                                               |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Overview                  | Summary of recommended opportunities, upcoming deadlines, saved items, applications, and profile completeness.   |
| Recommended Opportunities | Personalized jobs, internships, research positions, and other relevant openings.                                 |
| Active Opportunities      | Opportunities whose deadlines are still open, subject to the latest verified information.                        |
| Expired Opportunities     | Opportunities with passed deadlines, retained for reference but not presented as currently actionable.           |
| Safe for Later / Saved    | Opportunities bookmarked for future review. Expired items remain visibly marked as expired.                      |
| Profile & Resume          | Edit education, skills, projects, certifications, experience, preferences, and resume versions.                  |
| Skill-Gap Analysis        | Compare current qualifications with selected opportunity requirements and identify areas to improve.             |
| Career Roadmap            | Suggested learning priorities, projects, and experience-building actions based on target roles.                  |
| Applications              | Track planned, prepared, submitted, assessment, interview, offer, rejection, and withdrawn states as applicable. |
| Communications            | Draft emails, cover letters, and professional messages for review and approval.                                  |
| Notifications             | Deadline reminders, newly matched opportunities, application updates, and profile-related prompts.               |

### Opportunity status logic

The interface should distinguish two different kinds of status:

- Deadline status: Active, closing soon, expired, or unknown.
- User status: New, saved, preparing, applied, or another relevant application state.

A saved opportunity can expire; an applied opportunity can also have a closed deadline. These statuses should not overwrite each other.

Dates should be displayed in the user's local time zone where relevant. If a deadline cannot be confirmed, AORTA must label it as unknown rather than assume that the opportunity is active.

## 7. Opportunity collection and verification

Opportunity quality is a core requirement: AORTA should prioritize credible, relevant listings across India instead of maximizing the number of results.

### Data collection pipeline

1. Collect: Retrieve records through official APIs, institution websites, company career pages, and other permitted monitoring methods.
2. Normalize: Convert records into a consistent format, including title, organization, location, eligibility, compensation, deadline, source URL, and description.
3. Verify: Check the source, official application link, publication details, and available deadline information.
4. Deduplicate: Detect repeated listings using source identifiers, URLs, organization names, titles, and other relevant fields.
5. Classify: Assign opportunity type, domain, experience level, compensation category, and deadline status.
6. Monitor: Refresh records when possible, flag outdated listings, and distinguish confirmed information from unverified details.

### Verification labels

| Label                 | Meaning                                                                      |
| --------------------- | ---------------------------------------------------------------------------- |
| Verified source       | The listing is supported by an official or otherwise trusted source.         |
| Needs review          | Some information, such as the deadline or eligibility, remains uncertain.    |
| Suspicious / rejected | Credibility concerns exist; do not recommend it as a trusted opportunity.    |
| Expired               | The application deadline has passed or the official source confirms closure. |

A trusted source does not guarantee that every detail remains current. Verification timestamps and source links should be retained, and stale listings should be rechecked where possible.

## 8. AI and opportunity-matching logic

AORTA will use a hybrid matching approach, combining deterministic rules, traditional NLP, semantic embeddings, and an LLM.

Stage 1 — Eligibility rules

Check explicit requirements such as education, graduation year, experience, location, age limits where relevant, and other stated eligibility conditions. Exclude opportunities with known disqualifying conditions.

Stage 2 — TF-IDF and keyword relevance

Compare resume/profile text with opportunity descriptions to find overlapping skills, technologies, projects, and role-specific terms.

Stage 3 — Semantic embeddings

Compare the meaning of the user's experience with job requirements, even when different words describe similar skills. Use a suitable embedding model within the available budget.

Stage 4 — LLM-assisted explanation and tailoring

Explain the match, summarize gaps, suggest relevant profile improvements, and draft opportunity-specific resumes or application materials.

### Matching output

Each recommendation should show:

- Match score: A relative relevance estimate, not a guarantee of selection.
- Eligibility: Eligible, ineligible, or needs confirmation.
- Why it matches: Relevant skills, projects, education, and experience.
- Missing requirements: Gaps or conditions the user must investigate.
- Deadline and source: Verified date when available, last-checked information, and the official application link.
- Recommended action: Apply, improve a specific skill, save, or review eligibility.

The matching score should be calibrated and explainable. Eligibility failures must not be hidden by a high relevance score.

### Resume-tailoring safeguards

- Never invent skills, achievements, qualifications, or work experience.
- Rephrase and prioritize genuine experience to align with the role.
- Identify missing information rather than filling gaps with fabricated claims.
- Preserve an original resume and save tailored versions separately.
- Require user review before a tailored resume or message is used externally.

## 9. Core database design

PostgreSQL should be the single source of truth for persistent application data. A practical initial schema includes:

| Table                 | Purpose                                                                        |
| --------------------- | ------------------------------------------------------------------------------ |
| `profiles`            | User identity reference, education summary, preferences, and profile metadata. |
| `skills`              | Normalized skills associated with a user or opportunity.                       |
| `projects`            | Project descriptions, technologies, outcomes, and links.                       |
| `experience`          | Work, internship, research, and relevant experience records.                   |
| `resumes`             | Original uploads, parsed content references, and resume metadata.              |
| `resume_versions`     | Tailored drafts, version history, and associated opportunity IDs.              |
| `organizations`       | Employers, universities, research institutes, and other organizations.         |
| `opportunities`       | Listing details, source, eligibility, deadlines, and verification status.      |
| `matches`             | Eligibility results, relevance scores, gap analysis, and explanations.         |
| `saved_opportunities` | Bookmarks and user-specific saved status.                                      |
| `applications`        | Application progress, dates, notes, and linked resume versions.                |
| `notifications`       | Reminder type, scheduled date, delivery status, and read status.               |

Additional tables for source-check history, duplicate records, and generated communications can be introduced as the system grows.

Important implementation details: Store uploaded documents in controlled file storage rather than directly in ordinary database rows where practical. Use stable IDs, foreign keys, timestamps, indexes, and Row Level Security. A user's private profile, resumes, and application records must never be accessible to another user without explicit authorization.

## 10. Eight-week implementation roadmap

The roadmap is designed to produce a usable MVP first, then add the more demanding AI and opportunity-collection features.

Week 1

Project foundation

Set up GitHub, React/Vite, Tailwind, FastAPI, Supabase, environment variables, API health endpoint, and database migrations.

Week 2

Authentication and profile

Implement sign-up/sign-in, protected routes, profile CRUD, and education, skills, projects, and experience forms.

Week 3

Resume processing

Implement PDF/DOCX upload, text extraction, structured parsing, editable profile fields, and original-resume storage.

Week 4

Opportunity pipeline

Build the opportunity schema, source adapters, normalization, deduplication, source tracking, and deadline classification.

Week 5

Matching engine

Implement eligibility rules, TF-IDF similarity, initial relevance scoring, skill-gap analysis, and match explanations.

Week 6

AI resume tailoring

Integrate a budget-compatible LLM provider, create grounded resume drafts, save versions, and require user review.

Week 7

Dashboard and applications

Build opportunity views, saved and expired sections, application tracking, notifications, and communication drafts.

Week 8

Testing and deployment

Run Pytest, Vitest, and Playwright; fix security and UX issues; deploy; test the end-to-end workflow; document limitations.

The roadmap assumes a focused MVP, consistent development time, and limited initial data-source integrations. Broad India-wide coverage and consistently fresh verification may require additional work beyond the eight-week target.

## 11. First coding milestone

The first milestone is to establish the complete path from resume upload to a structured user profile. This creates the foundation for matching, tailoring, and opportunity recommendations.

### Deliverables

- React + Vite frontend connected to FastAPI.
- Supabase project with PostgreSQL and authentication configured.
- API health-check endpoint: `GET /health`
- Resume parsing endpoint: `POST /resumes/parse`
- Profile creation endpoint: `POST /profiles`
- Current-user profile endpoint: `GET /profiles/me`
- PDF/DOCX text extraction using PyMuPDF and python-docx.
- Editable parsed fields for education, skills, projects, and experience.
- Basic validation, error handling, and tests.

### Definition of done

The user can sign in, upload a supported resume, review extracted information, correct errors, save the profile, and retrieve it after signing in again. Unauthorized users cannot access the profile.

## 12. Security, privacy, and reliability

These requirements should be built into the architecture rather than added at the end.

- Authentication: Use Supabase Auth and protect private routes and API operations.
- Authorization: Apply Row Level Security and server-side ownership checks.
- File security: Restrict upload types and sizes, validate files, and prevent unauthorized document access.
- Secret management: Store credentials in environment variables or deployment secrets, never in frontend code or GitHub.
- AI reliability: Treat generated content as a draft; validate facts and require user approval.
- Data privacy: Collect only necessary personal information, provide deletion/export options where appropriate, and define retention rules.
- Opportunity integrity: Preserve source URLs, verification timestamps, and uncertainty indicators.
- Application safety: Never submit an application or send an email/message without explicit user approval.
- Resilience: Handle API failures, rate limits, unavailable AI providers, malformed resumes, and expired authentication sessions gracefully.

## 13. Testing and deployment strategy

| Test layer                 | Tool               | What it validates                                                                       |
| -------------------------- | ------------------ | --------------------------------------------------------------------------------------- |
| Backend unit and API tests | Pytest             | Parsing, eligibility rules, scoring, validation, and API behavior.                      |
| Frontend component tests   | Vitest             | Forms, dashboard components, state changes, and rendering.                              |
| End-to-end tests           | Playwright         | Sign-in, resume upload, profile creation, opportunity review, and application tracking. |
| Deployment checks          | Manual + automated | Environment configuration, database access, CORS, HTTPS, and production error handling. |

Deployment responsibilities:

- Vercel: Frontend build and hosting.
- Render: FastAPI service.
- Supabase: Authentication and PostgreSQL database.

Free-tier quotas, service availability, sleep behavior, storage limits, and external API costs should be checked before deployment and monitored throughout development.

## 14. MVP scope versus future enhancements

MVP — First release

Must-have features

- Authentication and editable profile.
- PDF/DOCX resume parsing.
- Initial verified opportunity collection.
- Eligibility checks and explainable matching.
- Resume tailoring with version history.
- Active, expired, and saved opportunity views.
- Application tracking and user-approved communication.

Future enhancements

After the MVP is stable

- Broader automated source coverage across India.
- Scheduled verification and stale-listing detection.
- More advanced semantic matching and model evaluation.
- Personalized career roadmaps and learning recommendations.
- Additional resume templates and export formats.
- Advanced analytics, reminders, and application insights.

The distinction matters: the MVP should demonstrate a reliable end-to-end workflow before adding a large number of integrations or advanced AI features.

## 15. Success criteria

AORTA should be evaluated on the quality and usefulness of its results, not simply the number of features implemented.

- Opportunity credibility: Listings have traceable sources and transparent verification status.
- Deadline reliability: Expired and uncertain opportunities are correctly distinguished from active ones.
- Matching quality: Recommendations are relevant and eligibility failures are visible.
- Resume accuracy: Generated content remains grounded in the user's actual profile.
- User control: Users approve external communications and applications before they are sent.
- Data security: Users can access only records they are authorized to view.
- Workflow completion: A user can progress from sign-in to a tailored resume and tracked application without losing information.

Measure these criteria with test cases and real usage data when available; do not assume performance targets have already been achieved.

## 16. Recommended project documentation

To keep the project organized as development progresses, maintain these documents in the GitHub repository.

| Document                        | Contents                                                                             |
| ------------------------------- | ------------------------------------------------------------------------------------ |
| `README.md`                     | Project overview, features, prerequisites, setup, and run instructions.              |
| `docs/PROJECT_SPECIFICATION.md` | Problem statement, objectives, requirements, scope, and constraints.                 |
| `docs/TECH_STACK.md`            | Selected technologies, responsibilities, compatibility, and free-tier assumptions.   |
| `docs/ARCHITECTURE.md`          | Component architecture, data flow, and service integrations.                         |
| `docs/WORKFLOW.md`              | User journey, opportunity lifecycle, matching logic, and application approval flow.  |
| `docs/DATABASE_SCHEMA.md`       | Tables, relationships, field definitions, and access policies.                       |
| `docs/API_REFERENCE.md`         | Endpoints, request/response formats, authentication, and errors.                     |
| `docs/AI_MATCHING.md`           | Eligibility rules, scoring strategy, embeddings, prompt constraints, and evaluation. |
| `docs/TESTING_DEPLOYMENT.md`    | Test strategy, environment setup, deployment, monitoring, and troubleshooting.       |
| `docs/ROADMAP.md`               | Eight-week milestones, deliverables, and completion status.                          |

## Final project definition

AORTA is a verified-opportunity discovery and AI-assisted career preparation platform. Its core value is bringing together credible opportunities, eligibility-aware matching, evidence-based resume tailoring, skill-gap analysis, and application tracking in one interface.

The implementation priority should be:

Secure foundation → User profile and resume → Opportunity verification → Matching engine → AI tailoring → Application tracking → Testing and deployment.

This sequence keeps the project aligned with the chosen technology stack, the eight-week timeline, and the strict free-tier budget while establishing a clear path for future improvements.

## 17. Local setup and development instructions

### Prerequisites
- **Node.js**: v20+ and `npm` v10+
- **Python**: 3.12+ (Python 3.14 recommended)
- **Git**

### Backend Setup
1. Open a terminal and navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Activate the virtual environment:
   ```bash
   source .venv/bin/activate    # or: source venv/bin/activate
   ```
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Start the FastAPI development server:
   ```bash
   uvicorn main:app --reload --port 8000
   ```
5. Test the health endpoint:
   ```bash
   curl http://localhost:8000/api/health
   # Expected response: {"status":"ok","service":"aorta-api","healthy":true}
   ```

### Frontend Setup
1. In a separate terminal, navigate to the frontend directory:
   ```bash
   cd frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run the development server:
   ```bash
   npm run dev
   ```
   Open `http://localhost:5173` in your browser.
4. Run the production build:
   ```bash
   npm run build
   ```

