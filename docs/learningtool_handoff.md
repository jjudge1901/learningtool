---
project: learningtool
type:    handoff
status:  active
version: "02"
created: 2026-11-01
updated: 2026-11-01
tool:    antigravity
r_id:    R5
---

# learningtool — Handoff

## Current State — R5 · 2026-11-01 21:00 · antigravity
Goal:       Approve `docs/learningtool_design_plan.md` (`status: active`) and implement `Slice 1A.1` (headless relational schema, seeded Git/GitHub DAG + Tier 1–4 corpus, `LLMProvider`, `CompetencyEngine`, `SyllabusRouter`, `SocraticTutorEngine`, and the 32-assertion `tests/phase0-regression.test.ts` suite).
State:      `docs/learningtool_design_plan.md` marked `active` (`v02`); `Slice 1A.1` implemented and verified with `node --test tests/phase0-regression.test.ts` (`6/6` suites/tests passing, `0` failures in `276.82ms`, covering all 32 Phase 0 assertions `A1–A17`, `B1–B9`, `C1–C6` and all Pass 5 kill criteria).
Files:      `package.json`, `src/db/schema.sql`, `src/db/store.ts`, `src/db/seed-git-goal.ts`, `src/lib/llm/provider.ts`, `src/engine/competency.ts`, `src/engine/syllabus-router.ts`, `src/engine/socratic-tutor.ts`, `tests/phase0-regression.test.ts`, `docs/learningtool_design_plan.md`, `docs/learningtool_artifacts_index.md`, `docs/learningtool_handoff.md`
Next step:  Begin `Slice 1A.2` — wire the responsive 3-pane Next.js workspace UI (Left: Living Syllabus & Capability Tree; Center: Socratic Tutor, Interactive 8-Step PR Diagram & `Switch to Direct Explanation` button; Right: Grounded Source Reader with deep-linked `#anchor` scrolling and note persistence) on top of the verified `Slice 1A.1` engine.
Blocked by: None (awaiting user go-ahead for `Slice 1A.2`).
Do not:     Do not make Gemini Notebook a production dependency (§45A); do not add Pomodoro, Obsidian integration, or a productivity subsystem (§41.1, §45A.1); do not emit Google Search URLs as source citations (`0.37–0.38`).

## Locked Decisions
- [2026-11-01] | R3 | Initialize `learningtool` with the full 5-folder standard scaffold (`docs/`, `scripts/`, `scratch/`, `data/`, `src/`) and unified single-file handoff (`docs/learningtool_handoff.md`) | Ruled out ad-hoc folder creation or session-only storage (`brain/<session>/`) to prevent missing git tracking and cross-chat amnesia.
- [2026-11-01] | R3 | Execute the upgraded Phase 0 benchmark first (Altitude + Depth + Speed JSON test fixtures), then run `/kickoff_eng_review` as the §45 Architecture & Implementation Proposal | Ruled out running `/kickoff_eng_review` before Phase 0 because §45 gates architecture on Phase 0 findings and Phase 0 supplies empirical evidence for `/kickoff_eng_review` Pass 1 (`Challenge`).
- [2026-11-01] | R3 | Classify Phase 0 across observations `0.1–0.48` as `7 KEEP`, `1 BORROW` (`A14` interactive step-by-step lifecycle diagrams), `12 IMPROVE`, `11 MISSING`, and `1 UNTESTABLE` (`A10` mic hardware deferred), exporting all 32 assertions to `data/phase0_git_fixtures.json` | Ruled out leaving blank cells or fabricating unobserved live interactions (`N4`, `N7`).
- [2026-11-01] | R4 | Approve Phase 0 + 6 refinements and adopt Next.js + Supabase (PostgreSQL + `pgvector` + Auth RLS + Storage) + Gemini (`2.5-flash` dialogue / `2.5-pro` rubric evaluation behind `LLMProvider`) split into `Slice 1A` (Seeded Core Loop + 32-assertion headless test suite) and `Slice 1B` (Dynamic Ingestion, Reader Popovers & Voice) | Ruled out polyglot microservices (React + FastAPI + Neo4j + Pinecone) and monolithic big-bang Slice 1 build following independent `steel_and_straw_men` review (`77247738-fe01-4426-a70f-511a4fb0008e`).
- [2026-11-01] | R5 | Approve `docs/learningtool_design_plan.md` (`status: active`) and execute `Slice 1A.1` first (headless relational store with nested `SAVEPOINT` ACID transactions, seeded Git/GitHub DAG + Tier 1–4 corpus, `CompetencyEngine`, `SyllabusRouter`, `SocraticTutorEngine`, and `tests/phase0-regression.test.ts` verifying all 32 Phase 0 assertions before building the 3-pane UI in `Slice 1A.2`) | Ruled out building UI components before proving the state machine, rubric evaluator, and route transaction invariants headlessly (`Pass 5` De-Risk Step 1).

## Corrections
