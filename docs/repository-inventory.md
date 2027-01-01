# AORTA repository inventory

Reviewed 8 December 2026 against the current working tree, including uncommitted files. The [product specification](PROJECT_SPECIFICATION.md) describes intended features. This inventory describes what the code implements.

## Where RapidAPI fits

JSearch supplies listings. RapidAPI is one of two ways the importer can reach JSearch. The latest commit at review time (`a7c6437`) contains no textual reference to RapidAPI or OpenWeb Ninja. The importer, its migration, and its tests are in the working tree and are still untracked by Git. The importer was separately deployed to Supabase.

| Importer setting | Destination | Credential |
| --- | --- | --- |
| `JSEARCH_TRANSPORT` omitted or set to `rapidapi` | `jsearch.p.rapidapi.com/search-v2` | RapidAPI app key with JSearch access, sent as `x-rapidapi-key` |
| `JSEARCH_TRANSPORT=direct` | `api.openwebninja.com/jsearch/search-v2` | OpenWeb Ninja key with JSearch access, sent as `x-api-key` |

Both paths read the provider credential from the server-side secret `JSEARCH_API_KEY`. A separate secret, `OPPORTUNITIES_IMPORT_SECRET`, authorizes an operator to start an import. Opening the dashboard reads stored listings from Supabase. Only invoking the importer can use the JSearch credential. The repository establishes neither provider account ownership nor subscription or billing status. [Function configuration](../supabase/functions/import-jsearch/index.ts) · [HTTP requests](../supabase/functions/import-jsearch/jsearch.ts)

## Implementation by area

| Area | Present in the working tree | Limits and missing features |
| --- | --- | --- |
| Interface and accounts | Astro, React, TypeScript, Tailwind, Supabase sign-up/sign-in, demo mode, editable profile and bookmarks | Profile entry is manual. |
| Database and storage | Four SQL migrations cover profiles, bookmarks, resume metadata and private files, extended profile fields, and a shared opportunity catalog. SQL defines ownership policies and authenticated catalog reads. | Application tracking, notifications have no backing tables. |
| Resume management | PDF/DOCX upload up to 5 MB, listing, deletion, extraction status and retry. The Edge Function uses unpdf and Mammoth to extract selectable text. | Private tailored text versions support opportunity selection, evidence-based suggestions, manual edits, saving and reopening. OCR, generative rewriting and formatted exports remain unavailable. |
| Job and internship discovery | Manual JSearch import requests one page each of jobs and internships in India. It normalizes rows and deduplicates by provider ID. Signed-in users can search, filter, inspect source links and bookmark stored listings. | No scheduled import, automated source verification, closure checks, cross-provider deduplication or proven live JSearch coverage. No runtime adapters for Apify, Exa, Tavily, AICTE or academic sources. |
| Matching and dashboard | Deadline classification, bookmarks, profile completeness, profile-based listed skill coverage, ranked opportunities and opportunity-specific skill gaps | Scores use profile skills and project technologies with explicit listing skill lists; missing requirements stay unscored. Personalized eligibility, semantic matching and career roadmaps are pending. The matching changes were validated locally on 11 December and have not been deployed by this task. The overview uses an illustrative application count of three. |
| Applications and communications | Settings UI has local email-alert and reminder switches | No application workflow, notification delivery, cover-letter drafting or employer messaging. |
| Retained Python backend | FastAPI health and resume endpoints, PDF/DOCX extraction, Supabase client, uv dependencies and Pytest suite | The current dashboard calls Supabase directly. The retained asymmetric JWT verification path has a documented library incompatibility. |
| Documentation and academic materials | Root README and contributor guidance, architecture/runbook, specification, historical status, final report, slides and synopsis template | The dated milestone snapshot and academic deliverables describe the project at earlier stages. |

## Verification

On 8 December, 22 frontend/importer tests and 16 Python tests passed. The frontend production build succeeded with a bundle-size warning. Lint reported one React effect warning in App.tsx. Importer tests use fixture responses. Backend tests mock Supabase. The repository contains no browser end-to-end suite or checked-in CI workflow.

The last production check in this chat found the catalog migration applied, row-level security enabled and the importer deployed. The hosted JSearch secret was missing and the catalog contained zero jobs and zero internships. This review did not invoke external providers or change production.

[Directory map](../README.md) · [Architecture and operational instructions](architecture.md)
