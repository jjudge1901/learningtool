---
project: learningtool
topic:   scripts
type:    index
status:  superseded
version: "03"
created: 2026-11-01
updated: 2026-12-07
tool:    antigravity
r_id:    R50
---

# Scripts Index — learningtool

The script inventory required by `rules/40_workspace.md` §4. **Read this before writing any script.** If an existing script does the job, or does it with a flag, extend that one instead. No script may modify a source document (`N2`).

| Script | Does | Writes | Created |
|---|---|---|---|
| `scripts/validate_phase0.py` | Read-only validator verifying 32/32 Phase 0 benchmark items, zero blank cells, classification tally parity, §44 traceability links, and `data/phase0_git_fixtures.json` schema integrity | None (read-only) | R3 |
| `scripts/export_supabase_migration.ts` | Reads `src/db/schema.sql` (read-only) and exports a complete Supabase PostgreSQL + `pgvector` (`vector(768)` HNSW) + GIN FTS + Auth RLS + `record_turn_and_recompute_route` stored procedure migration bundle | `data/supabase_migration_v1.sql` (new output artifact; `N2` compliant) | R8 |

---

## Revision history

| Version | Date | Tool | R## | Change |
|---|---|---|---|---|
| 01 | 2026-11-01 | antigravity | R3 | Created — initial script inventory via `/create_project` |
| 02 | 2026-11-01 | antigravity | R3 | Added `scripts/validate_phase0.py` |
| 03 | 2026-11-01 | antigravity | R8 | Added `scripts/export_supabase_migration.ts` |
