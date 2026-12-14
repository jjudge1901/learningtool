---
project: learningtool
type:    spec
status:  active
version: "02"
created: 2026-12-07
updated: 2026-12-07
tool:    antigravity
r_id:    R51
---

# learningtool — Project Specification

## 1. Purpose & Users
- **Problem:** Reference AI study notebooks and flashcard tools conflate reading exposure or 80% multiple-choice recognition with real competency (`0.18–0.19`, `0.32`), dump full answers when learners struggle (`0.48`), lose state between chat and syllabus (`0.21–0.23`), isolate demonstrated knowledge inside single-notebook silos (`0.46`), and confabulate completed exercises from raw chat transcripts on session resume (`0.44`).
- **Solution:** `learningtool` is an adaptive, source-grounded learning platform implementing the `v2.3` Adaptive Learning Platform Specification (`Goal -> Capability -> Concept + Dependencies -> Demonstration Criteria -> Activity -> Evidence -> Competency State -> Recalculated Living Syllabus Route`). It enforces strict epistemic separation across `Activity History`, `Evidence History`, `Current Learner State`, and `Learning Engagement State`.
- **Target Users & Scale:** Technical professionals (`1` primary owner + `5–20` UAT testers; `<100` Year-1 users, `<=15` concurrent study sessions) studying practical engineering workflows (`Git/GitHub`, `Python`, `PowerShell`, `Crestron SIMPL/SIMPL+`, `Q-SYS`) and certifications (`PMI PMP`, `AVIXA CTS/CTS-D`) across desktop, tablet, and mobile browsers.

