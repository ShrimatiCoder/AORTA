# AORTA System Architecture

Automatic Optimized Resume Tailoring and Addressing (AORTA) is an AI-powered career assistance platform for students and early-career professionals in India.

## 1. High-Level Architecture Overview

AORTA is structured as a decoupled client-server architecture with managed backend services for persistence, authentication, and AI-assisted workflows:

```
┌─────────────────────────────────────────────────────────────┐
│                      Client Layer                           │
│  React 19 + TypeScript + Vite + Tailwind CSS                │
│  (Hosted on Vercel)                                         │
└──────────────────────────────┬──────────────────────────────┘
                               │ HTTPS / JSON REST
                               ▼
┌─────────────────────────────────────────────────────────────┐
│                      Backend API Layer                      │
│  Python 3.14 + FastAPI + Uvicorn                            │
│  (Hosted on Render)                                         │
│  - REST Endpoints (/api/health, /resumes, /profiles, etc.)  │
│  - CORS configured for frontend origins                     │
└──────────────┬──────────────────────────────┬───────────────┘
               │                              │
               ▼                              ▼
┌──────────────────────────────┐ ┌────────────────────────────┐
│      Supabase Platform       │ │       AI & Processing      │
│  - PostgreSQL Database       │ │  - PyMuPDF & python-docx   │
│  - Supabase Auth (JWT/RLS)   │ │  - scikit-learn & TF-IDF   │
│  - Row Level Security (RLS)  │ │  - Semantic Embeddings     │
│  - Storage (Resumes)         │ │  - LLM Provider API        │
└──────────────────────────────┘ └────────────────────────────┘
```

---

## 2. Component Details

### 2.1 Frontend (`frontend/`)
- **Framework & Tooling**: React 19, TypeScript 6, Vite 8 (`@vitejs/plugin-react`).
- **Styling**: Tailwind CSS v4 using `@tailwindcss/vite` plugin and unified design tokens.
- **Responsibilities**:
  - User registration, authentication forms, and profile management.
  - Interactive dashboard for opportunity discovery across India.
  - Resume upload interface (PDF/DOCX) and inline profile editing.
  - Application progress and deadline tracking.
- **Local Dev Server**: Runs on `http://localhost:5173`.

### 2.2 Backend (`backend/`)
- **Framework**: FastAPI with asynchronous handlers and Uvicorn ASGI server.
- **Runtime**: Python 3.14 (managed via virtual environment at `backend/venv` / `backend/.venv`).
- **Entry Points**:
  - `backend/app/main.py`: Core FastAPI application instance with CORS middleware and API routers.
  - `backend/main.py`: Top-level runner exporting `app`.
- **Health Check**: `GET /api/health` returning `{"status": "ok", "service": "aorta-api", "healthy": true}`.
- **CORS Configuration**: Explicitly permits `http://localhost:5173` with credentials and standard HTTP methods.

### 2.3 Database & Authentication (Supabase)
- **Database**: Managed PostgreSQL through Supabase.
  - Core tables for user profiles, education, experiences, skills, projects, and certifications.
  - Tables for scraped/verified opportunities and application tracker records.
- **Authentication**: Supabase Auth handling email/password, session tokens, and JWT verification.
- **Security & Authorization**: Row Level Security (RLS) policies enforcing user data isolation at the database layer.

### 2.4 Planned AI & Document Processing
- **Document Text Extraction**:
  - `PyMuPDF` (`fitz`): High-accuracy extraction from PDF resumes.
  - `python-docx`: Parsing and generation of Word documents.
- **Opportunity Matching & Eligibility**:
  - Hybrid scoring: Rule-based eligibility filters combined with scikit-learn TF-IDF keyword vectorization.
  - Semantic embeddings for qualification and domain alignment.
- **Resume Tailoring**:
  - LLM API integration with strict grounding prompts to prevent hallucinated qualifications or exaggerated claims.
  - Transparent versioning and diff previews before user export.

---

## 3. Prerequisites & Local Development

### Prerequisites
- Node.js >= 20.x and npm >= 10.x
- Python >= 3.12 (Python 3.14 recommended)
- Git

### Backend Setup & Execution
```bash
# Navigate to backend directory
cd backend

# Activate virtual environment
source .venv/bin/activate    # Or: source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Start FastAPI development server
uvicorn main:app --reload --port 8000
```
- Health Check: `curl http://localhost:8000/api/health`

### Frontend Setup & Execution
```bash
# Navigate to frontend directory
cd frontend

# Install dependencies
npm install

# Start Vite development server
npm run dev

# Run production build
npm run build
```
- Frontend local URL: `http://localhost:5173`
