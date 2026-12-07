---
project: learningtool
topic:   roadmap
type:    tasks
status:  active
version: "04"
created: 2026-12-06
updated: 2026-12-07
tool:    antigravity
r_id:    R52
spec:    docs/learningtool_spec.md
asana:   unlinked
---

# learningtool — Living Ticket Board

## Original Spec Tickets (T#)
- [x] **T1** (`cb0dc20`) — Complete `Slices 1A–1C`, `Slice 2A`, and `R22`/`R44`/`R45` 4-lens code audits and fixes (`81/81` automated tests passing across 7 suites).
- [ ] **T2** — Finish Stage 1 (`Core Engine Hardening`): run one live NotebookLM-style topic/PDF smoke test on hardened `Slice 2A` (`cb0dc20`) and run `/handoff`. *Done when:* live topic/PDF synthesis and Socratic turn succeed end-to-end and `/handoff` commits cleanly.
- [ ] **T3** — Stage 2 (`Pedagogy & UI Spec`): run `/grill-me` (to lock the NotebookLM source-first learner flow and Jane Street pedagogy rules) followed by `/eng_review` (Mid-Project Mode) to produce `docs/learningtool_ui-redesign_plan.md`. *Done when:* `docs/learningtool_ui-redesign_plan.md` passes independent `steel_and_straw_men` review and receives owner approval.
- [ ] **T4** — Stage 3A (`UI Build & Branch Cleanup`): implement the single approved UI design from `docs/learningtool_ui-redesign_plan.md` and clean up `ui-option-a` and `ui-option-b` comparison branches. *Done when:* `npm test` passes and UI comparison branches are retired after owner approval.
- [ ] **T5** — Stage 3B (`Slice 2B` Cloud Packaging & Sync): package stateful Node 24 Docker container (`Dockerfile`, `fly.toml` / `render.yaml`) with SQLite `WAL` persistent volume configuration and optional async `SupabaseSyncBridge` (`tests/slice2b-cloud-deployment.test.ts`). *Done when:* `npm test` including `tests/slice2b-cloud-deployment.test.ts` passes (`0` failures).

## Approved Mid-Build Additions (A#)
- [x] **A1 [ADDED · 2026-12-07]** (`af0b7f6`, `agent-governance@844250b`, `M3`) — Teach `~/.gemini/scripts/validate_pass.py` (`_is_allowed_root_file`) in `agent-governance` to accept git worktree `.git` pointer files natively, then remove the `allowed_root_files: [".git"]` workaround from `validate_pass.json`. *Done when:* `validate_pass.py --check-project` passes `0 FAIL` in both a git worktree and `main` without `allowed_root_files: [".git"]`.
- [ ] **A2 [ADDED · 2026-12-07]** (`L6`) — Review and clean up stale git worktrees and branches from earlier attempts (`fix_missing_evidence_links` and `upgrade_learningtool_benchmark_docs` at `c36f759`, plus `subagent-UI-Option-A/B-Branch-Builder-*`) once owner approves removal (`N3`). *Done when:* `git worktree list` and `git branch` retain only active owner-approved branches and worktrees.

## Parked Ideas
- [2026-11-01] | Feature | Wire `data/phase0_git_fixtures.json` into V1 Tutor Engine and Evidence Model automated behavioral regression test runner once V1 test harness is implemented.
- [2026-12-07] | Bug | [FIXED in R51 (`M2`)] Update `scripts/validate_phase0.py` line 50 frontmatter check (`text.startswith("---\n")`) to accept Windows CRLF (`"---\r\n"`) checkouts.
- [2026-12-07] | TechDebt | Update stale header comment at `src/engine/competency.ts:8` (`3d -> 7d -> 21d -> 60d` expanding) to match `src/engine/competency.ts:239-246` fixed per-level intervals (`3d` / `7d` / `21d`).