## 2. Components & Data Flow
- **Entry Points & HTTP Layer (`src/server/app-server.ts`, `src/app/workspace/[goalId]/page.tsx`, `src/app/workspace/[goalId]/page-controller.ts`, `src/app/api/workspace/[action]/route.ts`):**
  - Shared Web-Standard `Request -> Response` handler (`handleWorkspaceHttpRequest`) and standalone zero-dependency Node 24 HTTP server (`createWorkspaceHttpServer`) plus Next.js App Router dynamic page and API routes.
  - Enforces security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`), path-redacted HTTP `500` responses, `POST`-only state mutations (`GET` allowed only on `state`), `1 MB` JSON payload caps, and `100 MB` streaming binary `application/pdf` uploads on `POST /api/workspace/upload-source`.
- **Authentication & Multi-User Session Isolation (`src/server/auth.ts`, `src/server/workspace-service.ts`):**
  - `resolveRequestUser` supports `AUTH_MODE=local_uat` (`x-learningtool-user` header, `?user=` query param, or `HttpOnly` `lt_user` cookie matching `/^[A-Za-z0-9_-]{3,64}$/`, capped at `<=100` auto-provisioned UAT users) and `AUTH_MODE=supabase_jwt` (`Authorization: Bearer <jwt>` verified via timing-safe `HS256` signature, numeric `exp`, and `sub` claim while ignoring UAT switchers).
  - `WorkspaceService` scopes goals, sources, source sets, activities, evidence observations, highlights/notes, competency states, and snapshots strictly by `userId`.
- **Relational Store & DAG Cycle Guard (`src/db/schema.sql`, `src/db/store.ts`, `src/db/seed-git-goal.ts`, `scripts/export_supabase_migration.ts`):**
  - `LearningStore` wraps Node 24 built-in `node:sqlite` (`DatabaseSync`) with `PRAGMA foreign_keys = ON`, `PRAGMA busy_timeout = 5000`, file-backed `PRAGMA journal_mode = WAL` + `PRAGMA synchronous = NORMAL`, nested `SAVEPOINT` ACID transactions, deterministic `sanitizeDependencyEdges`, and `detectCycles`.
  - `seedGitLearningEnvironment` loads the deterministic `GOAL-GIT-PR-01` DAG and Tier 1–4 corpus from `data/phase0_git_fixtures.json`; `scripts/export_supabase_migration.ts` compiles `src/db/schema.sql` into `data/supabase_migration_v1.sql` (`pgvector` `vector(768)` HNSW, GIN FTS, tenant RLS across all user/goal tables, and caller-checked `record_turn_and_recompute_route` stored procedure).
- **Domain Engines (`src/engine/`):**
  - `CompetencyEngine` (`src/engine/competency.ts`): Evaluates binary sub-assertions (`binary_subchecks_json`), caps `cued_recognition` / multiple-choice observations at `awareness`, discounts assisted attempts (`heavy_hint`, `post_explanation_scaffolded`, `solution_revealed`), detects prerequisite anomalies (`0.18`), schedules fixed per-level retention intervals (`working_knowledge` -> `3d`, `proficiency` -> `7d`, `mastery` -> `21d`; `null` otherwise, `src/engine/competency.ts:239-246`), and manages `learner_state_snapshots` rollback (`§29`).
  - `SyllabusRouter` (`src/engine/syllabus-router.ts`): Atomically recomputes `living_syllabus_routes` and `route_revisions`, enforces blocking `capability_concepts` and `capability_dependencies`, manages the `active_remediation_detour_json` stack (`0.48`), tracks deep-dive drift (`>=30%` non-core share, `§17`), and isolates `learning_engagement_state` (`§16.1`) from competency.
  - `SocraticTutorEngine` (`src/engine/socratic-tutor.ts`): Runs two-stage anti-cueing (`diagnose_error -> guiding_question -> progressive_hint -> prerequisite_decomposition`), handles `"i have no idea"` without full-solution dumps (`0.48`), provides the deterministic `Switch to Direct Explanation (Marks Attempt Assisted)` escalation (`§3.2`), normalizes spoken transcripts (`§15B`), and commits turn evaluations + route updates in one transaction after LLM completion.
  - `GoalOrchestrator` (`src/engine/goal-orchestrator.ts`): Executes the `§4.1` / `§33` Goal Creation Interview, arbitrary-topic and source-grounded curriculum synthesis (`gemini-2.5-pro` structured schema + `sanitizeDependencyEdges` + deterministic fallback), and cross-goal `Concept Graph` reuse (`0.46`).
  - `SourceAcquisitionPipeline` (`src/engine/source-pipeline.ts`): Ingests Markdown/text and bounded async `/FlateDecode` binary PDFs (`<=8 MB` per stream / `<=32 MB` total extracted text) with `SHA-256` per-user deduplication, `#anchor` heading chunking, Tavily primary-source discovery, Trust Tier `1–4` classification (`pending_learner` approval gate + `§21` conflict notes on Tier 3), `google.com/search` and non-`http(s)` URL rejection (`0.37–0.38`), and hybrid cosine (`text-embedding-004`) + lexical chunk ranking.
- **LLM Abstraction & 3-Pane UI (`src/lib/llm/provider.ts`, `src/lib/llm/gemini-provider.ts`, `src/ui/workspace-renderer.ts`):**
  - `GeminiLLMProvider` calls `gemini-2.5-flash` (Socratic dialogue), `gemini-2.5-pro` (rubric evaluation and curriculum synthesis), and `text-embedding-004` (batched chunk embeddings) over `x-goog-api-key` headers with bounded timeouts and automatic fallback to `DeterministicRubricProvider` when `GEMINI_API_KEY` is unset.
  - `renderWorkspaceHtml` renders the Daylight/Dark 3-Pane SSR Workspace (Left: Living Syllabus & Goal tools; Center: Scoped Source Reader, interactive 8-step PR diagram logged as `Activity` only, and `§25` selection popovers; Right: Docked Socratic Tutor, Evidence & Notes Ledger, UAT Learner Switcher under `local_uat`, and pre-filled `§34` external issue link) with client-side HTML escaping (`esc()`).
