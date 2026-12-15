# AORTA architecture

Updated 8 December 2026. This document describes the current working implementation; the project specification describes the broader product goal.

## Current application

```text
Astro routes / React / TypeScript / Tailwind
  ├── Supabase Auth: sign-in and sessions
  ├── Supabase PostgreSQL: profiles, saved_opportunities, resumes (RLS)
  ├── Supabase Storage: private resumes bucket (RLS)
  ├── extract-resume Edge Function: authenticated PDF/DOCX text extraction
  └── opportunities catalog: read-only for signed-in users

Operator → import-jsearch Edge Function → JSearch → opportunities catalog
```

The frontend does not call FastAPI. `backend/` retains an earlier, independently tested resume API, but is not required to run the current interface. Its asymmetric JWT verification needs repair before that API is used again. Do not introduce new duplicate resume behavior there.

Astro serves the dashboard at `/` and the catalog at `/opportunities/`. Both hydrate the existing React workspace, which handles authentication, navigation, and listing interactions. JSearch is implemented as a server-side import. AI generation remains planned.

## Profile-based skill matching

Implemented locally on 11 December 2026. `frontend/src/utils/opportunityMatching.ts` computes listed skill coverage in the browser from profile skills and project technologies. It uses exact, case-insensitive skill comparison with a small explicit alias map (for example JS/JavaScript and Postgres/PostgreSQL). It does not infer skill possession from free-text descriptions, education or certificates.

Catalog rows currently have no structured requirements field. The matcher reads dedicated single-line lists labeled `Skills:`, `Required skills:`, `Skills required:` or `Technical skills:` from descriptions, splitting comma, semicolon or pipe-separated values. If no explicit list is available, requirements are unavailable and the score is omitted. Multiline requirements, prose extraction, semantic matching and eligibility checks remain future work.

Coverage is the percentage of unique listed skills recorded in the profile, with matching evidence and unrecorded skills shown in listing details and the opportunity-specific Skill Gap Analysis view. Listings are ranked by coverage; unscored listings remain last, preserving their catalog order. Profile changes recompute results without external AI calls or database writes. Demo mode uses the same algorithm on the sample profile. Unknown deadlines retain their existing status; expired listings are excluded from dashboard recommendations and skill-gap selection.

Validation: 30 frontend tests passed, production build passed, and a local browser check with isolated profile/catalog responses confirmed project evidence, alias matching, unavailable requirements, profile edits updating scores, ranking and detail rendering. This does not establish the coverage of skill lists in the production catalog.

## Source ownership

- `frontend/src/App.tsx`: session, navigation, profile and opportunity state, resume operation orchestration.
- `frontend/src/services/supabaseService.ts`: profile and bookmark persistence.
- `frontend/src/services/resumeService.ts`: upload, list mapping, and resume service entry points.
- `frontend/src/services/resumeOperations.ts`: deletion and extraction operations with an injectable client for regression tests.
- `supabase/functions/extract-resume/`: authenticated extraction using unpdf and Mammoth; operates as the caller under RLS.
- `supabase/migrations/`: database and Storage policy definitions. Education, experience, projects, and certifications are fields in profiles, not standalone tables.
- `frontend/src/data/mockOpportunities.ts`: demo opportunity records; scores are illustrative.

## Resume lifecycle

1. Validate extension, size (5 MB), and signature in the browser.
2. Upload to the private bucket under the authenticated user's folder.
3. Insert metadata with pending extraction status. Attempt object cleanup if insertion fails.
4. Invoke `extract-resume`, which validates identity, reads the caller's record/file, validates document structure, and records extraction results.
5. Refresh the list. Display pending, completed, empty, or failed extraction and any stored error message. Upload success and extraction failure are separate outcomes.
6. Allow explicit extraction retry. An unavailable function can leave the row pending; the UI explains refresh/retry rather than assuming success. Do not mark an invocation timeout as a server failure: the remote operation might still finish.
7. On deletion, remove the object before its metadata. If object removal fails, keep the row and show a retryable error. If metadata removal fails, retain the row and ask the user to retry deletion.

Storage and database mutations are not transactional. These operations depend on the deployed RLS policies. A future durable job system should coordinate simultaneous extraction/deletion, orphan cleanup, and automatic retries. Scanned PDFs require OCR and are currently unsupported. Tailoring matches resume text to catalog opportunity wording in the browser. Users review proposed highlights and skill ordering, edit the resulting plain-text draft, and save a private snapshot in `tailored_resume_versions`. Primary selection and generative AI rewriting remain unavailable.

Demo reset is disabled while authenticated and also guarded in the handler. It must never populate a signed-in user's editable profile with demo defaults.

## Development and validation

From `frontend/`:

```sh
npm install
npm run dev
npm test
npm run build
npm run lint
```

Copy `frontend/.env.example` to `.env.local` and set the Supabase project URL and publishable key. Deploy migrations and `extract-resume` to that project before testing authenticated flows. The function performs its own authentication; the checked-in function config disables the gateway JWT check for this function only.

Frontend operation tests exercise the actual service functions using a fake Supabase client, including storage failures, metadata failures, inaccessible rows, extraction statuses, and network failures. They do not verify a deployed database or Edge Function. Browser and deployed cross-user isolation tests are still needed.

For maintenance of the retained Python API, use `uv sync` and `uv run pytest` in `backend/`. Dependencies are declared in `pyproject.toml` and `uv.lock`; there is no requirements.txt.

## India opportunities import

Deploy migration `20261207000000_opportunities.sql` to the target Supabase project, then deploy `import-jsearch` using the checked-in function configuration. Configure these secrets in the project's Edge Function settings:

- `JSEARCH_API_KEY` — RapidAPI JSearch subscription key by default.
- `JSEARCH_TRANSPORT` — optionally set to `direct` for an OpenWeb Ninja key, or leave unset for RapidAPI.
- `OPPORTUNITIES_IMPORT_SECRET` — a high-entropy secret dedicated to invoking this function. Keep it with your operator credentials.

The function uses Supabase's injected URL and service role credentials. Invoke it from a trusted environment with `POST` and the importer secret in the `x-import-secret` header. For example, if your shell already has the secret and project URL:

```sh
curl --fail-with-body -X POST \
  -H "x-import-secret: ${OPPORTUNITIES_IMPORT_SECRET}" \
  "${AORTA_SUPABASE_URL}/functions/v1/import-jsearch"
```

One run requests one page each of Indian entry-level jobs and internships posted in the past month. The importer upserts by provider and listing ID, so reruns preserve bookmarks. Missing deadlines stay unknown. Provider pay text is preserved, and importing a result does not verify it. The catalog retains older records and does not infer that a job has closed from its absence in search results. Run it manually to validate coverage and quota before configuring a schedule.

Signed-in users see the shared catalog on Overview and Explore Opportunities. Demo mode uses fixtures, and existing demo bookmarks remain in Saved. Search providers and API keys are not exposed to the browser.

Use the same authenticated importer with `?scope=iit` or `?scope=nit` to request a page of institute internships and retain matching employers. These searches cover listings indexed by JSearch, including indexed LinkedIn jobs. Faculty posts and government notices can be added after checking the issuing organisation's notice, application link and closing date. Reviewed batches live in `supabase/catalog/` and upsert by programme and intake so saved listings keep their IDs.
