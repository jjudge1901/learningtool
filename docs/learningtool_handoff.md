---
project: learningtool
type:    handoff
status:  active
version: "05"
created: 2026-11-01
updated: 2026-11-01
tool:    antigravity
r_id:    R8
---

# learningtool — Handoff

## Current State — R8 · 2026-11-01 22:12 · antigravity
Goal:       Implement `Slice 1C` (`src/lib/llm/gemini-provider.ts` production `gemini-2.5-flash` / `gemini-2.5-pro` structured-output adapter with `DeterministicRubricProvider` fallback and `scripts/export_supabase_migration.ts` generating `data/supabase_migration_v1.sql`) and verify with `tests/slice1c-gemini-and-supabase.test.ts`.
State:      Complete V1 + Production Adapter Layer (`Slice 1A.1` + `Slice 1A.2` + `Slice 1B` + `Slice 1C`) implemented and verified across all 4 test suites (`15/15` tests passing, `0` failures).
Files:      `src/lib/llm/gemini-provider.ts`, `scripts/export_supabase_migration.ts`, `data/supabase_migration_v1.sql`, `tests/slice1c-gemini-and-supabase.test.ts`, `src/server/workspace-service.ts`, `package.json`, `scripts/learningtool_scripts_index.md`, `docs/learningtool_artifacts_index.md`, `docs/learningtool_handoff.md`
Next step:  Await owner decision on whether to launch the local 3-Pane Workspace server (`npm start` at `http://127.0.0.1:3000`) for interactive browser UAT or wrap up the session with `/handoff`.
Blocked by: None.
Do not:     Do not make Gemini Notebook a production dependency (§45A); do not add Pomodoro, Obsidian integration, or a productivity subsystem (§41.1, §45A.1); do not emit Google Search URLs as source citations (`0.37–0.38`).

## Locked Decisions
- [2026-11-01] | R3 | Initialize `learningtool` with the full 5-folder standard scaffold (`docs/`, `scripts/`, `scratch/`, `data/`, `src/`) and unified single-file handoff (`docs/learningtool_handoff.md`) | Ruled out ad-hoc folder creation or session-only storage (`brain/<session>/`) to prevent missing git tracking and cross-chat amnesia.
- [2026-11-01] | R3 | Execute the upgraded Phase 0 benchmark first (Altitude + Depth + Speed JSON test fixtures), then run `/kickoff_eng_review` as the §45 Architecture & Implementation Proposal | Ruled out running `/kickoff_eng_review` before Phase 0 because §45 gates architecture on Phase 0 findings and Phase 0 supplies empirical evidence for `/kickoff_eng_review` Pass 1 (`Challenge`).
- [2026-11-01] | R3 | Classify Phase 0 across observations `0.1–0.48` as `7 KEEP`, `1 BORROW` (`A14` interactive step-by-step lifecycle diagrams), `12 IMPROVE`, `11 MISSING`, and `1 UNTESTABLE` (`A10` mic hardware deferred), exporting all 32 assertions to `data/phase0_git_fixtures.json` | Ruled out leaving blank cells or fabricating unobserved live interactions (`N4`, `N7`).
- [2026-11-01] | R4 | Approve Phase 0 + 6 refinements and adopt Next.js + Supabase (PostgreSQL + `pgvector` + Auth RLS + Storage) + Gemini (`2.5-flash` dialogue / `2.5-pro` rubric evaluation behind `LLMProvider`) split into `Slice 1A` (Seeded Core Loop + 32-assertion headless test suite) and `Slice 1B` (Dynamic Ingestion, Reader Popovers & Voice) | Ruled out polyglot microservices (React + FastAPI + Neo4j + Pinecone) and monolithic big-bang Slice 1 build following independent `steel_and_straw_men` review (`77247738-fe01-4426-a70f-511a4fb0008e`).
- [2026-11-01] | R5 | Approve `docs/learningtool_design_plan.md` (`status: active`) and execute `Slice 1A.1` first (headless relational store with nested `SAVEPOINT` ACID transactions, seeded Git/GitHub DAG + Tier 1–4 corpus, `CompetencyEngine`, `SyllabusRouter`, `SocraticTutorEngine`, and `tests/phase0-regression.test.ts` verifying all 32 Phase 0 assertions before building the 3-pane UI in `Slice 1A.2`) | Ruled out building UI components before proving the state machine, rubric evaluator, and route transaction invariants headlessly (`Pass 5` De-Risk Step 1).
- [2026-11-01] | R6 | Implement `Slice 1A.2` using a shared Web-Standard `Request -> Response` handler (`handleWorkspaceHttpRequest`), Next.js App Router dynamic routes (`src/app/workspace/[goalId]/page.tsx` and `src/app/api/workspace/[action]/route.ts`), and a zero-dependency Node 24 HTTP server (`src/server/app-server.ts`) verified by `tests/slice1a2-workspace-ui.test.ts` | Ruled out requiring external runtime packages before verifying the full 3-pane UI and API loop inside the standard sandbox.
- [2026-11-01] | R7 | Implement `Slice 1B` (`GoalOrchestrator` with §33 UAT templates + `detectCycles()` DAG validation + Human-in-the-Loop syllabus confirmation card; `SourceAcquisitionPipeline` with SHA-256 deduplicated direct uploads, `#anchor` heading chunking, Google Search URL blocking, and Tier 3 `pending_learner` approval gating; inline §25 reader selection popovers; and §15B `normalizeVoiceTranscript` voice modality equivalence) verified by `tests/slice1b-ingestion-and-voice.test.ts` | Ruled out auto-trusting Tier 3 community blogs without learner confirmation or grading raw voice disfluencies without normalization.
- [2026-11-01] | R8 | Implement `Slice 1C` (`GeminiLLMProvider` with strict `responseSchema` JSON generation for `gemini-2.5-pro` and `gemini-2.5-flash`, `google.com/search` link stripping, and automatic `DeterministicRubricProvider` fallback when `GEMINI_API_KEY` is unset; plus `scripts/export_supabase_migration.ts` generating `data/supabase_migration_v1.sql` with `pgvector` HNSW, GIN FTS, Auth RLS policies, and `record_turn_and_recompute_route` stored procedure) verified by `tests/slice1c-gemini-and-supabase.test.ts` | Ruled out requiring live external credentials during local/CI test runs while ensuring 1-command production readiness for Gemini and Supabase.

## Corrections
