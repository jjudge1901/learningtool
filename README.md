# learningtool

[![CI](https://github.com/jjudge1901/learningtool/actions/workflows/ci.yml/badge.svg)](https://github.com/jjudge1901/learningtool/actions/workflows/ci.yml)
![Node.js >= 24](https://img.shields.io/badge/node-%3E%3D24.0.0-brightgreen)
![Zero Runtime Dependencies](https://img.shields.io/badge/dependencies-0-blue)
![License: MIT](https://img.shields.io/badge/license-MIT-green)

Adaptive, evidence-grounded learning platform implementing the **v2.3 Adaptive Learning Platform Specification** (`Slice 1A` Seeded Core Engine & 3-Pane Workspace UI, `Slice 1B` Dynamic Goal Interview, Source Acquisition Pipeline, Reader Selection Popovers & Voice Modality Equivalence, `Slice 1C` Live Gemini Structured-Output Provider & Supabase PostgreSQL/`pgvector` Migration Bundle, and `Slice 2A` Arbitrary-Topic Curriculum Synthesis, Streaming Binary PDF Upload, Hybrid Semantic/Lexical Retrieval & Multi-User Isolation).

## Architecture

```mermaid
flowchart LR
    UI["3-Pane SSR Workspace UI\n(src/ui/workspace-renderer.ts)"] --> HTTP["HTTP / App Router Layer\n(src/server/app-server.ts)"]
    HTTP --> Auth["Auth & Multi-User Isolation\n(local_uat | supabase_jwt)"]
    Auth --> WS["WorkspaceService\n(src/server/workspace-service.ts)"]
    WS --> Eng["Domain Engines\nCompetency · SyllabusRouter\nSocraticTutor · GoalOrchestrator\nSourcePipeline"]
    Eng --> LLM["LLMProvider Abstraction\nGemini 2.5 Pro/Flash + Embeddings\nor Deterministic Fallback"]
    Eng --> DB["LearningStore (ACID SAVEPOINTs)\nNode 24 node:sqlite (WAL)\n+ Supabase PostgreSQL/pgvector Export"]
```

---

## Core Capabilities

- **4-Layer Knowledge Model & Competency Engine (`src/engine/competency.ts`, `src/db/schema.sql`)**
  - Strict separation between **Concept Graph** (`Unseen` → `Exposed` → `Fragile` → `Developing` → `Solid` → `Transferable`), **Capability Overlay** (`Not Demonstrated` → `Awareness Only` → `Guided Execution` → `Independent Execution` → `Critique / Debug / Transfer`), **Evidence & Observation Ledger**, and **Learning Engagement State** (pace/absence tracked independently of competency).
  - Enforces **recognition vs. production gating** (MCQ recognition capped at `Awareness Only`), **prerequisite anomaly detection** (`0.18`), **delayed recall downgrades** with preserved evidence history (`B8`), and **blocking capability dependencies** (`S3`).
- **Dynamic Syllabus Router & Cross-Goal Knowledge Reuse (`src/engine/syllabus-router.ts`, `src/engine/goal-orchestrator.ts`)**
  - Recomputes the active syllabus route inside ACID `SAVEPOINT` transactions, inserts **remediation detours** (`0.48`) while preserving return points, triggers **deep-dive drift alerts** (`>= 30%` non-core activity share), supports **§29 route rollback**, and reuses shared Concept Graph states across goals.
- **Anti-Cueing Socratic Tutor & Direct Explanation Escalation (`src/engine/socratic-tutor.ts`)**
  - Enforces two-stage anti-cueing (`Probe 1` → `Bounded Hint` → `Direct Explanation`), diagnoses `"I have no idea"` without dumping solutions (`0.22`), supports **§3.2 Direct Explanation Escalation** (`Explain + Verify`), and normalizes voice transcripts (`§15B`) before rubric evaluation so spoken and typed turns are graded identically.
- **Tiered Source Acquisition Pipeline (`src/engine/source-pipeline.ts`)**
  - Ingests direct uploads with **SHA-256 content deduplication**, chunks Markdown by `#anchor` headings, enforces **Trust Tiers 1–4** (gating Tier 3 community blogs in `pending_learner` until approved while surfacing `§21` conflict notes), scopes retrieval strictly to the active goal's `Source Set`, and rejects non-`http(s)` or `google.com/search` citation URLs.
- **Responsive 3-Pane Workspace UI (`src/ui/workspace-renderer.ts`, `src/server/app-server.ts`)**
  - Left pane: **Goal & Syllabus Route DAG**, dynamic Goal Creation Interview modal (`§33`), cross-goal reuse trigger, and `§29` route snapshot rollback.
  - Center pane: **Source Reader** with Trust Tier badges, `§21` conflict banners, interactive 8-step Pull Request lifecycle diagram (`A14`, logged as `Activity` only), `§25` inline selection popovers, and Direct Source Upload / Tier 3 approval controls.
  - Right pane: **Socratic Tutor & Verification Loop**, voice/text modality selector, `§3.2` Direct Explanation button, and **Evidence & Notes Ledger**.
- **Dual-Mode LLM & Database Adapters (`src/lib/llm/`, `scripts/export_supabase_migration.ts`)**
  - Uses `GeminiLLMProvider` (`gemini-2.5-pro` for strict `responseSchema` binary sub-check rubric evaluation; `gemini-2.5-flash` for Socratic dialogue) when `GEMINI_API_KEY` is configured, and falls back automatically to `DeterministicRubricProvider` for zero-credential local development and deterministic CI testing.
  - Runs locally on Node 24's built-in `node:sqlite` (`data/learningtool.db` or `:memory:`) and exports a production-ready **Supabase PostgreSQL + `pgvector` (`vector(768)` HNSW) + GIN FTS + Auth RLS + stored procedure** migration bundle (`data/supabase_migration_v1.sql`).

---

## Quick Start

### Prerequisites

- **Node.js `>= 24.0.0`** (uses native TypeScript execution and built-in `node:sqlite` with zero external runtime dependencies).

### 1. Run the Automated Test Suite

```bash
npm test
```

Runs all **81 automated tests across 7 suites**:
1. `tests/phase0-regression.test.ts` — All 32 Phase 0 benchmark assertions (`A1–A17`, `B1–B9`, `C1–C6`) and V1 kill-criteria checks.
2. `tests/slice1a2-workspace-ui.test.ts` — 3-Pane Workspace SSR HTML rendering and end-to-end HTTP API synchronization.
3. `tests/slice1b-ingestion-and-voice.test.ts` — Dynamic Goal Creation Interview, SHA-256 source pipeline, Tier 3 approval gating, `§25` reader popovers, and `§15B` voice transcript equivalence.
4. `tests/slice1c-gemini-and-supabase.test.ts` — `GeminiLLMProvider` structured-output schemas, `x-goog-api-key` header transport, offline fallback, persistent SQLite storage, and Supabase SQL export verification.
5. `tests/audit-fixes.test.ts` — 26 regression and security tests verifying `Slice 1` 4-lens audit remediations (`C1–C12`, `P1`, `P4–P6`, `P8`, `S3–S4`, `S9`, `X1–X7`).
6. `tests/slice2a-live-synthesis-and-uat.test.ts` — Arbitrary-topic and source-grounded curriculum synthesis, raw binary `/FlateDecode` PDF streaming upload, Tavily discovery + hybrid retrieval, SQLite `WAL` mode, and `local_uat` / `supabase_jwt` multi-user isolation.
7. `tests/slice2a-audit-fixes.test.ts` — 33 regression and security tests verifying `Slice 2A` 4-lens audit remediations (`C13–C22`, `P9–P15`, `S10–S15`, `X8–X18`).

### 2. Start the Local 3-Pane Workspace Server

```bash
npm start
```

- Starts the standalone HTTP server on `http://127.0.0.1:3000` backed by persistent SQLite storage at `data/learningtool.db` (automatically seeded with the Git/GitHub PR goal `GOAL-GIT-PR-01` on first launch).
- Open `http://127.0.0.1:3000/workspace/GOAL-GIT-PR-01` in your browser.

### 3. Regenerate the Supabase PostgreSQL Migration Bundle

```bash
npm run export:supabase
```

Writes `data/supabase_migration_v1.sql` from `src/db/schema.sql` with `pgvector` (`vector(768)` HNSW), GIN full-text search indexes, Supabase Auth RLS policies, and the `record_turn_and_recompute_route` atomic stored procedure.

---

## Environment Configuration (`.env`)

Create an optional `.env` file in the project root (ignored by `.gitignore`):

```dotenv
# Optional: HTTP port for `npm start` (default: 3000)
PORT=3000

# Optional: SQLite database file path (default: data/learningtool.db; use :memory: for ephemeral runs)
LEARNINGTOOL_DB_PATH=data/learningtool.db

# Optional: Google Gemini API key for live gemini-2.5-pro / gemini-2.5-flash calls.
# When omitted, the server automatically uses DeterministicRubricProvider.
GEMINI_API_KEY=your_api_key_here
```

---

## HTTP API Summary

| Method & Path | Description |
|:---|:---|
| `GET /` | Redirects (`302`) to `/workspace/GOAL-GIT-PR-01` |
| `GET /workspace/:goalId` | Renders the responsive 3-Pane Workspace UI for `:goalId` |
| `GET /api/workspace/state?goalId=:goalId` | Returns the full JSON `WorkspaceViewModel` for `:goalId` (`GET` on mutating actions returns `405`) |
| `POST /api/workspace/start-activity` | Starts or switches the active criterion/activity in the Socratic Tutor pane |
| `POST /api/workspace/submit-turn` | Evaluates a typed or voice learner turn, records observations, and recomputes the syllabus route atomically |
| `POST /api/workspace/add-note` | Persists a learner note or `§25` reader highlight linked to a source chunk and concept |
| `POST /api/workspace/log-diagram` | Logs an interactive lifecycle diagram step inspection as `Activity` (`A14`) |
| `POST /api/workspace/check-drift` | Evaluates deep-dive activity share and surfaces a drift alert when non-core share `>= 30%` |
| `POST /api/workspace/update-pace` | Updates session absence (`daysSinceLastSession`) and pace without altering competency states |
| `POST /api/workspace/create-related-goal` | Creates a related goal (`GOAL-GIT-CONFLICT-02`) reusing prior Concept Graph states |
| `POST /api/workspace/rollback-route` | Restores an earlier syllabus route revision (`§29`) and appends a rollback ledger entry |
| `POST /api/workspace/create-goal` | Provisions a new goal from the `§33` Goal Creation Interview after DAG cycle validation |
| `POST /api/workspace/upload-source` | Ingests a direct Markdown/PDF source upload with SHA-256 deduplication and `#anchor` chunking |
| `POST /api/workspace/discover-sources` | Discovers candidate Tier 1–3 sources for a goal (`pending_learner` for Tier 3 blogs) |
| `POST /api/workspace/review-source` | Approves or rejects a `pending_learner` source and updates the goal's active `Source Set` |

---

## Repository Layout

```text
learningtool/
├── .github/workflows/ci.yml           # Node 24 test suite + Phase 0 validation + Gitleaks scan
├── data/
│   ├── phase0_git_fixtures.json       # 32 Phase 0 benchmark assertions & Tier 1-4 Git stimulus fixtures
│   └── supabase_migration_v1.sql      # Generated PostgreSQL + pgvector + RLS + stored procedure bundle
├── docs/
│   ├── learningtool_spec.md           # Canonical project specification (Slices 1A–2A)
│   ├── learningtool_design_plan.md    # Architecture proposal & Slice 2B plan
│   ├── learningtool_tasks.md          # Living engineering ticket board
│   ├── learningtool_handoff.md        # Continuity state & locked engineering decisions
│   ├── learningtool_phase0-benchmark_review.md
│   ├── learningtool_phase0-stimulus_tests.md
│   └── learningtool_all-audit_review.md
├── scripts/
│   ├── export_supabase_migration.ts   # SQLite-to-Supabase PostgreSQL migration generator
│   └── validate_phase0.py             # Phase 0 fixture integrity validator
├── src/
│   ├── app/                           # Next.js App Router entry points (page.tsx & API route handler)
│   ├── db/                            # Relational schema.sql, nested SAVEPOINT store.ts & Git seed loader
│   ├── engine/                        # CompetencyEngine, SyllabusRouter, SocraticTutorEngine, GoalOrchestrator, SourceAcquisitionPipeline
│   ├── lib/llm/                       # LLMProvider interface, DeterministicRubricProvider & GeminiLLMProvider
│   ├── server/                        # Auth (local_uat / supabase_jwt), WorkspaceService & standalone Node HTTP server
│   └── ui/                            # Daylight/Dark 3-Pane Workspace SSR renderer & escaped client controller
└── tests/                             # 7 automated Node test suites (81 tests)
```

---

## License

Released under the [MIT License](LICENSE).
