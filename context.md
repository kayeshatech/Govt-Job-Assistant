Analyzed README.md:L1-136
Analyzed FEATURES_CHECKLIST.md:L1-169
Analyzed requirements.txt:L1-18
Analyzed App.tsx:L1-159
Analyzed routes.ts:L1-50
Analyzed base.py:L1-87
Ran list all backend and frontend source files
Analyzed security.py:L1-99
Analyzed deps.py:L1-66
Analyzed worker.py:L1-78
Analyzed orchestrator.py:L1-294
Analyzed rag_engine.py:L1-280
Analyzed eligibility_engine.py:L1-313
Analyzed scraper_service.py:L1-320
Analyzed change_detector.py:L1-187
Analyzed exams.py:L1-227
Analyzed prep.py:L1-273
Analyzed community.py:L1-219
Analyzed admin.py:L1-192
Analyzed sources.py:L1-87
Analyzed agents.py:L1-61
Analyzed auth.py:L1-163
Ran check supabase_rls.sql and docs directory
Analyzed alerts.py:L1-147
Analyzed eligibility.py:L1-68
Analyzed notifications.py:L1-125
Analyzed reminders.py:L1-89
Analyzed saved_exams.py:L1-147
Analyzed performance_engine.py:L1-228
Analyzed productivity_service.py:L1-227
Analyzed supabase_rls.sql:L1-195

Here is a complete breakdown of the **Govexa (`Govt-Job-Assistant`)** application—what is built, how every layer works together, and where each piece lives in the codebase.

---

## 1. High-Level Overview & Tech Stack

**Govexa** is a full-stack Indian Government Examination discovery, statutory eligibility screening, official gazette monitoring, retrieval-augmented study (RAG), and test-preparation platform covering UPSC, SSC, ISRO/PSUs, Banking (IBPS/RBI), Railways (RRB), State PSCs (KPSC KAS), and UGC-NET/KSET.

