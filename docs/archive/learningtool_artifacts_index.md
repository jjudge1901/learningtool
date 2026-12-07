---
project: learningtool
topic:   artifacts
type:    index
status:  superseded
version: "14"
created: 2026-11-01
updated: 2026-12-07
tool:    antigravity
r_id:    R50
---

# Artifact Index — learningtool

The register of what exists in this project (`rules/30_artifacts.md` §4). Update on creation and on every change; **never delete a row** — mark it `superseded`.

---

## Artifacts

| Artifact | Type | Status | Version | R## | Summary |
|---|---|---|---|---|---|
| `docs/learningtool_artifacts_index.md` | index | active | 14 | R29 | This file — register of project artifacts |
| `docs/learningtool_handoff.md` | handoff | active | 11 | R29 | Single project continuity file (`Current State`, `Locked Decisions`, `Corrections`) |
| `scripts/learningtool_scripts_index.md` | index | active | 03 | R8 | Script inventory (`40_workspace.md` §4) |
| `docs/learningtool_phase0-benchmark_review.md` | review | active | 01 | R3 | Completed Phase 0 Gemini Notebook Behavioral Benchmark across all 32 items (`A1–A17`, `B1–B9`, `C1–C6`) with observations `0.1–0.48`, §44 traceability, and 6 proposed design refinements |
| `docs/learningtool_phase0-stimulus_tests.md` | tests | active | 01 | R3 | Deterministic Tier 1–4 Git/GitHub stimulus corpus and 5-run multi-assertion test specification for Phase 0 and V1 acceptance testing |
| `docs/learningtool_design_plan.md` | plan | active | 04 | R29 | §38/§45 Architecture & Implementation Proposal (`Slice 1A–1C` implemented and verified; Part II `Slice 2` `/kickoff_eng_review` `Passes 1–6` with independent `steel_and_straw_men` review `b733f9c5` awaiting `Slice 2A` build approval) |
| `data/supabase_migration_v1.sql` | schema | active | 02 | R22 | Standalone Supabase PostgreSQL + `pgvector` (`vector(768)` HNSW) + GIN FTS + Auth RLS + secondary foreign-key indexes + `record_turn_and_recompute_route` stored procedure migration bundle |
| `docs/learningtool_all-audit_review.md` | review | active | 02 | R22 | 4-lens (`crash`, `perf`, `structure`, `security`) code audit report with `/fix_code all` resolution status (`27 Fixed, 6 Skipped — 42/42` tests passing) |
| `README.md` | notes | active | 01 | R25 | Project root overview, architecture summary, quick-start commands (`npm test`, `npm start`, `npm run export:supabase`), `.env` configuration, and HTTP API reference |

---

## Revision history

| Version | Date | Tool | R## | Change |
|---|---|---|---|---|
| 01 | 2026-11-01 | antigravity | R3 | Created — initial project scaffold via `/create_project` |
| 02 | 2026-11-01 | antigravity | R3 | Registered `docs/learningtool_phase0-benchmark_review.md` and `docs/learningtool_phase0-stimulus_tests.md` |
| 03 | 2026-11-01 | antigravity | R4 | Registered `docs/learningtool_design_plan.md` |
| 04 | 2026-11-01 | antigravity | R5 | Promoted `docs/learningtool_design_plan.md` to `active` (`v02`) and updated handoff to `v02` (`R5`) after verifying `Slice 1A.1` |
| 05 | 2026-11-01 | antigravity | R6 | Updated `docs/learningtool_handoff.md` (`v03`) after completing and verifying `Slice 1A.2` (responsive 3-pane workspace UI & HTTP API suite) |
| 06 | 2026-11-01 | antigravity | R7 | Updated `docs/learningtool_handoff.md` (`v04`) after completing and verifying `Slice 1B` (dynamic Goal Creation Interview, PDF/source ingestion pipeline, inline reader popovers & §15B voice equivalence) |
| 07 | 2026-11-01 | antigravity | R8 | Registered `data/supabase_migration_v1.sql` and updated `scripts/learningtool_scripts_index.md` (`v03`) and `docs/learningtool_handoff.md` (`v05`) after completing `Slice 1C` (Live Gemini Provider & Supabase migration bundle) |
| 08 | 2026-11-01 | antigravity | R9 | Updated `docs/learningtool_handoff.md` (`v06`) before launching the local 3-Pane Workspace server (`http://127.0.0.1:3000`) for interactive browser UAT |
| 09 | 2026-11-01 | antigravity | R11 | Updated `docs/learningtool_handoff.md` (`v07`) after enabling persistent SQLite disk storage (`data/learningtool.db`) and `.env` configuration |
| 10 | 2026-11-01 | antigravity | R13 | Updated `docs/learningtool_design_plan.md` (`v03`) and `docs/learningtool_handoff.md` (`v08`) after owner confirmed Year-1 concurrency (`<=15`) and manual size (`<=100 MB`) baseline (`0` open flags remaining) |
| 11 | 2026-11-01 | antigravity | R17 | Registered `docs/learningtool_all-audit_review.md` (`v01`, `R17`) after completing the 4-lens `/audit_code all` review |
| 12 | 2026-11-02 | antigravity | R22 | Updated `docs/learningtool_all-audit_review.md` (`v02`), `data/supabase_migration_v1.sql` (`v02`), and `docs/learningtool_handoff.md` (`v09`) after completing `/fix_code all` (`27 Fixed, 6 Skipped`, `42/42` tests passing) |
| 13 | 2026-11-03 | antigravity | R25 | Registered `README.md` (`v01`) and updated `docs/learningtool_handoff.md` (`v10`) after creating `origin` (`jjudge1901/learningtool`) and writing the project README |
| 14 | 2026-11-08 | antigravity | R29 | Updated `docs/learningtool_design_plan.md` (`v04`) and `docs/learningtool_handoff.md` (`v11`) after completing `/kickoff_eng_review` (`Slice 2` `Passes 1–6` + independent `steel_and_straw_men` review `b733f9c5`) and relaunching UAT server (`task-980`) |