- **End-to-End Data Flow:**
  1. Incoming HTTP request -> `resolveRequestUser` -> `ensureUserWorkspace` -> loads persisted SQLite state (never LLM chat recollection).
  2. Goal intake or source upload -> `GoalOrchestrator` / `SourceAcquisitionPipeline` -> validates acyclic DAG and active `Source Set` (`auto_accepted` / `approved` sources only).
  3. Learner submits typed or voice turn -> `SocraticTutorEngine` normalizes input, runs rubric evaluation + hybrid chunk retrieval + Socratic response generation, then atomically writes `activity_events`, `evidence_observations`, `learner_competency_state`, and `living_syllabus_routes` inside a `LearningStore` transaction.

## 3. Interfaces & Hard Constraints
- **Runtime & Zero-Dependency Baseline:** Requires `Node.js >= 24.0.0` (native TypeScript execution + built-in `node:sqlite`); `package.json` carries zero external runtime or dev npm dependencies. Python `3.8+` runs read-only repo validators (`scripts/validate_phase0.py`).
- **HTTP Endpoints:**
  - `GET /` and `GET /workspace` -> `302` redirect to `/workspace/GOAL-GIT-PR-01`.
  - `GET /workspace/:goalId` -> SSR 3-Pane Workspace HTML.
  - `GET /api/workspace/state?goalId=:goalId` -> JSON `WorkspaceViewModel` (`405` on any other `GET` action).
  - `POST /api/workspace/:action` -> `start-activity`, `turn`, `note`, `deep-dive`, `pace`, `related-goal`, `snapshot`, `rollback`, `create-goal`, `upload-source` (JSON `<=1 MB` or binary `application/pdf` `<=100 MB`), `discover-sources`, and `review-source`.
- **Hard Epistemic & Security Invariants:**
  - `Activity History` (`activity_events`) != `Evidence History` (`evidence_observations`) != `Current Learner State` (`learner_competency_state`) != `Learning Engagement State` (`learning_engagement_state`).
  - Multiple-choice / `cued_recognition` evidence never promotes competency above `awareness`; assisted or `solution_revealed` turns never satisfy unaided criteria.
  - Direct source-chunk citations only (`http:`/`https:`); `google.com/search` redirect URLs and `javascript:`/`data:` schemes are rejected.
  - Unrecognized `AUTH_MODE` values fail closed (`HTTP 500`); `AUTH_MODE=supabase_jwt` requires signed `HS256` Bearer tokens with numeric `exp` and disables UAT learner switching.

## 4. Non-Goals (Out of Scope)
- **No Gemini Notebook Production Dependency (`§45A`):** Google Gemini Study Notebook was evaluated strictly as a Phase 0 behavioral benchmark reference.
- **No Productivity or Gamification Subsystems (`§41`, `§41.1`, `§42`, `§45A.1`):** Excludes Pomodoro timers, Obsidian integration, task/calendar/streak trackers, arbitrary points/badges, and user-facing LLM model selectors (`0.22`).
- **No In-App Bug Tracker (`§34`), Stateless Serverless SQLite (`vercel.json`), or Untrusted Code Sandboxes (`§40.2`):** UAT bug reports route via external `MS_FORM_BUG_URL`; SQLite `WAL` runs on persistent storage rather than ephemeral serverless `/tmp`; V1 evaluates commands, diffs, and reasoning without per-user code execution containers.

