# ATS Resume Analyzer — AI-Powered Resume & Job Match Evaluator

A full-stack, modern SaaS web application that parses **PDF** and **DOCX** resumes on the backend, validates readability, and runs **two independent, transparent evaluation engines**:

1. **General ATS Resume Evaluation (100 Points)** — 12 categories (`A–L`) without a job description.
2. **Job-Specific ATS Resume Evaluation (Normalized 0–100)** — 11 categories (`A–K`, exact weights summing to 95 transparently normalized via `Raw ÷ 95 × 100`) comparing the resume against a pasted job description.

The two scores are **always reported separately** and never combined into a single misleading percentage.

---

## Project Structure

```text
Ai_Resume_Analyzer/
├── shared/
│   └── types.ts                         # Shared TS contracts & score bands
├── supabase/
│   └── schema.sql                       # PostgreSQL schema, indexes, RLS & Storage policies
├── server/
│   ├── tsconfig.json
│   └── src/
│       ├── index.ts                     # Express API + SSE analysis stream + upload validation
│       ├── parsers/
│       │   └── resumeParser.ts          # PDF (pdf-parse) & DOCX (mammoth) extraction + readability checks
│       ├── analyzers/
│       │   ├── sectionDetector.ts       # Standard & equivalent heading recognition
│       │   ├── contactAndLinkValidator.ts # Format checks (explicitly separate from live HTTP checks)
│       │   ├── dateValidator.ts         # Format consistency, order, overlaps & non-penalizing gaps
│       │   ├── duplicateDetector.ts     # Repeated sentences, bullets, descriptions & skills
│       │   ├── achievementAnalyzer.ts   # Quantification & action verb analysis
│       │   ├── grammarAnalyzer.ts       # Spelling, capitalization, tense & clichés
│       │   ├── keywordAnalyzer.ts       # Weighted exact, acronym & semantic keyword matching
│       │   └── aiSuggestionEngine.ts    # Server-side Gemini/OpenAI + strict fact-preserving fallback
│       ├── engines/
│       │   ├── generalAtsEngine.ts      # Independent Engine 1 (100 points, Categories A–L)
│       │   └── jobMatchEngine.ts        # Independent Engine 2 (Categories A–K -> 0–100)
│       ├── services/
│       │   └── storageService.ts        # Supabase Admin persistence + Local Preview fallback
│       └── scripts/
│           └── testEngines.ts           # Automated verification script for both engines
├── src/
│   ├── main.tsx
│   ├── App.tsx
│   ├── index.css
│   ├── vite-env.d.ts
│   ├── context/
│   │   ├── ThemeContext.tsx             # Light / dark mode
│   │   └── AuthContext.tsx              # Supabase Auth (+ local preview fallback)
│   ├── lib/
│   │   ├── supabase.ts                  # Browser Supabase client
│   │   ├── api.ts                       # Typed API client & SSE stream reader
│   │   └── pdfReport.ts                 # Multi-page jsPDF detailed report generator
│   ├── components/
│   │   ├── Navbar.tsx
│   │   ├── Footer.tsx
│   │   └── ScoreRing.tsx
│   └── pages/
│       ├── HomePage.tsx
│       ├── AnalyzePage.tsx              # 4-step upload, mode, JD & live SSE screen
│       ├── ResultsPage.tsx              # Interactive dashboard, charts, audits & PDF download
│       ├── DashboardPage.tsx
│       ├── HistoryPage.tsx
│       ├── AuthPage.tsx
│       ├── ProfilePage.tsx
│       ├── AboutPage.tsx
│       └── ContactPage.tsx
├── .env.example
├── package.json
├── tailwind.config.js
└── vite.config.ts
```

---

## Scoring Methodology Note

- **General ATS Engine (100 pts)**: A(15) + B(10) + C(5) + D(5) + E(10) + F(10) + G(5) + H(10) + I(10) + J(5) + K(5) + L(10) = **100**.
- **Job-Specific Engine**: The 11 exact category weights A(5) + B(20) + C(15) + D(5) + E(10) + F(5) + G(10) + H(5) + I(10) + J(5) + K(5) sum to **95**. To present a mathematically accurate 0–100 score, the backend transparently displays both `Raw / 95` and the normalized `0–100` score (`Math.round((raw / 95) * 100)`).
- **Fresher-Friendly**: Freshers and students without full-time work history are not automatically penalized in Section H; academic projects and technical evidence are evaluated instead.
- **Anti-Fabrication**: AI and rule-based suggestions never invent skills, certifications, jobs, dates, or numerical outcomes.
- **Evaluation Bands**: 90–100 Excellent · 80–89 Very Good · 70–79 Good · 60–69 Needs Improvement · Below 60 Requires Significant Improvement *(platform-defined compatibility bands, not official employer ATS cutoffs)*.

---

## Supabase Setup Instructions

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** and run the full contents of [`supabase/schema.sql`](supabase/schema.sql). This creates:
   - Tables: `profiles`, `resumes`, `job_descriptions`, `resume_analyses`, `reports`, `contact_messages`
   - Profile auto-creation trigger on user sign-up
   - Strict Row Level Security (`auth.uid() = user_id`) on every user table
   - Private Storage buckets `resumes` and `reports` with per-user folder RLS policies
3. In **Authentication → Providers**, keep Email enabled (and enable email confirmation if desired).
4. Copy your Project URL, `anon` public key, and `service_role` secret key into `.env` (never expose `service_role` with a `VITE_` prefix!).

---

## Environment Variable Configuration

Copy `.env.example` to `.env`:

```env
# Frontend (safe for browser)
VITE_API_BASE_URL=/api
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key

# Backend ONLY (never expose to frontend)
PORT=4000
CORS_ORIGIN=http://localhost:5173
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
SUPABASE_RESUMES_BUCKET=resumes
SUPABASE_REPORTS_BUCKET=reports

# Optional server-side AI provider (gemini | openai | none)
AI_PROVIDER=none
GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.0-flash
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4o-mini
```

> **Zero-config local testing**: If Supabase and AI keys are not yet filled in, the backend safely runs in **Local Preview Mode** (local file store under `server/data/` and deterministic fact-preserving suggestions) so every workflow works immediately out of the box.

---

## Run Locally

```bash
npm install
npm run test:engines   # Verify both independent scoring engines
npm run dev            # Starts Vite frontend (:5173) + Express API (:4000)
```

Open `http://localhost:5173`.

> **Windows PowerShell tip**: If script execution policy blocks `npm`, use `npm.cmd run dev`.

---

## Production Build & Deployment

```bash
npm run build
npm start
```

- **Frontend (`dist/`)**: Deploy to Vercel, Netlify, or Cloudflare Pages. Configure `VITE_API_BASE_URL` to point to your deployed Express backend URL, plus `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
- **Backend (`server/dist/`)**: Deploy to Render, Railway, Fly.io, or a Node 20+ VPS with `npm run build:api` and `npm start`. Set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `CORS_ORIGIN`, and optional `GEMINI_API_KEY` or `OPENAI_API_KEY` as server environment variables.