| Layer | Technologies | Key Files | Hosting |
|---|---|---|---|
| **Frontend SPA** | React 18, TypeScript, Vite 6, Tailwind CSS, React Router v6, Axios, Recharts, Lucide React, React Hook Form + Zod | [package.json](file:///D:/major%20project/Govt-Job-Assistant/frontend/package.json), [App.tsx](file:///D:/major%20project/Govt-Job-Assistant/frontend/src/App.tsx) | **Vercel** ([vercel.json](file:///D:/major%20project/Govt-Job-Assistant/vercel.json), [frontend/vercel.json](file:///D:/major%20project/Govt-Job-Assistant/frontend/vercel.json)) |
| **Backend API** | Python 3.11, FastAPI, Uvicorn, Pydantic v2 / `pydantic-settings`, SQLAlchemy 2.x, Alembic, HTTPX, PyJWT | [requirements.txt](file:///D:/major%20project/Govt-Job-Assistant/backend/requirements.txt), [main.py](file:///D:/major%20project/Govt-Job-Assistant/backend/app/main.py) | **Render Web Service** ([render.yaml](file:///D:/major%20project/Govt-Job-Assistant/render.yaml)) |
| **Watchdog Worker** | Python CLI/Daemon, HTTPX, BeautifulSoup4, PyPDF (`pypdf`), SHA-256 hashing | [worker.py](file:///D:/major%20project/Govt-Job-Assistant/backend/app/worker.py), [scraper_service.py](file:///D:/major%20project/Govt-Job-Assistant/backend/app/services/scraper_service.py) | **Render Worker** (`govexa-watchdog-worker` in [render.yaml](file:///D:/major%20project/Govt-Job-Assistant/render.yaml)) |
| **Database & Auth** | PostgreSQL (Supabase Transaction/Session Pooler) with SQLite local fallback; Row Level Security (RLS); Supabase HS256 JWT Auth | [database.py](file:///D:/major%20project/Govt-Job-Assistant/backend/app/core/database.py), [security.py](file:///D:/major%20project/Govt-Job-Assistant/backend/app/core/security.py), [supabase_rls.sql](file:///D:/major%20project/Govt-Job-Assistant/backend/supabase_rls.sql) | **Supabase** |
| **AI / LLM** | Google Gemini API (`gemini-2.0-flash` / auto-discovered `flash` models) + `DeterministicFallbackProvider` | [llm_provider.py](file:///D:/major%20project/Govt-Job-Assistant/backend/app/services/llm_provider.py), [rag_engine.py](file:///D:/major%20project/Govt-Job-Assistant/backend/app/services/rag_engine.py) | Google Generative Language API |

---

## 2. System Architecture & Request Flow

1. **Client → API Communication:**
   - The React SPA calls the FastAPI backend at `/api/v1/*` via [client.ts](file:///D:/major%20project/Govt-Job-Assistant/frontend/src/api/client.ts).
   - `client.ts` reads `VITE_API_BASE_URL` (or `VITE_API_URL`), normalizes trailing slashes / ensures `/api/v1`, falls back to `https://govt-job-assistant.onrender.com/api/v1` in production (or `http://localhost:8000/api/v1` locally), uses a **45s timeout** for Render Free-tier cold starts, and attaches `Authorization: Bearer <govexa_auth_token>` from `localStorage`.
   - Service modules (such as [examService.ts](file:///D:/major%20project/Govt-Job-Assistant/frontend/src/api/examService.ts), [studentService.ts](file:///D:/major%20project/Govt-Job-Assistant/frontend/src/api/studentService.ts), and [aiService.ts](file:///D:/major%20project/Govt-Job-Assistant/frontend/src/api/aiService.ts)) catch API errors and degrade gracefully to local fixtures (`src/fixtures/`) or deterministic fallbacks when offline.

2. **Backend Startup & Seeding:**
   - In [main.py](file:///D:/major%20project/Govt-Job-Assistant/backend/app/main.py), the FastAPI `lifespan` hook runs `Base.metadata.create_all(bind=engine)` and checks `GovernmentExam.count()`; if empty, it invokes `seed_database(db)` in [seed_data.py](file:///D:/major%20project/Govt-Job-Assistant/backend/app/db/seed_data.py) to populate authorities, categories, exams, stages, syllabi, eligibility rules, pay scales, notifications, official sources, RAG documents, question bank items, mock tests, study groups, and mentor profiles.
   - `CORSMiddleware` allows explicit `CORS_ORIGINS` plus `allow_origin_regex` matching `^https://(govt-job-assistant|govexa)(-[a-zA-Z0-9-]+)*\.vercel\.app$` for production and Vercel preview deployments.

---

## 3. Backend Architecture (`backend/`)

### A. Core Infrastructure
- **[config.py](file:///D:/major%20project/Govt-Job-Assistant/backend/app/core/config.py):** `Settings` via `pydantic-settings` (reads `.env`), normalizing `CORS_ORIGINS`, `ADMIN_EMAILS`, and `DATABASE_URL` (strips quotes, converts `postgres://` to `postgresql://`, defaults to `sqlite:///./govexa.db`). Also configures Gemini model/timeouts, RAG chunking (`400` tokens, `80` overlap), scraper safety limits (`15` MB PDF cap, `2.0s` rate limit, `3` retries), and auto-approve thresholds (`0.92`, `AUTO_APPROVE_HIGH_IMPACT_ALLOWED=False`).
- **[database.py](file:///D:/major%20project/Govt-Job-Assistant/backend/app/core/database.py):** SQLAlchemy `engine`, `SessionLocal`, and `Base`. Uses `check_same_thread=False` for SQLite and `pool_pre_ping=True`, `pool_recycle=1800`, `pool_size=5`, `max_overflow=10` for PostgreSQL.
- **[security.py](file:///D:/major%20project/Govt-Job-Assistant/backend/app/core/security.py) & [deps.py](file:///D:/major%20project/Govt-Job-Assistant/backend/app/api/deps.py):**
  - Verifies Supabase HS256 JWTs (`sub`, `email`, `app_metadata.role`/`roles`, or `ADMIN_EMAILS` whitelist) via `HTTPBearer`.
  - Outside `ENVIRONMENT == "production"`, recognizes demo tokens (`demo_jwt_aspirant_session`, `demo_jwt_admin_session`) for local testing.
  - `get_or_create_student_profile` auto-provisions a `StudentProfile` row on first authenticated request.

### B. Database Models & Migrations (29 Models)
Registered in [base.py](file:///D:/major%20project/Govt-Job-Assistant/backend/app/db/base.py) with 4 Alembic revisions (`0001_initial_schema.py` through `0004_part5_community_and_security.py`):
- **Exams (`models/exam.py`):** `ExamAuthority`, `ExamCategory`, `GovernmentExam`, `ExamStage`, `SyllabusTopic`, `PayScale`
- **Eligibility (`models/eligibility.py`):** `QualificationRule`, `AgeCriteria`, `AgeRelaxationRule`, `CommunityDomicileRule`
- **Notifications (`models/notification.py`):** `RecruitmentNotification`, `RecruitmentPost`, `NotificationVersion`, `NotificationSource`
- **Student & Tracker (`models/student.py`):** `StudentProfile`, `StudentPreference`, `SavedExam`, `StudentReminder`, `StudyPlan`, `DailyStudyTask`
- **Monitoring & Alerts (`models/monitoring.py`, `models/alert.py`, `models/audit.py`):** `OfficialSource`, `ExtractionReviewItem`, `StudentAlert`, `AuditLog`
- **RAG & Preparation (`models/rag.py`, `models/preparation.py`):** `DocumentKnowledgeBase`, `DocumentChunk`, `QuestionBank`, `MockTest`, `MockTestAttempt`, `StudentMistake`, `StudentStudyGoal`, `PomodoroSession`, `StudyStreak`
- **Orchestration & Community (`models/orchestration.py`, `models/community.py`):** `AgentExecutionAudit`, `StudyGroup`, `GroupDiscussionMessage`, `MentorProfile`

### C. REST API Endpoints (`/api/v1`)
Mounted in [router.py](file:///D:/major%20project/Govt-Job-Assistant/backend/app/api/v1/router.py):
- **System Health:**
  - `GET /health`: Pings DB (`SELECT 1`), reports `status` (`online`/`degraded`), DB latency & active provider (`Supabase PostgreSQL` vs `SQLite (Local Fallback)`), auth/LLM/RAG/agent status.
  - `GET /metrics`: Live table counts across exams, notifications, sources, RAG docs, questions, and mock tests.
- **Auth & Profile (`/auth`, [auth.py](file:///D:/major%20project/Govt-Job-Assistant/backend/app/api/v1/endpoints/auth.py)):**
  - `GET /me`, `PUT /profile`, `GET /session`, `DELETE /account` (DPDP Act 2023 / GDPR cascade purge across 11 student-owned tables).
- **Exams (`/exams`, [exams.py](file:///D:/major%20project/Govt-Job-Assistant/backend/app/api/v1/endpoints/exams.py)):**
  - `GET ""` (search, category/level/authority filters, sorting, pagination), `GET /{id_or_slug}`, `GET /{exam_code_1}/overlap/{exam_code_2}` (syllabus Jaccard similarity & shared topics).
- **Eligibility (`/eligibility`, [eligibility.py](file:///D:/major%20project/Govt-Job-Assistant/backend/app/api/v1/endpoints/eligibility.py)):**
  - `POST /check` (batch screens all exams), `POST /check/{id_or_slug}`.
- **Notifications (`/notifications`, [notifications.py](file:///D:/major%20project/Govt-Job-Assistant/backend/app/api/v1/endpoints/notifications.py)):**
  - `GET ""` (filter by status/agency, paginated), `GET /{id_or_advt}` (includes posts & `NotificationVersion` corrigendum history).
- **Saved Exams & Reminders (`/saved-exams`, `/reminders`, [saved_exams.py](file:///D:/major%20project/Govt-Job-Assistant/backend/app/api/v1/endpoints/saved_exams.py), [reminders.py](file:///D:/major%20project/Govt-Job-Assistant/backend/app/api/v1/endpoints/reminders.py)):**
  - `GET/POST /saved-exams`, `PUT/DELETE /saved-exams/{id_or_exam_id}` (enforces row ownership).
  - `GET /reminders/calendar` (chronological deadlines & exam days), `GET/POST /reminders`.
- **Monitoring & Admin (`/sources`, `/admin`, `/alerts`, [sources.py](file:///D:/major%20project/Govt-Job-Assistant/backend/app/api/v1/endpoints/sources.py), [admin.py](file:///D:/major%20project/Govt-Job-Assistant/backend/app/api/v1/endpoints/admin.py), [alerts.py](file:///D:/major%20project/Govt-Job-Assistant/backend/app/api/v1/endpoints/alerts.py)):**
  - `GET/POST /sources`, `PUT /sources/{source_id}`, `POST /sources/{source_id}/crawl` (admin-triggered crawl).
  - `PUT /admin/notifications/{id}/review`, `GET /admin/candidates`, `POST /admin/candidates/{candidate_id}/approve`, `POST /admin/candidates/{candidate_id}/reject`, `GET /admin/audit-logs`.
  - `GET /alerts`, `PUT /alerts/read`, `DELETE /alerts/{alert_id}`, `GET/PUT /alerts/preferences`.
- **AI & RAG (`/ai`, [ai.py](file:///D:/major%20project/Govt-Job-Assistant/backend/app/api/v1/endpoints/ai.py)):**
  - `POST /ai/chat`, `POST /ai/rag/query`, `POST /ai/tools/quiz-generate`, `POST /ai/tools/flashcards`, `POST /ai/tools/mindmap`, `GET /ai/benchmark`, `GET /ai/status` (lists key models filtering out non-text models like `tts`/`image`/`embedding` and live-pings Gemini).
- **Preparation, KSET/UGC-NET & Productivity (`/prep`, [prep.py](file:///D:/major%20project/Govt-Job-Assistant/backend/app/api/v1/endpoints/prep.py)):**
  - `GET /prep/questions`, `GET /prep/tests`, `GET /prep/tests/{test_id}`, `POST /prep/tests/{test_id}/submit`
  - `GET /prep/performance`, `GET /prep/mistakes`, `POST /prep/mistakes/test`
  - `GET /prep/kset-ugc/curriculum`, `GET /prep/kset-ugc/pyqs`
  - `GET /prep/productivity`, `POST /prep/productivity/pomodoro`, `GET /prep/productivity/plans` (`last_30_days`, `last_7_days`, `emergency_crash`).
- **Agents (`/agents`, [agents.py](file:///D:/major%20project/Govt-Job-Assistant/backend/app/api/v1/endpoints/agents.py)):**
  - `POST /agents/run`, `GET /agents/audit`.
- **Community & Mentors (`/community`, [community.py](file:///D:/major%20project/Govt-Job-Assistant/backend/app/api/v1/endpoints/community.py)):**
  - `GET/POST /community/groups`, `GET/POST /community/groups/{group_id}/messages` (HTML-escaped against XSS), `GET /community/mentors`, `POST /community/mentors/verify`, `GET /community/mentor-dashboard`.

### D. Core Services & Watchdog Worker
- **`DeterministicEligibilityEngine`** ([eligibility_engine.py](file:///D:/major%20project/Govt-Job-Assistant/backend/app/services/eligibility_engine.py)): Pure Python statutory rule evaluator—computes exact age on the official `cutoff_reference_date`, applies category relaxations (OBC-NCL +3, SC/ST +5, PwD +10), degree hierarchy (`10+2` → `Ph.D`), allowed streams, aggregate percentage cut-offs, and state domicile rules, returning `MEETS_CRITERIA`, `DOES_NOT_MEET`, or `INSUFFICIENT_DATA`.
- **`ScraperService` + `ChangeDetector` + `worker.py`:** Crawls active `OfficialSource` URLs (SSRF-protected, rate-limited, SHA-256 deduplicated), saves raw PDFs (`storage_adapter`), extracts text (`pdf_extractor`), parses structured recruitment fields (`llm_adapter`), detects `NEW_NOTICE`, `CORRIGENDUM`, `DEADLINE_EXTENSION`, or `VACANCY_REVISION`, stages high-impact updates for admin review, auto-approves qualifying low-risk items, appends `NotificationVersion` diffs, and triggers `alert_service`.
- **`RAGEngine` & `GeminiLLMProvider`:** Chunks documents with page/section tracking, retrieves ranked chunks, wraps untrusted text in `<untrusted_document_context>` with anti-prompt-injection instructions, enforces a "State of Ignorance" response when unsupported, and falls back seamlessly to `DeterministicFallbackProvider` if Gemini is unconfigured or unavailable.
- **`AgentOrchestrator`** ([orchestrator.py](file:///D:/major%20project/Govt-Job-Assistant/backend/app/services/orchestrator.py)): Coordinates 6 specialized agents (`CandidateProfileAgent`, `GovernmentJobEligibilityAgent`, `GovernmentExamRecommendationAgent`, `ExamPreparationAgent`, `NotificationAndApplicationAgent`, `GovernmentCareerPlanningAgent`) with token budgets and database `AgentExecutionAudit` logging.
- **`PerformanceEngine` & `ProductivityService`:** Deterministic test scoring (never delegated to an LLM), auto-populates `StudentMistake`, identifies weak (`<50%`) and strong (`>=80%`) topics, builds mistake-recovery tests, logs Pomodoro sessions, updates `StudyStreak`, and generates adaptive 30-day, 7-day, and 60%-Rule emergency crash plans.

---

## 4. Frontend Architecture (`frontend/`)

### A. Design System & Theme
- **Shades-of-Green & Colorful Palette** configured in [tailwind.config.js](file:///D:/major%20project/Govt-Job-Assistant/frontend/tailwind.config.js), [index.css](file:///D:/major%20project/Govt-Job-Assistant/frontend/src/index.css), [brand.ts](file:///D:/major%20project/Govt-Job-Assistant/frontend/src/config/brand.ts), and [index.html](file:///D:/major%20project/Govt-Job-Assistant/frontend/index.html):
  - `starlight`: `#F1FAF4` (Mint Ivory canvas)
  - `opaline`: `#C6EBDD` (Sage Mint borders/surfaces)
  - `aurora`: `#2DD4BF` (Teal-Mint highlight)
  - `wisteria`: `#059669` (Emerald accent)
  - `nocturne`: `#065F46` (Deep Forest primary)
  - `eclipse`: `#052E16` (Pine Ink text & footer)
  - Extended Tailwind color palette (`emerald`, `teal`, `lime`, `cyan`, `amber`, `sky`, `rose`, `white`) enabled for buttons, badges, stat cards, and category tiles.
  - *(Note: [README.md](file:///D:/major%20project/Govt-Job-Assistant/README.md) still documents the older six-color purple palette and marks Features 88–89 as pending in [FEATURES_CHECKLIST.md](file:///D:/major%20project/Govt-Job-Assistant/FEATURES_CHECKLIST.md), even though the green theme and Part 5 community/mentor features are now implemented in code.)*

### B. State, Layout & Shared Components
- **Contexts:** [AuthContext.tsx](file:///D:/major%20project/Govt-Job-Assistant/frontend/src/context/AuthContext.tsx) (session/profile management with demo session support), [SavedExamsContext.tsx](file:///D:/major%20project/Govt-Job-Assistant/frontend/src/context/SavedExamsContext.tsx), [ToastContext.tsx](file:///D:/major%20project/Govt-Job-Assistant/frontend/src/context/ToastContext.tsx).
- **Layout:** [AppLayout.tsx](file:///D:/major%20project/Govt-Job-Assistant/frontend/src/components/layout/AppLayout.tsx), [Navbar.tsx](file:///D:/major%20project/Govt-Job-Assistant/frontend/src/components/layout/Navbar.tsx) (search bar, alerts popover, profile menu, mobile drawer), [Sidebar.tsx](file:///D:/major%20project/Govt-Job-Assistant/frontend/src/components/layout/Sidebar.tsx), and [Footer.tsx](file:///D:/major%20project/Govt-Job-Assistant/frontend/src/components/layout/Footer.tsx) (live system health pill with cold-start retries, `"Waking API..."` indicator, and click-to-recheck).
- **Direct Apply Integration:** [examApply.ts](file:///D:/major%20project/Govt-Job-Assistant/frontend/src/utils/examApply.ts) (`getDirectApplyUrl`) resolves direct official application portals across [ExamDetailPage.tsx](file:///D:/major%20project/Govt-Job-Assistant/frontend/src/pages/ExamDetailPage.tsx), [ExamCard.tsx](file:///D:/major%20project/Govt-Job-Assistant/frontend/src/components/exam/ExamCard.tsx), [EligibilityCheckerPage.tsx](file:///D:/major%20project/Govt-Job-Assistant/frontend/src/pages/EligibilityCheckerPage.tsx), [SavedExamsPage.tsx](file:///D:/major%20project/Govt-Job-Assistant/frontend/src/pages/SavedExamsPage.tsx), and [NotificationCard.tsx](file:///D:/major%20project/Govt-Job-Assistant/frontend/src/components/notification/NotificationCard.tsx).

### C. All 21 Frontend Routes ([App.tsx](file:///D:/major%20project/Govt-Job-Assistant/frontend/src/App.tsx) & [routes.ts](file:///D:/major%20project/Govt-Job-Assistant/frontend/src/config/routes.ts))
- **Public:** `/` (`LandingPage`), `/login` (`LoginPage`), `/register` (`RegisterPage`), `/forgot-password` (`ForgotPasswordPage`), `/exams` (`ExamDiscoveryPage`), `/exams/:id` (`ExamDetailPage`), `/eligibility` (`EligibilityCheckerPage`), `/notifications` (`RecruitmentNotificationsPage`), `/notifications/:id` (`NotificationDetailPage`), `/calendar` (`ExamCalendarPage`), `/materials` (`StudyMaterialLibraryPage`), `/kset-ugc-net` (`KsetUgcNetLandingPage`), `/404` (`NotFoundPage`).
- **Protected (`ProtectedRoute`):** `/onboarding` (`OnboardingPage`), `/dashboard` (`DashboardPage`), `/saved-exams` (`SavedExamsPage`), `/roadmap` (`PreparationRoadmapPage`), `/profile` (`StudentProfilePage`), `/ai-assistant` (`AIAssistantPage`), `/community` (`CommunityHubPage`), `/admin/review-queue` (`AdminReviewPage`).

---

## 5. Security, Privacy & Tests

- **Database Row Level Security:** [supabase_rls.sql](file:///D:/major%20project/Govt-Job-Assistant/backend/supabase_rls.sql) enforces `auth.uid()::text = student_id` on student-owned tables (`student_profiles`, `saved_exams`, `student_alerts`, `mock_test_attempts`, `student_mistakes`, `pomodoro_sessions`, etc.), public read on reference/exam/RAG tables, and admin/service-role-only writes on sources, review items, and audit logs.
- **SSRF & Content Defenses:** `ScraperService.is_permitted_url` blocks `file://`/`ftp://`/`gopher://`, loopback (`localhost`, `127.0.0.1`, `::1`), RFC-1918 private IPs, and cloud metadata endpoints (`169.254.169.254`, `metadata.google.internal`); `community.py` uses `html.escape()` against XSS; `RAGEngine` isolates untrusted text from system directives.
- **Automated Tests (`backend/tests/`):** 8 test files covering auth, eligibility rules, exams/overlap, saved exams ownership, alerts, monitoring/SSRF, Part 4 AI/RAG/prep scoring, and Part 5 integration/DPDP cascade erasure ([test_part5_integration.py](file:///D:/major%20project/Govt-Job-Assistant/backend/tests/test_part5_integration.py)). *(Not executed in this session since Python is not installed in this local Windows environment; frontend `tsc && vite build` passed in `18.30s`.)*

---

## 6. Deployment & Documentation

- **Vercel:** Configured via root [vercel.json](file:///D:/major%20project/Govt-Job-Assistant/vercel.json) (`cd frontend && npm install && npm run build`, output `frontend/dist`, SPA fallback rewrite to `/index.html`, security headers) and [frontend/vercel.json](file:///D:/major%20project/Govt-Job-Assistant/frontend/vercel.json).
- **Render:** Configured via [render.yaml](file:///D:/major%20project/Govt-Job-Assistant/render.yaml) for both the FastAPI web service (`uvicorn app.main:app --host 0.0.0.0 --port $PORT`, health check `/api/v1/health`) and the daemon worker (`python -m app.worker --daemon --interval 3600`).
- **Additional Architecture Docs:** Deep-dive docs are in [docs/architecture.md](file:///D:/major%20project/Govt-Job-Assistant/docs/architecture.md), [docs/database_schema.md](file:///D:/major%20project/Govt-Job-Assistant/docs/database_schema.md), [docs/deployment_guide.md](file:///D:/major%20project/Govt-Job-Assistant/docs/deployment_guide.md), [docs/security_and_privacy.md](file:///D:/major%20project/Govt-Job-Assistant/docs/security_and_privacy.md), and [docs/traceability_matrix.md](file:///D:/major%20project/Govt-Job-Assistant/docs/traceability_matrix.md).