## Sources
- **Core Server, Auth & App Router Entry Points:** [app-server.ts](../src/server/app-server.ts) (`src/server/app-server.ts`), [workspace-service.ts](../src/server/workspace-service.ts) (`src/server/workspace-service.ts`), [auth.ts](../src/server/auth.ts) (`src/server/auth.ts`), [page.tsx](../src/app/workspace/[goalId]/page.tsx) (`src/app/workspace/[goalId]/page.tsx`), [page-controller.ts](../src/app/workspace/[goalId]/page-controller.ts) (`src/app/workspace/[goalId]/page-controller.ts`), [route.ts](../src/app/api/workspace/[action]/route.ts) (`src/app/api/workspace/[action]/route.ts`).
- **Database, Seed & Domain Engines:** [schema.sql](../src/db/schema.sql) (`src/db/schema.sql`), [store.ts](../src/db/store.ts) (`src/db/store.ts`), [seed-git-goal.ts](../src/db/seed-git-goal.ts) (`src/db/seed-git-goal.ts`), [competency.ts](../src/engine/competency.ts) (`src/engine/competency.ts`), [syllabus-router.ts](../src/engine/syllabus-router.ts) (`src/engine/syllabus-router.ts`), [socratic-tutor.ts](../src/engine/socratic-tutor.ts) (`src/engine/socratic-tutor.ts`), [goal-orchestrator.ts](../src/engine/goal-orchestrator.ts) (`src/engine/goal-orchestrator.ts`), [source-pipeline.ts](../src/engine/source-pipeline.ts) (`src/engine/source-pipeline.ts`).
- **LLM Providers, UI Renderer, Scripts, Data & Automated Tests:** [provider.ts](../src/lib/llm/provider.ts) (`src/lib/llm/provider.ts`), [gemini-provider.ts](../src/lib/llm/gemini-provider.ts) (`src/lib/llm/gemini-provider.ts`), [workspace-renderer.ts](../src/ui/workspace-renderer.ts) (`src/ui/workspace-renderer.ts`), [export_supabase_migration.ts](../scripts/export_supabase_migration.ts) (`scripts/export_supabase_migration.ts`), [validate_phase0.py](../scripts/validate_phase0.py) (`scripts/validate_phase0.py`), [phase0_git_fixtures.json](../data/phase0_git_fixtures.json) (`data/phase0_git_fixtures.json`), [supabase_migration_v1.sql](../data/supabase_migration_v1.sql) (`data/supabase_migration_v1.sql`), [README.md](../README.md) (`README.md`), and the 7 automated test suites under `tests/` (`81/81` passing via `npm test`).
- **Active Project Artifacts (`docs/`):** [learningtool_design_plan.md](learningtool_design_plan.md) (`docs/learningtool_design_plan.md` — shipped `Slice 1` & `Slice 2A` design + active `Slice 2B` plan), [learningtool_phase0-benchmark_review.md](learningtool_phase0-benchmark_review.md) (`docs/learningtool_phase0-benchmark_review.md` — 32-item Phase 0 benchmark & `docs/assets/phase0-evidence/*`), [learningtool_phase0-stimulus_tests.md](learningtool_phase0-stimulus_tests.md) (`docs/learningtool_phase0-stimulus_tests.md`), [learningtool_all-audit_review.md](learningtool_all-audit_review.md) (`docs/learningtool_all-audit_review.md` — `R17`/`R22` & `R44`/`R45` 4-lens audits), [learningtool_handoff.md](learningtool_handoff.md) (`docs/learningtool_handoff.md`), [learningtool_tasks.md](learningtool_tasks.md) (`docs/learningtool_tasks.md`).
- **Consolidated & Archived Artifacts (`docs/archive/`):** [backlog.md](archive/backlog.md) (`docs/archive/backlog.md`), [learningtool_artifacts_index.md](archive/learningtool_artifacts_index.md) (`docs/archive/learningtool_artifacts_index.md`), [learningtool_scripts_index.md](archive/learningtool_scripts_index.md) (`docs/archive/learningtool_scripts_index.md`), plus upstream external specification `adaptive_learning_platform_handoff_spec_v2.3.md` (`§1–46.1`; external author reference outside repo).

## Changelog
- **2026-12-07 (`v01`, `antigravity`, `R50`):** Synthesized master Project Specification from `Slices 1A–1C` and hardened `Slice 2A` codebase (`src/`, `scripts/`, `data/`, `tests/`) and project artifacts during `/upgrade_project` to Contract v8.4.3 parity.
- **2026-12-07 (`v02`, `antigravity`, `R51`):** Corrected `CompetencyEngine` retention interval specification (`M1`) to match `src/engine/competency.ts:239-246` (`3d` / `7d` / `21d` by level) and recorded the external `~/Documents/Codex/...` path for `adaptive_learning_platform_handoff_spec_v2.3.md` (`L5`).
