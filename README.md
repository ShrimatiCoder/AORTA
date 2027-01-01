# AORTA

AORTA helps students and early-career professionals in India find jobs and internships, manage resumes, and track saved opportunities. The Astro frontend reuses the React dashboard and uses Supabase for authentication, profiles, bookmarks, and private resume files.

## Run the dashboard

Use Node.js 24 and npm. From the repository root:

```sh
cd frontend
npm ci
npm run dev
```

Open the address Astro prints. Visit `/opportunities/` for the jobs and internships catalog. Without Supabase configuration, choose demo mode to explore sample listings. For authenticated use, copy `frontend/.env.example` to `frontend/.env.local` if you need a new configuration, then set the Supabase URL and publishable key. Run `npm test` and `npm run build` from `frontend/` to check changes.

## Repository map

| Location | Contents |
| --- | --- |
| [frontend/](frontend/) | Dashboard, user-facing services, and frontend tests |
| [supabase/](supabase/) | Database migrations, access policies, resume extraction, and JSearch importer |
| [backend/](backend/) | Earlier FastAPI resume API and its tests, retained for maintenance |
| [Repository inventory](docs/repository-inventory.md) | Implemented features, previews, missing features, and the role of RapidAPI |
| [Architecture and operations](docs/architecture.md) | Current data flow, local setup, and import instructions |
| [Product specification](docs/PROJECT_SPECIFICATION.md) | Original product scope, constraints, and roadmap |
| [Academic materials](docs/academic/) | Final report in Word and PDF, Keynote presentation, and synopsis template |
| [History](docs/history/) | Dated milestone records |

## Deployment status

On 7 December 2026, AORTA production was restored. The opportunities migration was applied and the `import-jsearch` Edge Function was deployed. Row Level Security is enabled on the shared catalog. The first invocation authenticated and returned HTTP 503 because the JSearch subscription key was missing. The catalog had zero rows at verification. See the [import instructions](docs/architecture.md#india-opportunities-import).
