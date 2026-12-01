---
project: learningtool
topic:   all-audit
type:    review
status:  active
version: "04"
created: 2026-11-01
updated: 2026-11-30
tool:    antigravity
r_id:    R45
---

# Read-Only Code Audit (`all` Lenses) — `learningtool`

### Summary
- **Overall state:** All 48 automated tests across 6 suites pass (`883.68ms`) on `main` (`375a510` / `Slice 2A` `17cb588`), all SQL uses parameterized statements, and zero secrets exist in source, but new `Slice 2A` multi-user, PDF, and Gemini/Supabase paths introduce 11 High-severity isolation, crash, and DoS bugs.
- **Biggest risk:** Cross-user IDOR flaws in `reviewCandidateSource` (`X9`) and `submitLearnerTurn`/`addReadingHighlightOrNote` (`X10`) allow reading and mutating another learner's private sources/activities, while unbounded `zlib.inflateSync` (`X8`, `935x` verified expansion) and 4x–5x `100 MB` PDF memory copies (`P9`) enable single-request OOM crashes.
- **Recommended first fix:** Start with `X9` (`src/engine/source-pipeline.ts:545-584`, `src/server/workspace-service.ts:538-557, 1397-1419`), followed immediately by `X10`, `X8`, and multi-user PK crash fixes `C13`–`C15` — all `Low` change risk and self-contained.

---

### Coverage (Slice 2A — Commit `17cb588` / `375a510`)
- **Read fully (`17 of 17` files under `src/`, `100%` line coverage across the 4 lens auditors):**
  1. [schema.sql](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/db/schema.sql#L1-L343) (`1–343 of 343`)
  2. [store.ts](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/db/store.ts#L1-L252) (`1–252 of 252`)
  3. [seed-git-goal.ts](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/db/seed-git-goal.ts#L1-L530) (`1–530 of 530`)
  4. [provider.ts](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/lib/llm/provider.ts#L1-L602) (`1–602 of 602`)
  5. [gemini-provider.ts](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/lib/llm/gemini-provider.ts#L1-L662) (`1–662 of 662`)
  6. [competency.ts](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/engine/competency.ts#L1-L597) (`1–597 of 597`)
  7. [syllabus-router.ts](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/engine/syllabus-router.ts#L1-L615) (`1–615 of 615`)
  8. [socratic-tutor.ts](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/engine/socratic-tutor.ts#L1-L533) (`1–533 of 533`)
  9. [goal-orchestrator.ts](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/engine/goal-orchestrator.ts#L1-L767) (`1–767 of 767`)
  10. [source-pipeline.ts](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/engine/source-pipeline.ts#L1-L841) (`1–841 of 841`)
  11. [auth.ts](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/server/auth.ts#L1-L227) (`1–227 of 227`)
  12. [workspace-service.ts](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/server/workspace-service.ts#L1-L1420) (`1–1420 of 1420`)
  13. [app-server.ts](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/server/app-server.ts#L1-L336) (`1–336 of 336`)
  14. [workspace-renderer.ts](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/ui/workspace-renderer.ts#L1-L2015) (`1–2015 of 2015`)
  15. [route.ts](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/app/api/workspace/[action]/route.ts#L1-L293) (`1–293 of 293`)
  16. [page-controller.ts](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/app/workspace/[goalId]/page-controller.ts#L1-L38) (`1–38 of 38`)
  17. [page.tsx](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/app/workspace/[goalId]/page.tsx#L1-L24) (`1–24 of 24`)
- **Additional project files read completely:** [package.json](file:///c:/Users/jjudg/.gemini/projects/learningtool/package.json#L1-L12), [backlog.md](file:///c:/Users/jjudg/.gemini/projects/learningtool/backlog.md#L1-L10), [learningtool_handoff.md](file:///c:/Users/jjudg/.gemini/projects/learningtool/docs/learningtool_handoff.md#L1-L45), [export_supabase_migration.ts](file:///c:/Users/jjudg/.gemini/projects/learningtool/scripts/export_supabase_migration.ts#L1-L272), [supabase_migration_v1.sql](file:///c:/Users/jjudg/.gemini/projects/learningtool/data/supabase_migration_v1.sql#L365-L561), [slice2a-live-synthesis-and-uat.test.ts](file:///c:/Users/jjudg/.gemini/projects/learningtool/tests/slice2a-live-synthesis-and-uat.test.ts#L1-L478).
- **Skimmed / Skipped:** None (`0` source files skimmed or skipped). `tsc`, `eslint`, `knip`, `ts-prune`, `semgrep` are not installed; `npm audit` reports `0` dependencies (`package.json` has zero runtime/dev packages).
- **Slice 2A Data-Flow Delta (Pass 1):**
  - `Request` → `resolveRequestUser` (`src/server/auth.ts`, `AUTH_MODE=local_uat|supabase_jwt`) → `ensureUserWorkspace` → either raw binary `POST /api/workspace/upload-source` (`application/pdf` ≤ 100 MB → `extractTextFromPdfBuffer` → `ingestPdfBinaryUpload` → `embedTexts`), JSON `POST /api/workspace/create-goal` (`synthesizeAndCreateGoal` → `gemini-2.5-pro` + `sanitizeDependencyEdges`), JSON `POST /api/workspace/discover-sources` (`discoverPrimarySourcesWithTavily` → `classifyUrlTrustTier` → `embedTexts`), or `POST /api/workspace/turn` (`rankSourceChunksHybrid` → `gemini-2.5-flash`/`pro`).
- **Test Command & Summary Result (Parent Agent):**
  - `npm test` → `ℹ tests 48, ℹ suites 6, ℹ pass 48, ℹ fail 0, ℹ duration_ms 883.6843` (exit code `0`).
- **Slice 2A Parallel Subagent & Pass 3 Refutation Audit Trail:**
  - `crash` lens subagent: [conversation 1f10ade5-647f-41f7-aae4-e73b5a2941b9](conversation://1f10ade5-647f-41f7-aae4-e73b5a2941b9)
  - `perf` lens subagent: [conversation 20b8f7b1-f74d-4eba-af59-13769ff1f773](conversation://20b8f7b1-f74d-4eba-af59-13769ff1f773)
  - `structure` lens subagent: [conversation 602805df-e483-4073-8a29-7a92ef4bd7fe](conversation://602805df-e483-4073-8a29-7a92ef4bd7fe)
  - `security` lens subagent: [conversation 07d8ff32-8ff4-4415-80f4-9b9f82848b25](conversation://07d8ff32-8ff4-4415-80f4-9b9f82848b25)
  - Pass 3 Refutation Verifier subagent: [conversation 7a55dbd3-e5a8-4030-b5b9-6d7cdca5ce88](conversation://7a55dbd3-e5a8-4030-b5b9-6d7cdca5ce88) — **11 of 12** candidate High findings survived refutation; `P10` downgraded from High to Medium (speed/bandwidth bloat without crash/exploit/wrong output); `gemini-provider.ts:328-338` sub-citation in `C17` refuted (`generateSocraticTurn` already catches missing `tutorMessage` cleanly). Overlapping candidates were deduplicated (`C17` zlib bomb merged into `X8`; `S10`/`C19` Next.js drift merged into `X11`).

---

### Findings (Slice 2A — `17cb588`)

| ID | Lens | Severity | Finding | Evidence | Risk if changed | Status |
|:---|:---|:---|:---|:---|:---|:---|
| **C13** | `crash` | **High** | Multi-user `sources.id` PK collision crashes User 2 uploading identical text/PDF/Tavily results (`SRC-UP-<hash8>`) and crashes User 3 running `discoverPrimarySourcesForDomain` | `src/engine/source-pipeline.ts:401-459` | Low | Fixed (`004bd68`) |
| **C14** | `crash` | **High** | Multi-user `learning_goals.id` PK collision crashes User 2 on `+ Create Related Goal` (`GOAL-DOC-PR-02`), `+ Goal` default (`GOAL-PYTHON-CLI-01`), or pre-claimed `GOAL-GIT-<userId>` | `src/server/workspace-service.ts:263-269, 1004-1031`, `src/engine/goal-orchestrator.ts:467-484`, `src/ui/workspace-renderer.ts:1133-1134, 1934-1940` | Low | Fixed (`70b5f0b`) |
| **C15** | `crash` | **High** | `ensureUserRecord` crashes with `UNIQUE constraint failed: users.email` on case-variant `userId` (`usr-uat-02` after `USR-UAT-02`) | `src/server/auth.ts:17, 194-227` | Low | Fixed (`6941fc8`) |
| **C16** | `crash` | **High** | Unhandled `URIError` in `parseCookieHeader` & URL path `decodeURIComponent`, plus `TypeError` in `verifyHs256Jwt` when JWT header/payload decodes to JSON `null` | `src/server/auth.ts:36-52, 91-120`, `src/server/app-server.ts:109, 128` | Low | Fixed (`09ed91f`) |
| **C17** | `crash` | **High** | Malformed (`blockingConceptIds` omitted) or 2-node cyclic Gemini synthesis output crashes `GoalOrchestrator.synthesizeAndCreateGoal` with `TypeError` / `Cyclic dependency detected`, bypassing `fallbackToDeterministic` | `src/lib/llm/gemini-provider.ts:569-586`, `src/engine/goal-orchestrator.ts:380-425, 456, 598` | Medium | Fixed (`f047de7`) |
| **P9** | `perf` | **High** | `100 MB` binary PDF upload creates 4x–5x concurrent live memory copies (`chunks` + `Buffer.concat` + `new Uint8Array(rawBodyBuf)` + `request.arrayBuffer()` + `toString("latin1")` ≈ 400–500 MB per upload → OOM crash risk) plus synchronous `zlib.inflateSync`/regex event-loop stall | `src/server/app-server.ts:60-77, 137-149, 266-291`, `src/engine/source-pipeline.ts:177-208` | Low | Fixed (`bbe6257`) |
| **X8** | `security` | **High** | Unbounded synchronous `zlib.inflateSync` without `maxOutputLength` in `extractTextFromPdfBuffer` enables single-request zlib-bomb OOM DoS (`935x` verified amplification from 1,121-byte PDF → 1 MB) | `src/engine/source-pipeline.ts:190-203`, `src/server/app-server.ts:58` | Low | Fixed (`be861f0`) |
| **X9** | `security` | **High** | Cross-user IDOR in `reviewCandidateSource` lacks `user_id` ownership check, letting User B approve User A's private source into User B's Source Set (reading its full `contentMarkdown`) or reject/hide it from User A | `src/engine/source-pipeline.ts:545-584`, `src/server/workspace-service.ts:538-557, 1397-1419` | Low | Fixed (`e02e2e5`) |
| **X10** | `security` | **High** | Cross-user IDOR in `submitLearnerTurn` & `addReadingHighlightOrNote` lacks `user_id` ownership verification on `activityEventId` and `sourceChunkId`, leaking victim's Source Set text/citations and mutating victim's `activity_events` | `src/engine/socratic-tutor.ts:224-235, 274-290, 361-363, 451-454, 481-531`, `src/server/workspace-service.ts:832-879, 901-938` | Low | Fixed (`48da95a`) |
| **X11** | `security` | **High** | Next.js App Router boundary drift & auth bypass: `page.tsx` omits auth/userId completely (serves `USR-PRIMARY-01` under `AUTH_MODE=supabase_jwt`); `route.ts` omits `MAX_BODY_BYTES`, `AuthError` `try/catch`, `ensureUserWorkspace(userId, authProvider)` (misclassifying `supabase_jwt` users under the 100-user `local_uat` cap), and PDF binary upload | `src/app/workspace/[goalId]/page.tsx:16-24`, `src/app/api/workspace/[action]/route.ts:227-293` | Low | Fixed (`5a6c107`) |
| **X12** | `security` | **High** | Supabase `SECURITY DEFINER` RPC `record_turn_and_recompute_route` bypasses RLS without checking `auth.uid()::text = p_user_id`, setting `SET search_path`, or revoking `PUBLIC`/`anon` execute; 6 tenant-linked tables (`source_sets`, `source_set_members`, `goal_concepts`, `demonstration_criteria`, `capability_dependencies`, `capability_concepts`) lack RLS | `scripts/export_supabase_migration.ts:54-66, 158-242`, `data/supabase_migration_v1.sql:371-383, 475-559` | Low | Fixed (`4ab6ba5`) |
| **C18** | `crash` | **Medium** | Non-atomic multi-step writes in `createGoalWithSynthesis` & `uploadWorkspacePdfBinary` leave orphaned goals/sources on failure, and `uploadWorkspacePdfBinary` attaches unapproved Tier 3 PDFs into `source_set_members` (while `submitLearnerTurn` does not filter `approval_status`) | `src/server/workspace-service.ts:1172-1209, 1272-1328`, `src/engine/socratic-tutor.ts:274-290` | Medium | Fixed (`46e9b0c`) |
| **C19** | `crash` | **Medium** | `DeterministicRubricProvider.synthesizeGoalCurriculum` truncates `idPrefix` to 18 chars, silently colliding concept IDs across similarly-prefixed topics and attaching Goal 1's concepts to Goal 2 | `src/lib/llm/provider.ts:419-425, 510-523`, `src/engine/goal-orchestrator.ts:517-533` | Low | Fixed (`22d1b02`) |
| **C20** | `crash` | **Medium** | Unchecked `sourceId` in `reviewCandidateSource` throws `FOREIGN KEY constraint failed`, and empty `sharedConceptIds` in `createRelatedGoalWithKnowledgeReuse` throws `TypeError` on SQLite `NOT NULL` bind | `src/engine/source-pipeline.ts:555-577`, `src/engine/syllabus-router.ts:542-553`, `src/app/api/workspace/[action]/route.ts:213` | Low | Fixed (`55df9c9`) |
| **C21** | `crash` | **Medium** | One non-`http(s)` URL or non-string field in Tavily results aborts `discoverPrimarySourcesWithTavily` mid-batch after committing earlier sources, then returns fallback fixtures | `src/engine/source-pipeline.ts:785-839` | Low | Fixed (`c28e84c`) |
| **P10** | `perf` | **Medium** | Every mutating `POST` re-queries & serializes full unbounded `sourceChunks` (`33.8%` seeded / `94.6%` with 224 KB doc, unused by `renderFromWorkspace`), and SSR HTML duplicates full corpus into DOM + `<script id="initial-workspace-state">` *(downgraded from High in Pass 3)* | `src/server/workspace-service.ts:538-563, 881-884`, `src/ui/workspace-renderer.ts:32, 167-209, 1435, 1519-1634` | Low | Fixed (`ee1a626`) |
| **P11** | `perf` | **Medium** | Sequential 3-call LLM waterfall (`evaluateCriterionAttempt` → `embedTexts` → `generateSocraticTurn`) on every turn when Source Set has >6 chunks (seeded Git goal has 10 chunks with `NULL` embeddings) plus uncached per-turn `JSON.parse`/recompute | `src/engine/socratic-tutor.ts:266-315`, `src/engine/source-pipeline.ts:302-354`, `src/db/seed-git-goal.ts:184-187` | Low | Fixed (`446052c`) |
| **P12** | `perf` | **Medium** | Sequential per-source `embedTexts` loop in `discoverPrimarySourcesWithTavily` (5 API calls of 1 chunk instead of 1 batch) plus redundant double-embedding & double-chunking on ingestion | `src/engine/source-pipeline.ts:461-479, 662-722, 802-825`, `src/server/workspace-service.ts:1157-1209` | Low | Fixed (`22c2801`) |
| **P13** | `perf` | **Medium** | `ensureUserWorkspace` runs 3x per `POST` for non-primary users (`suspected` latency) plus 8 unindexed full-table `SCAN`s (`learning_goals`, `sources`, `source_sets`, `learner_highlights_notes`, `demonstration_criteria`, `capabilities`, `learner_state_snapshots`) | `src/server/app-server.ts:106`, `src/server/workspace-service.ts:246-273, 334, 828`, `src/db/schema.sql:338-343` | Low | Fixed (`bb19d08`) |
| **S10** | `structure` | **Medium** | Silent exception swallowing & unlogged fallbacks in `GeminiLLMProvider` and `SourceAcquisitionPipeline` (`rules/70_coding.md` §2 loud-error default) | `src/lib/llm/gemini-provider.ts:285-290, 367-372, 587-592, 647-652`, `src/engine/source-pipeline.ts:331-340, 831-839` | Low | Fixed (`90e3f07`) |
| **S11** | `structure` | **Medium** | Shadowed legacy methods (`createGoalViaInterview`, `discoverWorkspaceSources`, 0 `src/` callers) and split sync/async ingestion causing 64-dim vs 768-dim embedding mismatch | `src/server/workspace-service.ts:1217-1252`, `src/engine/source-pipeline.ts:345-346` | Low | Skipped — `createGoalViaInterview` and `discoverWorkspaceSources` are actively called by Slice 1B and audit test suites as synchronous public API methods |
| **S12** | `structure` | **Medium** | Duplicated active-activity lookup SQL (`834-842` & `903-911`) and silent fallback to `this.seeded.*` inside `WorkspaceService` | `src/server/workspace-service.ts:300, 326, 834-842, 903-911` | Medium | Fixed (`752ec9a`) |
| **S13** | `structure` | **Medium** | Triplicated Gemini `generateContent` fetch/parse pipeline, 3 duplicated DTO interface pairs (`provider.ts` vs `goal-orchestrator.ts`/`store.ts`), and double `new DeterministicRubricProvider()` instantiation | `src/lib/llm/gemini-provider.ts:225-249, 302-326, 543-567`, `src/engine/goal-orchestrator.ts:374-378` | Low | Fixed (`016f6da`) |
| **X13** | `security` | **Medium** | `verifyHs256Jwt` accepts signed JWT tokens that omit the `exp` claim (infinite token lifetime) | `src/server/auth.ts:116-120` | Low | Fixed (`ca21ce2`) |
| **X14** | `security` | **Medium** | `getActiveAuthMode` silently fails open to `local_uat` on unrecognized or mistyped `AUTH_MODE` values | `src/server/auth.ts:123-128` | Low | Fixed (`41fe02a`) |
| **X15** | `security` | **Medium** | `classifyUrlTrustTier` auto-accepts any arbitrary `docs.*` subdomain as Tier 1 Official | `src/engine/source-pipeline.ts:262-269, 785-839` | Low | Fixed (`b92ea36`) |
| **X16** | `security` | **Medium** | Cross-tenant leakage via global unscoped `concepts` catalog passed to Gemini synthesis and unscoped Tier 1/2 `sources` auto-linking across users | `src/engine/goal-orchestrator.ts:370-372, 499-509` | Medium | Fixed (`ffac194`) |
| **X17** | `security` | **Medium** | Unbounded `learnerUtterance` / `sourceChunks` payloads sent to Gemini and missing DB validation on LLM-returned `blockingPrerequisiteConceptId` | `src/lib/llm/gemini-provider.ts:97-103, 168-184, 282`, `src/engine/socratic-tutor.ts:419-444` | Low | Fixed (`21c2b0e`) |
| **X18** | `security` | **Medium** | `lt_user` cookie omits `HttpOnly` and HTTP responses omit basic security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`) | `src/server/app-server.ts:115-124, 225-228` | Low | Fixed (`72dcc6d`) |
| **C22** | `crash` | **Low** | All 17 client `postJson` handlers still omit `try/catch` (incomplete prior `C12` fix), and composer hidden inputs / `#btn-start-integration` hardcode Git IDs (`CON-BRANCH-ISOLATION`, `CRIT-BRANCH-ISOLATION`, `CAP-REMOTE-PR`) on custom/non-Git goals | `src/ui/workspace-renderer.ts:1167, 1250-1252, 1726-2010` | Low | Fixed (`12e8b15`) |
| **P14** | `perf` | **Low** | SQLite `WAL` mode leaves `PRAGMA synchronous` at default `FULL` instead of `NORMAL` (`suspected`) | `src/db/store.ts:138-145` | Low | Fixed (`9ebe734`) |
| **P15** | `perf` | **Low** | Unbounded `SourceAcquisitionPipeline.pendingConflictNotes` Map retention (populated even for auto-accepted sources, never `.delete()`d) | `src/engine/source-pipeline.ts:358, 438-440, 560-577` | Low | Fixed (`7d06533`) |
| **S14** | `structure` | **Low** | `#uat-user-selector` omits seeded `USR-PRIMARY-01` | `src/ui/workspace-renderer.ts:996-1000` | Low | Fixed (`f06dd53`) |
| **S15** | `structure` | **Low** | Dead regexes `tjArrayRegex`/`tjSingleRegex`, unreachable `"Web Reference"` fallback, and unused CSS selectors | `src/engine/source-pipeline.ts:143-146, 167-168, 803-808`, `src/ui/workspace-renderer.ts:526-528, 646-649` | Low | Fixed (`3806d74`) |

---

### Detail — High Severity Only (Slice 2A)

#### 1. `X9` — Cross-User IDOR in `reviewCandidateSource` (`src/engine/source-pipeline.ts:545-584`, `src/server/workspace-service.ts:538-557, 1397-1419`)
- **Evidence (Quoted Code & Pass 3 Reproduction):**
  ```ts
  // src/engine/source-pipeline.ts:555-569
  return this.store.transaction(() => {
    this.store.db
      .prepare(`UPDATE sources SET approval_status = ? WHERE id = ?`)
      .run(params.decision, params.sourceId);

    if (params.decision === "approved") {
      const preservedConflict =
        params.conflictNote ?? this.pendingConflictNotes.get(params.sourceId) ?? "";
      this.store.db
        .prepare(
          `INSERT OR REPLACE INTO source_set_members
            (source_set_id, source_id, context_role, conflict_note)
           VALUES (?, ?, 'industry_practice', ?)`
        )
        .run(params.sourceSetId, params.sourceId, preservedConflict);
    }
  ```
  - Pass 3 Verifier output (`7a55dbd3-e5a8-4030-b5b9-6d7cdca5ce88`): `X9_idor: { attackerReadVictimSecret: true, victimStillSeesAfterAttackerReject: false }`.
- **Why It Matters:** Any learner can call `POST /api/workspace/review-source` with another learner's `sourceId` to attach that private source to their own Source Set and read its full `contentMarkdown`, or pass `decision: "rejected"` to hide the victim's source from the victim's workspace.
- **Fix Plan:**
  - **What changes:** Pass `userId` into `reviewCandidateSource`, verify `SELECT id FROM sources WHERE id = ? AND user_id = ?` before updating (throw a clear 403/404 domain error if missing), and add `AND s.user_id = ?` to `getWorkspaceState`'s `source_chunks` query (`src/server/workspace-service.ts:554`).
  - **What must not change:** Approving or rejecting a learner's own Tier 3 candidate sources (`tests/slice1b-ingestion-and-voice.test.ts`).
  - **How it will be checked:** Add a multi-user test in `tests/slice2a-live-synthesis-and-uat.test.ts` proving User B receives an error when calling `reviewWorkspaceSource` on User A's `sourceId`, and User A's source stays untouched.

---

#### 2. `X10` — Cross-User IDOR in `submitLearnerTurn` & `addReadingHighlightOrNote` (`src/engine/socratic-tutor.ts:224-235, 274-290, 361-363, 451-454, 481-531`, `src/server/workspace-service.ts:832-879, 901-938`)
- **Evidence (Quoted Code & Pass 3 Reproduction):**
  ```ts
  // src/engine/socratic-tutor.ts:224-234
  const actRow = this.store.db
    .prepare(`SELECT current_assistance_level, source_set_id FROM activity_events WHERE id = ?`)
    .get(params.activityEventId) as ...
  ```
  ```ts
  // src/engine/socratic-tutor.ts:498-506
  const chunk = this.store.db
    .prepare(
      `SELECT sc.id AS chunkId, s.title AS sourceTitle, ...
         FROM source_chunks sc
         JOIN sources s ON s.id = sc.source_id
        WHERE sc.id = ?`
    )
    .get(params.sourceChunkId) as ...
  ```
  - Pass 3 Verifier output (`7a55dbd3-e5a8-4030-b5b9-6d7cdca5ce88`): `X10_idor: { turnLeakedSecretText: true, turnLeakedCitationTitle: true, victimActMutatedTo: { current_assistance_level: 'solution_revealed', status: 'started' }, noteLeakedSourceTitle: 'Victim Secret Manual' }`.
- **Why It Matters:** Passing another user's `activityEventId` (`ACT-001`, etc.) to `POST /api/workspace/turn` loads the victim's Source Set chunks into the tutor response (leaking private text and citations) and overwrites the victim's `activity_events` row; passing another user's `sourceChunkId` to `POST /api/workspace/note` returns the victim's source metadata.
- **Fix Plan:**
  - **What changes:** Scope `SELECT ... FROM activity_events WHERE id = ? AND user_id = ?` and `UPDATE activity_events ... WHERE id = ? AND user_id = ?` in `SocraticTutorEngine.submitLearnerTurn`, add `AND s.user_id = ? AND s.approval_status IN ('auto_accepted', 'approved')` when loading `rawSourceChunks`, and verify both `sourceChunkId` (`s.user_id = ?`) and `activityEventId` (`user_id = ?`) before inserting in `addReadingHighlightOrNote`.
  - **What must not change:** Valid single-user turns and notes across all 6 existing test suites.
  - **How it will be checked:** Add cross-user IDOR regression tests in `tests/slice2a-live-synthesis-and-uat.test.ts` asserting User B cannot reference User A's `activityEventId` or `sourceChunkId`.

---

#### 3. `X8` — Unbounded Synchronous `zlib.inflateSync` Decompression Bomb DoS (`src/engine/source-pipeline.ts:190-203`, `src/server/app-server.ts:58`)
- **Evidence (Quoted Code & Pass 3 Reproduction):**
  ```ts
  // src/engine/source-pipeline.ts:190-200
  const streamRe = /stream\r?\n([\s\S]*?)\r?\n?endstream/g;
  let match: RegExpExecArray | null;
  while ((match = streamRe.exec(latin)) !== null) {
    const rawStreamBytes = Buffer.from(match[1], "latin1");
    let decoded = match[1];
    try {
      const inflated = zlib.inflateSync(rawStreamBytes);
      decoded = inflated.toString("utf8");
    } catch {
  ```
  - Pass 3 Verifier output (`7a55dbd3-e5a8-4030-b5b9-6d7cdca5ce88`): `X8_zlib_amplification: { pdfInputBytes: 1121, extractedTextBytes: 1048576, ratio: '935x' }`.
- **Why It Matters:** `zlib.inflateSync` has no `maxOutputLength` and no cumulative output cap across streams. A ~1 MB compressed PDF payload can synchronously inflate to >1 GB, blocking the event loop and crashing Node with OOM despite the 100 MB request-body ceiling.
- **Fix Plan:**
  - **What changes:** Pass `{ maxOutputLength: MAX_SINGLE_STREAM_BYTES }` (e.g., `8 * 1024 * 1024`) to `zlib.inflateSync`, enforce a cumulative extracted byte cap (e.g., `32 * 1024 * 1024`) across all streams in `extractTextFromPdfBuffer`, and throw a loud descriptive error if exceeded (instead of silently falling into `catch`).
  - **What must not change:** Normal `/FlateDecode` PDF text extraction verified in `tests/slice2a-live-synthesis-and-uat.test.ts`.
  - **How it will be checked:** Add a unit test passing a high-ratio compressed PDF stream into `extractTextFromPdfBuffer` and asserting a bounded error is thrown rather than unbounded expansion.

---

#### 4. `P9` — 4x–5x Concurrent Memory Amplification on `100 MB` PDF Uploads & Sync Event-Loop Stall (`src/server/app-server.ts:60-77, 137-149, 266-291`, `src/engine/source-pipeline.ts:177-208`)
- **Evidence (Quoted Code & Pass 3 Reproduction):**
  ```ts
  // src/server/app-server.ts:266-290
  const rawBodyBuf = req.method === "POST"
    ? await readRawBodyBuffer(req, isBinaryPdfUpload ? MAX_PDF_BODY_BYTES : MAX_BODY_BYTES)
    : undefined;
  ...
  const webReq = new Request(`http://${req.headers.host ?? "127.0.0.1"}${reqUrl}`, {
    method: req.method ?? "GET",
    headers: forwardedHeaders,
    body: rawBodyBuf ? new Uint8Array(rawBodyBuf) : undefined,
  });
  ```
  ```ts
  // src/server/app-server.ts:137, 149 & src/engine/source-pipeline.ts:186
  const arrayBuf = await request.arrayBuffer();
  const pdfBuffer = Buffer.from(arrayBuf);
  ...
  const latin = pdfBuffer.toString("latin1");
  ```
  - Pass 3 Verifier output (`7a55dbd3-e5a8-4030-b5b9-6d7cdca5ce88`): `P9_distinct_copies: { rawBytes: 5242880, u8Copied: true, arrayBufCopied: true }`.
- **Why It Matters:** `new Uint8Array(rawBodyBuf)` copies the entire `Buffer` instead of sharing its backing `ArrayBuffer`, `request.arrayBuffer()` copies it again, and `pdfBuffer.toString("latin1")` allocates another full copy—peaking at ~400–500 MB live RAM per 100 MB PDF upload (OOM crash on 512 MB containers or concurrent uploads) while blocking the event loop on synchronous inflation/regex scanning.
- **Fix Plan:**
  - **What changes:** In `createWorkspaceHttpServer`, pass a zero-copy view (`new Uint8Array(rawBodyBuf.buffer, rawBodyBuf.byteOffset, rawBodyBuf.byteLength)`) or bypass `Request` re-buffering by passing the raw `Buffer` directly to a dedicated PDF handler; in `extractTextFromPdfBuffer`, scan `stream`/`endstream` boundaries directly on `pdfBuffer` via `Buffer.indexOf` (eliminating `pdfBuffer.toString("latin1")`) and use async `zlib.inflate` (promisified) with `maxOutputLength` (`X8`).
  - **What must not change:** `POST /api/workspace/upload-source` HTTP status codes, headers, and extracted chunk text.
  - **How it will be checked:** Verify zero-copy buffer handling and async bounded PDF parsing with an automated test in `tests/slice2a-live-synthesis-and-uat.test.ts`.

---

#### 5. `C13` — Multi-User `sources.id` Primary Key Collision (`src/engine/source-pipeline.ts:401-459`)
- **Evidence (Quoted Code & Pass 3 Reproduction):**
  ```ts
  // src/engine/source-pipeline.ts:424-436
  let sourceId =
    existing?.id ??
    input.sourceId ??
    `SRC-UP-${contentHash.slice(0, 8).toUpperCase()}`;

  if (!existing && input.sourceId) {
    const idCollision = this.store.db
      .prepare(`SELECT id FROM sources WHERE id = ?`)
      .get(input.sourceId) as { id: string } | undefined;
    if (idCollision) {
      sourceId = `${input.sourceId}-${contentHash.slice(0, 6).toUpperCase()}`;
    }
  }
  ```
  - Pass 3 Verifier output (`7a55dbd3-e5a8-4030-b5b9-6d7cdca5ce88`): `C13_upload_u2: UNIQUE constraint failed: sources.id` and `C13_discover_u3: UNIQUE constraint failed: sources.id`.
- **Why It Matters:** Because `existing` filters by `user_id = ?`, User 2 uploading the same text/PDF or discovering the same Tavily result computes the identical `SRC-UP-<hash8>` and crashes with `UNIQUE constraint failed: sources.id`. Even with `input.sourceId`, User 3 collides on the single `-<hash6>` suffix during `discoverPrimarySourcesForDomain`.
- **Fix Plan:**
  - **What changes:** Always check `SELECT id FROM sources WHERE id = ?` whenever `!existing` (whether or not `input.sourceId` was passed), and derive a user-scoped or unique collision suffix (e.g., incorporating a short hash of `userId` plus counter fallback) guaranteed not to exist in `sources`.
  - **What must not change:** Same-user SHA-256 deduplication (`deduplicatedExisting: true`) and existing seeded/single-user source IDs.
  - **How it will be checked:** Add a multi-user test verifying Users 1, 2, and 3 can all upload the exact same document/PDF and run `discoverPrimarySourcesForDomain` without PK collisions.

---

#### 6. `C14` — Multi-User `learning_goals.id` Primary Key Collisions (`src/server/workspace-service.ts:263-269, 1004-1031`, `src/engine/goal-orchestrator.ts:467-484`, `src/ui/workspace-renderer.ts:1133-1134, 1934-1940`)
- **Evidence (Quoted Code & Pass 3 Reproduction):**
  ```ts
  // src/server/workspace-service.ts:1004-1016
  const newGoalId = params?.newGoalId ?? "GOAL-DOC-PR-02";
  const existing = this.store.db
    .prepare(`SELECT id FROM learning_goals WHERE id = ? AND user_id = ?`)
    .get(newGoalId, activeUserId) as { id: string } | undefined;
  ...
  const reuseSummary = this.router.createRelatedGoalWithKnowledgeReuse({ userId: activeUserId, newGoalId, ... });
  ```
  - Pass 3 Verifier output (`7a55dbd3-e5a8-4030-b5b9-6d7cdca5ce88`): `C14_related_u2: UNIQUE constraint failed: learning_goals.id`, `C14_template_u2: UNIQUE constraint failed: learning_goals.id`, `C14_preclaimed_u99: UNIQUE constraint failed: learning_goals.id`.
- **Why It Matters:** `learning_goals.id` is a global primary key. User 2 clicking `+ Create Related Goal` or `+ Goal` (which defaults to `GOAL-PYTHON-CLI-01`) crashes with `UNIQUE constraint failed: learning_goals.id`, and any user can permanently DoS `USR-UAT-99`'s workspace provisioning by pre-creating `GOAL-GIT-USR-UAT-99`.
- **Fix Plan:**
  - **What changes:** Add a helper in `WorkspaceService` that detects when a requested/default `goalId` is already owned by a *different* user and either namespaces default goal IDs per non-primary user (`GOAL-DOC-PR-02-${activeUserId}`, unique starter ID in `ensureUserWorkspace`) or auto-suffixes colliding custom goal IDs cleanly while returning a clear conflict error if an explicit collision cannot be resolved.
  - **What must not change:** Existing single-user `GOAL-DOC-PR-02` and `GOAL-PYTHON-CLI-01` behavior for `USR-PRIMARY-01` (`tests/slice1a2-workspace-ui.test.ts`, `tests/slice1b-ingestion-and-voice.test.ts`).
  - **How it will be checked:** Add multi-user tests creating related goals, template goals, and pre-claimed starter IDs across two users without SQLite PK crashes.

---

#### 7. `C15` — Case-Variant `userId` Crashes `ensureUserRecord` with `UNIQUE constraint failed: users.email` (`src/server/auth.ts:17, 194-227`)
- **Evidence (Quoted Code & Pass 3 Reproduction):**
  ```ts
  // src/server/auth.ts:200-224
  const existing = store.db.prepare(`SELECT id FROM users WHERE id = ?`).get(userId) as { id: string } | undefined;
  if (existing) { return { created: false }; }
  ...
  store.db
    .prepare(`INSERT INTO users (id, email, ...) VALUES (?, ?, NULL, '', ?, ?)`)
    .run(userId, `${userId.toLowerCase()}@uat.learningtool.local`, authProvider, nowIso);
  ```
  - Pass 3 Verifier output (`7a55dbd3-e5a8-4030-b5b9-6d7cdca5ce88`): `C15_case_variant: UNIQUE constraint failed: users.email`.
- **Why It Matters:** `USER_ID_REGEX` allows mixed case, SQLite `id = ?` is case-sensitive, and `email` is lowercased and `UNIQUE`. Any request using `usr-uat-02` after `USR-UAT-02` exists crashes with HTTP 500.
- **Fix Plan:**
  - **What changes:** Check `SELECT id FROM users WHERE id = ? OR LOWER(email) = LOWER(?)` or include a deterministic case-preserving hash suffix in the generated synthetic email (or canonicalize `local_uat` IDs consistently) so distinct valid `userId`s never collide on `users.email`.
  - **What must not change:** Valid `USR-UAT-01` / `USR-UAT-02` isolation and the `<=100` UAT cap.
  - **How it will be checked:** Add a test provisioning `USR-UAT-02` followed by `usr-uat-02` without HTTP 500.

---

#### 8. `C16` — Unhandled `URIError` in Cookie/Path Decoding & `TypeError` in `verifyHs256Jwt` (`src/server/auth.ts:36-52, 91-120`, `src/server/app-server.ts:109, 128`)
- **Evidence (Quoted Code & Pass 3 Reproduction):**
  ```ts
  // src/server/auth.ts:44-48 & 93-99
  if (k) { out[k] = decodeURIComponent(v); }
  ...
  header = JSON.parse(base64UrlDecode(headerB64).toString("utf8")) as { alg?: string };
  payload = JSON.parse(base64UrlDecode(payloadB64).toString("utf8")) as Record<string, unknown>;
  if (header.alg !== "HS256") {
  ```
  - Pass 3 Verifier output (`7a55dbd3-e5a8-4030-b5b9-6d7cdca5ce88`): `C16_cookie_err: URIError: URI malformed | http: 500`, `C16_url_http: 500 {"error":"URI malformed"}`, `C16_jwt_null_err: TypeError: Cannot read properties of null (reading 'alg') | http: 500`.
- **Why It Matters:** Any browser sending an unrelated localhost cookie containing a literal `%` breaks every route with HTTP 500; malformed URL paths return 500 instead of 400; and a crafted JWT with `null` JSON segments throws an unhandled `TypeError` (500 instead of 401 `AuthError`, and completely uncaught in Next.js `route.ts`).
- **Fix Plan:**
  - **What changes:** Wrap `decodeURIComponent(v)` in `parseCookieHeader` with a `try/catch` (keeping raw `v` on malformed non-`lt_user` cookies), wrap `decodeURIComponent` in `app-server.ts:109, 128` returning HTTP 400 on `URIError`, and validate `header && typeof header === "object" && !Array.isArray(header)` and `payload && typeof payload === "object" && !Array.isArray(payload)` in `verifyHs256Jwt` (throwing `AuthError(401)` otherwise).
  - **What must not change:** Valid cookie parsing, valid URL routing, and valid HS256 JWT verification.
  - **How it will be checked:** Add tests for `Cookie: foo=%E0%A4%A`, `GET /api/workspace/%ZZ`, and `Authorization: Bearer bnVsbA.bnVsbA.sig` asserting clean 200/400/401 responses instead of 500/`TypeError`.

---

#### 9. `C17` — Unvalidated or 2-Node Cyclic Gemini Synthesis Output Crashes `GoalOrchestrator` (`src/lib/llm/gemini-provider.ts:569-586`, `src/engine/goal-orchestrator.ts:380-425, 456, 598`)
- **Evidence (Quoted Code & Pass 3 Reproduction):**
  ```ts
  // src/engine/goal-orchestrator.ts:400-409
  const sanitizedCapabilities: ProposedCapabilitySpec[] = synthesized.capabilities.map((cap) => {
    const validBlocking = cap.blockingConceptIds.filter((cid) => validConceptIds.has(cid));
  ```
  - Pass 3 Verifier output (`7a55dbd3-e5a8-4030-b5b9-6d7cdca5ce88`): `C18_missing_blockingConceptIds: TypeError: Cannot read properties of undefined (reading 'filter')` and `C18_2node_concept_cycle: Error: Cyclic dependency detected in graph: CON-X1 -> CON-X2 -> CON-X1` (both even with `fallbackToDeterministic: true`). *(Note: Pass 3 refuted the earlier `generateSocraticTurn` sub-claim — `gemini-provider.ts:328-338` already falls back cleanly.)*
- **Why It Matters:** `sanitizeDependencyEdges` only strips self-loops, unknown IDs, and duplicates; a live Gemini response containing a 2-node cycle or omitting `blockingConceptIds` bypasses `GeminiLLMProvider`'s `try/catch` fallback and crashes goal creation with HTTP 500.
- **Fix Plan:**
  - **What changes:** Validate synthesized concept/capability item shapes inside `GeminiLLMProvider.synthesizeGoalCurriculum` (so malformed LLM output triggers `fallbackToDeterministic`), guard `Array.isArray(cap.blockingConceptIds)` in `GoalOrchestrator`, and upgrade `sanitizeDependencyEdges` (or add a cycle-breaking pass in `synthesizeAndCreateGoal`) to drop back-edges that would introduce a cycle before `detectCycles`, with a fallback to `DeterministicRubricProvider` if `conductGoalCreationInterview` fails on live synthesis output.
  - **What must not change:** Strict `detectCycles()` rejection on explicit manual/template DAG calls (`tests/slice1b-ingestion-and-voice.test.ts`).
  - **How it will be checked:** Add tests feeding a missing-`blockingConceptIds` mock Gemini response and a 2-node cyclic mock Gemini response into `synthesizeAndCreateGoal` and asserting clean acyclic goal creation.

---

#### 10. `X11` — Next.js App Router Auth Bypass & Boundary Drift (`src/app/workspace/[goalId]/page.tsx:16-24`, `src/app/api/workspace/[action]/route.ts:227-293`)
- **Evidence (Quoted Code & Pass 3 Reproduction):**
  ```ts
  // src/app/workspace/[goalId]/page.tsx:16-18
  export default async function WorkspaceGoalPage(props: WorkspacePageProps) {
    const { viewModel, html } = await resolveWorkspacePage(props);
  ```
  ```ts
  // src/app/api/workspace/[action]/route.ts:231-254
  const resolvedUser = resolveRequestUser(request);
  ...
  const { status, payload } = await dispatchWorkspaceAction(
    action, body, getSharedWorkspaceService(),
    { userId: resolvedUser.userId, authMode: resolvedUser.authMode }
  );
  ```
  - Pass 3 Verifier output (`7a55dbd3-e5a8-4030-b5b9-6d7cdca5ce88`): `X11_nextjs: { pageReturnedUserIdUnderSupabaseJwt: 'USR-PRIMARY-01', routeGetUnauthThrewUnhandled: 'AuthError(401)...', jwtUserSavedAuthProvider: { id: 'JWT-USER-01', auth_provider: 'local_uat' }, routePostPdfStatus: 400 }`.
- **Why It Matters:** When deployed through the Next.js App Router entry points, `page.tsx` bypasses `AUTH_MODE=supabase_jwt` and serves `USR-PRIMARY-01`'s workspace to unauthenticated callers; `route.ts` lacks `MAX_BODY_BYTES` (regressing `X4`), lacks `try/catch` around `AuthError`, omits `ensureUserWorkspace(userId, authProvider)` (locking out `supabase_jwt` users at the 100-user `local_uat` cap), and rejects binary PDF uploads.
- **Fix Plan:**
  - **What changes:** Route `POST`/`GET` in `src/app/api/workspace/[action]/route.ts` through the same shared auth, `ensureUserWorkspace(..., authProvider)`, `MAX_BODY_BYTES`, binary PDF, and `AuthError` handling used in `app-server.ts` (extracting a shared helper rather than duplicating), and require an explicit authenticated request/session context in `WorkspaceGoalPage` / `resolveWorkspacePage` when `AUTH_MODE=supabase_jwt`.
  - **What must not change:** Existing `handleWorkspaceHttpRequest` and `dispatchWorkspaceAction` signatures and test behavior.
  - **How it will be checked:** Add tests calling `route.ts` `GET`/`POST` and `WorkspaceGoalPage` under `AUTH_MODE=supabase_jwt` verifying 401 handling, `auth_provider='supabase_jwt'`, body-size enforcement, and PDF upload parity.

---

#### 11. `X12` — Supabase `SECURITY DEFINER` RPC Bypasses RLS & 6 Tenant Tables Lack RLS (`scripts/export_supabase_migration.ts:54-66, 158-242`, `data/supabase_migration_v1.sql:371-383, 475-559`)
- **Evidence (Quoted Code & Pass 3 Reproduction):**
  ```sql
  -- data/supabase_migration_v1.sql:475-505, 559
  CREATE OR REPLACE FUNCTION record_turn_and_recompute_route(
    p_observation_id TEXT, p_user_id TEXT, p_goal_id TEXT, ...
  ) RETURNS INTEGER AS $$
  ...
  $$ LANGUAGE plpgsql SECURITY DEFINER;
  ```
  - Pass 3 Verifier output (`7a55dbd3-e5a8-4030-b5b9-6d7cdca5ce88`): `X12_tables_without_RLS: ['concepts', 'concept_dependencies', 'capability_dependencies', 'capability_concepts', 'goal_concepts', 'demonstration_criteria', 'source_sets', 'source_set_members', 'product_decision_log']` and `X12_rpc_checks: { isSecurityDefiner: true, hasAuthUidCheck: false, hasSetSearchPath: false, hasRevokePublicOrAnon: false }`.
- **Why It Matters:** When exported to Supabase/PostgREST (`Slice 2B`), any authenticated or anonymous caller invoking `rpc('record_turn_and_recompute_route', { p_user_id: '<victim>', ... })` executes with definer privileges, bypassing RLS completely to inject fake evidence observations and overwrite another learner's competency/syllabus route; meanwhile 6 tenant-linked tables (`source_sets`, `source_set_members`, `goal_concepts`, `demonstration_criteria`, `capability_dependencies`, `capability_concepts`) are exposed without RLS.
- **Fix Plan:**
  - **What changes:** In `scripts/export_supabase_migration.ts` (and re-export `data/supabase_migration_v1.sql`), add `IF auth.uid() IS NULL OR auth.uid()::text <> p_user_id THEN RAISE EXCEPTION 'Forbidden: caller does not match p_user_id'; END IF;` plus goal ownership verification, add `SET search_path = public, pg_temp`, add `REVOKE ALL ON FUNCTION record_turn_and_recompute_route(...) FROM PUBLIC, anon; GRANT EXECUTE ... TO authenticated;`, and enable RLS + owner policies on `source_sets`, `source_set_members`, `goal_concepts`, `demonstration_criteria`, `capability_dependencies`, and `capability_concepts`.
  - **What must not change:** Existing migration SQL assertions in `tests/slice1c-gemini-and-supabase.test.ts`.
  - **How it will be checked:** Run `npm run export:supabase` and add SQL assertions in `tests/slice1c-gemini-and-supabase.test.ts` verifying `auth.uid()::text <> p_user_id`, `SET search_path`, `REVOKE ALL`, and `ENABLE ROW LEVEL SECURITY` on all 6 tables.

---

### Pass 3 Verbatim Refutation Output (`7a55dbd3-e5a8-4030-b5b9-6d7cdca5ce88`)

```text
# Batch 1 — C13, C14, C15, C16, C17 (originally C18)
C13_upload_u2: UNIQUE constraint failed: sources.id
C13_discover_u3: UNIQUE constraint failed: sources.id
C14_related_u2: UNIQUE constraint failed: learning_goals.id
C14_template_u2: UNIQUE constraint failed: learning_goals.id
C14_preclaimed_u99: UNIQUE constraint failed: learning_goals.id
C15_case_variant: UNIQUE constraint failed: users.email
C16_cookie_err: URIError: URI malformed | http: 500 {"error":"URI malformed"}
C16_url_http: 500 {"error":"URI malformed"}
C16_jwt_null_err: TypeError: Cannot read properties of null (reading 'alg') | http: 500 {"error":"Cannot read properties of null (reading 'alg')"}
C18_missing_blockingConceptIds: TypeError: Cannot read properties of undefined (reading 'filter')
C18_2node_cycle: Error: FOREIGN KEY constraint failed
C18_socratic_missing_tutorMessage: FALLBACK_OK(len=102)

# Batch 2 — C17 (2-node cycle), P9, P10, X8, X9, X10, X11
C18_2node_concept_cycle: Error: Cyclic dependency detected in graph: CON-X1 -> CON-X2 -> CON-X1
P9_distinct_copies: { rawBytes: 5242880, u8Copied: true, arrayBufCopied: true }
P10_metrics: { seededPct: '33.8%', loadedFullBytes: 244388, loadedChunksBytes: 231171, loadedPct: '94.6%', ssrHtmlBytes: 572130, phraseOccurrencesInSsrHtml: 16003 }
X8_zlib_amplification: { pdfInputBytes: 1121, extractedTextBytes: 1048576, ratio: '935x' }
X9_idor: { attackerReadVictimSecret: true, victimStillSeesAfterAttackerReject: false }
X10_idor: { turnLeakedSecretText: true, turnLeakedCitationTitle: true, victimActMutatedTo: { current_assistance_level: 'solution_revealed', status: 'started' }, noteLeakedSourceTitle: 'Victim Secret Manual' }
X11_nextjs: { pageReturnedUserIdUnderSupabaseJwt: 'USR-PRIMARY-01', routeGetUnauthThrewUnhandled: 'AuthError(401): Authentication required: provide Authorization: Bearer <jwt> when AUTH_MODE=supabase_jwt.', routeGetJwtStatus: 200, jwtUserSavedAuthProvider: { id: 'JWT-USER-01', auth_provider: 'local_uat' }, routePostPdfStatus: 400, routePostPdfBody: '{"error":"Invalid JSON request body."}' }

# Batch 3 — X12
X12_tables_without_RLS: [ 'concepts', 'concept_dependencies', 'capability_dependencies', 'capability_concepts', 'goal_concepts', 'demonstration_criteria', 'source_sets', 'source_set_members', 'product_decision_log' ]
X12_rpc_checks: { isSecurityDefiner: true, hasAuthUidCheck: false, hasSetSearchPath: false, hasRevokePublicOrAnon: false }
```

***"11 High, 18 Medium, 5 Low — start with X9."***

---

## Prior V1 Audit Pass (`v01`/`v02` — Closed: 27 Fixed, 6 Skipped)

### V1 Summary (Historical)
- **Overall state:** All 16 automated tests across 4 suites pass (`713.62ms`), all SQL queries use parameterized prepared statements (zero SQL injection), and zero secrets exist in source, but cross-goal provisioning, non-Git Source Set routing, and client-side DOM rendering contain fixable multi-goal and security bugs.
- **Biggest risk:** Client-side DOM updates in `src/ui/workspace-renderer.ts:1047-1187` (`X1`) concatenate unescaped learner/tutor/note text into `.innerHTML` (enabling DOM/Stored XSS and stripping `<branch>` CLI placeholders), and `SyllabusRouter.createRelatedGoalWithKnowledgeReuse` (`src/engine/syllabus-router.ts:461-539`, `C1`) omits `learning_engagement_state` initialization, crashing `updateEngagementAndPace` with `TypeError`.
- **Recommended first fix:** Start with `C1` (`src/engine/syllabus-router.ts:327-340, 461-539`) and `X1` (`src/ui/workspace-renderer.ts:1047-1187`), both of which are self-contained (`Low` change risk) and eliminate immediate runtime crash and XSS vectors.

---

### Coverage
- **Read fully (`16 of 16` files under `src/`, `100%` line coverage):**
  1. [schema.sql](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/db/schema.sql#L1-L334) (`1–334 of 334`)
  2. [store.ts](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/db/store.ts#L1-L174) (`1–174 of 174`)
  3. [seed-git-goal.ts](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/db/seed-git-goal.ts#L1-L522) (`1–522 of 522`)
  4. [provider.ts](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/lib/llm/provider.ts#L1-L291) (`1–291 of 291`)
  5. [gemini-provider.ts](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/lib/llm/gemini-provider.ts#L1-L361) (`1–361 of 361`)
  6. [competency.ts](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/engine/competency.ts#L1-L579) (`1–579 of 579`)
  7. [syllabus-router.ts](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/engine/syllabus-router.ts#L1-L573) (`1–573 of 573`)
  8. [socratic-tutor.ts](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/engine/socratic-tutor.ts#L1-L496) (`1–496 of 496`)
  9. [goal-orchestrator.ts](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/engine/goal-orchestrator.ts#L1-L621) (`1–621 of 621`)
  10. [source-pipeline.ts](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/engine/source-pipeline.ts#L1-L389) (`1–389 of 389`)
  11. [workspace-service.ts](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/server/workspace-service.ts#L1-L1086) (`1–1086 of 1086`)
  12. [app-server.ts](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/server/app-server.ts#L1-L168) (`1–168 of 168`)
  13. [workspace-renderer.ts](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/ui/workspace-renderer.ts#L1-L1491) (`1–1491 of 1491`)
  14. [route.ts](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/app/api/workspace/[action]/route.ts#L1-L226) (`1–226 of 226`)
  15. [page-controller.ts](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/app/workspace/[goalId]/page-controller.ts#L1-L37) (`1–37 of 37`)
  16. [page.tsx](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/app/workspace/[goalId]/page.tsx#L1-L25) (`1–25 of 25`)
- **Additional project files read completely:** [package.json](file:///c:/Users/jjudg/.gemini/projects/learningtool/package.json#L1-L13), [.gitignore](file:///c:/Users/jjudg/.gemini/projects/learningtool/.gitignore#L1-L23), [.env.example](file:///c:/Users/jjudg/.gemini/projects/learningtool/.env.example#L1-L16), [backlog.md](file:///c:/Users/jjudg/.gemini/projects/learningtool/backlog.md#L1-L10), [learningtool_handoff.md](file:///c:/Users/jjudg/.gemini/projects/learningtool/docs/learningtool_handoff.md#L1-L36), [learningtool_artifacts_index.md](file:///c:/Users/jjudg/.gemini/projects/learningtool/docs/learningtool_artifacts_index.md#L1-L46), [export_supabase_migration.ts](file:///c:/Users/jjudg/.gemini/projects/learningtool/scripts/export_supabase_migration.ts#L1-L273).
- **Skimmed / Skipped:** None (`0` files skimmed or skipped).
- **Component & Data-Flow Map (Pass 1):**
  - **Entry Points:** Standalone Node 24 HTTP server ([app-server.ts](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/server/app-server.ts)) and Next.js App Router dynamic routes ([page.tsx](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/app/workspace/[goalId]/page.tsx), [page-controller.ts](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/app/workspace/[goalId]/page-controller.ts), [route.ts](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/app/api/workspace/[action]/route.ts)).
  - **Application Facade:** [WorkspaceService](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/server/workspace-service.ts) coordinates [LearningStore](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/db/store.ts), [CompetencyEngine](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/engine/competency.ts), [SyllabusRouter](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/engine/syllabus-router.ts), [SocraticTutorEngine](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/engine/socratic-tutor.ts), [GoalOrchestrator](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/engine/goal-orchestrator.ts), [SourceAcquisitionPipeline](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/engine/source-pipeline.ts), and [GeminiLLMProvider](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/lib/llm/gemini-provider.ts) / [DeterministicRubricProvider](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/lib/llm/provider.ts).
  - **Data Flow:** HTTP `Request` → `handleWorkspaceHttpRequest` → `resolveWorkspacePage` (GET) or `dispatchWorkspaceAction` (POST) → `WorkspaceService` → domain engines + `LearningStore` (`node:sqlite` `DatabaseSync` backed by `data/learningtool.db` or `:memory:`) → JSON `Response` or SSR HTML via [renderWorkspaceHtml](file:///c:/Users/jjudg/.gemini/projects/learningtool/src/ui/workspace-renderer.ts).
- **Test Command & Summary Result:**
  - `npm test` → `ℹ tests 16, ℹ suites 4, ℹ pass 16, ℹ fail 0, ℹ duration_ms 713.6196` (exit code `0`).
- **Parallel Subagent & Refutation Audit Trail:**
  - `crash` lens subagent: [conversation d0a0ce47-2ec4-4f1f-851c-46aeac3c6b4b](conversation://d0a0ce47-2ec4-4f1f-851c-46aeac3c6b4b)
  - `perf` lens subagent: [conversation d69b1fd3-4bd2-480b-ae08-47771525c8fc](conversation://d69b1fd3-4bd2-480b-ae08-47771525c8fc)
  - `structure` lens subagent: [conversation bad6f02a-22b0-4d72-bda1-8f3482495f26](conversation://bad6f02a-22b0-4d72-bda1-8f3482495f26)
  - `security` lens subagent: [conversation 3a0ac915-9a68-4767-9899-92d506faae31](conversation://3a0ac915-9a68-4767-9899-92d506faae31)
  - Pass 3 Refutation Verifier subagent: [conversation 16bcd5fb-4e9b-4ea9-84e9-43d69dc83cf9](conversation://16bcd5fb-4e9b-4ea9-84e9-43d69dc83cf9)

---

### Findings

| ID | Lens | Severity | Finding | Evidence | Risk if changed | Status |
|:---|:---|:---|:---|:---|:---|:---|
| **C1** | `crash` | **High** | `createRelatedGoalWithKnowledgeReuse` omits `learning_engagement_state` initialization, crashing `updateEngagementAndPace` with `TypeError` on `cur.days_since_last_session` | `src/engine/syllabus-router.ts:327-340`, `src/engine/syllabus-router.ts:461-539` | Low | Fixed (`811cb04`) |
| **C2** | `crash` | **High** | `createWorkspaceHttpServer` calls `readJsonBody(req)` outside `try/catch`, crashing the server on malformed JSON `POST` payloads | `src/server/app-server.ts:52-62`, `src/server/app-server.ts:117-128`, `src/app/api/workspace/[action]/route.ts:200-225` | Low | Fixed (`54f56a4`) |
| **C3** | `crash` | **High** | Unguarded `.get(...)` row dereferences (`actRow`, `critRow`, `userRow`, `goalRow`, `row`) throw `TypeError` on missing or mismatched IDs | `src/engine/socratic-tutor.ts:221-240`, `src/engine/syllabus-router.ts:256-263`, `src/engine/syllabus-router.ts:541-558` | Low | Fixed (`32ddf8d`) |
| **C4** | `crash` | **High** | `submitLearnerTurn` commits 4 separate DB updates before `await this.llm.generateSocraticTurn(...)`, leaving partial state committed if the LLM call throws | `src/engine/socratic-tutor.ts:246-425` | Medium | Fixed (`ddf50ac`) |
| **C5** | `crash` | **High** | `WorkspaceService` hardcodes `this.seeded.sourceSetId` (`"SSET-GIT-CORE"`) when starting activities/turns and `getWorkspaceState` returns chunks across all goals | `src/server/workspace-service.ts:433-452`, `src/server/workspace-service.ts:636-678`, `src/server/workspace-service.ts:739`, `src/server/workspace-service.ts:804` | Low | Fixed (`0798fdd`, `2f76aa4`) |
| **S3** | `structure` | **High** | `capability_dependencies` table is written on goal seed/creation but never read by `recalculateRoute` or `recomputeCapabilityState`, producing false `prerequisiteReady = true` output | `src/db/schema.sql:91-99`, `src/engine/syllabus-router.ts:120-152`, `src/engine/competency.ts:355-434` | Low | Fixed (`fd511d1`) |
| **X1** | `security` | **High** | Client-side DOM updates concatenate unescaped `utterance`, `tutorMessage`, `selectionText`, `learnerComment`, `evaluatorRationale`, and `driftAlertMessage` into `.innerHTML` (DOM/Stored XSS & stripped `<branch>` tags) | `src/ui/workspace-renderer.ts:1047-1066`, `src/ui/workspace-renderer.ts:1105-1187` | Low | Fixed (`6882c11`) |
| **X2** | `security` | **High** | `ingestDirectUpload` accepts `javascript:`/`data:` URL schemes in `canonicalUrl` (rendered into `<a href>`) and checks `google.com/search` case-sensitively | `src/engine/source-pipeline.ts:136-145`, `src/ui/workspace-renderer.ts:182-188` | Low | Fixed (`b5ab2c5`) |
| **X3** | `security` | **High** | State-mutating API actions (`rollback`, `turn`, `related-goal`, `snapshot`, `deep-dive`) execute on `GET` requests without requiring `POST` | `src/server/app-server.ts:88-99`, `src/app/api/workspace/[action]/route.ts:213-225` | Medium | Fixed (`e14c83f`) |
| **C6** | `crash` | **Medium** | Static `#interview-goal-id` default (`GOAL-PYTHON-CLI-01`), non-goal-scoped template capability IDs, and un-scoped `demonstration_criteria` lookup collide when provisioning multiple goals | `src/engine/goal-orchestrator.ts:484-491`, `src/server/workspace-service.ts:301-310`, `src/ui/workspace-renderer.ts:728-739` | Low | Fixed (`7de6145`) |
| **C7** | `crash` | **Medium** | Clicking `#btn-rollback-snapshot` when `snapshots` is empty sends `snapshotVersion: 1` and throws HTTP 500 | `src/ui/workspace-renderer.ts:1369-1379`, `src/engine/competency.ts:537-548` | Low | Fixed (`e1205b4`) |
| **C8** | `crash` | **Medium** | `LearningStore.transaction` increments `transactionDepth++` before `this.db.exec("BEGIN IMMEDIATE;")` outside `try/finally` | `src/db/store.ts:111-130` | Low | Fixed (`ed1a8d8`) |
| **C9** | `crash` | **Medium** | `GeminiLLMProvider` omits `AbortSignal.timeout(...)` on `fetchFn` and does not runtime-validate `observationStatus` or `blockingPrerequisiteConceptId` against DB | `src/lib/llm/gemini-provider.ts:218-265`, `src/lib/llm/gemini-provider.ts:278-350` | Low | Fixed (`c95a0c2`) |
| **C10** | `crash` | **Medium** | `ingestDirectUpload` drops `conflictNote` while Tier 3 sources are `pending_learner` and checks uniqueness only on `content_hash` | `src/engine/source-pipeline.ts:178-218`, `src/engine/source-pipeline.ts:288-308` | Low | Fixed (`a2a7631`) |
| **P1** | `perf` | **Medium** | Missing secondary `CREATE INDEX` statements on foreign keys (`evidence_observations`, `activity_events`, `source_chunks`, `route_revisions`) (`suspected`) | `src/db/schema.sql:50-56`, `src/db/schema.sql:157-238`, `src/db/schema.sql:302-323` | Low | Fixed (`caea64c`) |
| **P2** | `perf` | **Medium** | `3N + 3M` N+1 synchronous SQLite queries in `WorkspaceService.getWorkspaceState` (`suspected`) | `src/server/workspace-service.ts:286-394` | Medium | Skipped — unmeasured `suspected` micro-optimization (`<2 ms` at `<=15` concurrent users; rewriting multi-table joins carries regression risk) |
| **P3** | `perf` | **Medium** | Nested N+1 query loops in `SyllabusRouter.recalculateRoute` and `CompetencyEngine.recomputeCapabilityState` (`suspected`) | `src/engine/syllabus-router.ts:120-180`, `src/engine/competency.ts:371-374` | Low | Skipped — unmeasured `suspected` micro-optimization (`<2 ms` at `<=15` concurrent users; no reproducible latency failure) |
| **P4** | `perf` | **Medium** | Statement re-preparation inside loop and unconditional row `UPDATE` in `recomputePrerequisiteAnomalies` (`suspected`) | `src/engine/competency.ts:338-347` | Low | Fixed (`a021d44`) |
| **P5** | `perf` | **Medium** | Repeated full-table reads and array copying in `addConceptDependency` / `detectCycles` (`suspected`) | `src/db/store.ts:69-84`, `src/db/store.ts:132-172` | Low | Fixed (`be396a1`) |
| **P6** | `perf` | **Medium** | Uncached synchronous `fs.readFileSync` in `LearningStore` and `seedGitLearningEnvironment` even when user already exists (`suspected`) | `src/db/store.ts:97-103`, `src/db/seed-git-goal.ts:19-35` | Low | Fixed (`c668193`) |
| **P7** | `perf` | **Medium** | Unbounded `activity_events` / `evidence_observations` scan in `buildSessionResumeBriefing` and redundant `window.location.reload()` after state-returning `POST` calls (`suspected`) | `src/engine/syllabus-router.ts:406-425`, `src/ui/workspace-renderer.ts:1445-1485` | Medium | Skipped — unmeasured `suspected` micro-optimization; replacing `window.location.reload()` requires new client-side DOM rerender handlers |
| **S1** | `structure` | **Medium** | Duplicated goal provisioning and cross-goal `Concept Graph` reuse logic between `SyllabusRouter` and `GoalOrchestrator` | `src/engine/syllabus-router.ts:461-539`, `src/engine/goal-orchestrator.ts:333-476` | Medium | Skipped — architectural consolidation between `SyllabusRouter` and `GoalOrchestrator` alters public method contracts |
| **S2** | `structure` | **Medium** | Hardcoded Git fixture IDs (`CRIT-CAP-REMOTE-PR`, `CON-COMMITS`, `GOAL-GIT-PR-01`) inside `SocraticTutorEngine` and `app-server.ts` | `src/engine/socratic-tutor.ts:131`, `src/engine/socratic-tutor.ts:179`, `src/engine/socratic-tutor.ts:332-358`, `src/server/app-server.ts:75` | Medium | Skipped — Phase 0 Git fixture hooks in `SocraticTutorEngine` are required by `RUN-03`/`RUN-05` regression tests |
| **S4** | `structure` | **Medium** | Broken exported type name `type SeededEnvironment` (actual exported interface in `seed-git-goal.ts` is `SeededGitEnvironment`) | `src/server/workspace-service.ts:8`, `src/server/workspace-service.ts:180`, `src/db/seed-git-goal.ts:12` | Low | Fixed (`0aec1a1`) |
| **X4** | `security` | **Medium** | Unbounded HTTP request body buffering in `readJsonBody` enables memory exhaustion DoS | `src/server/app-server.ts:52-62` | Low | Fixed (`bd9d44b`) |
| **X5** | `security` | **Medium** | `GEMINI_API_KEY` transmitted in URL query string (`?key=...`) instead of `x-goog-api-key` HTTP header | `src/lib/llm/gemini-provider.ts:215`, `src/lib/llm/gemini-provider.ts:275` | Low | Fixed (`dd645e6`) |
| **X6** | `security` | **Medium** | Unescaped `userDomainBackground` interpolated into `systemInstruction` and unvalidated `trustTier` cast in `upload-source` | `src/lib/llm/gemini-provider.ts:78`, `src/app/api/workspace/[action]/route.ts:168` | Low | Fixed (`8b3a3e2`) |
| **C11** | `crash` | **Low** | `WorkspaceService.nextId` sequential counter can collide if caller passes custom `ACT-NNN` / `OBS-NNN` IDs | `src/server/workspace-service.ts:203-217` | Low | Fixed (`992d02a`) |
| **C12** | `crash` | **Low** | Client-side `.anomaly-badge` not removed when `prerequisiteAnomalyFlag` clears in `renderFromWorkspace` and missing `try/catch` around client `postJson` calls | `src/ui/workspace-renderer.ts:1091-1102`, `src/ui/workspace-renderer.ts:1234-1485` | Low | Fixed (`e582761`) |
| **P8** | `perf` | **Low** | Double JSON parse/serialize in `createWorkspaceHttpServer` (`suspected`) | `src/server/app-server.ts:118-135` | Low | Fixed (`54f56a4`) |
| **S8** | `structure` | **Low** | Unused `product_decision_log` table, unused `SELECT requires_unaided`, and likely dead Next.js stubs (`page.tsx`, `getSharedWorkspaceService`) | `src/db/schema.sql:326-333`, `src/engine/competency.ts:84-85`, `src/app/workspace/[goalId]/page.tsx:16-24`, `src/app/workspace/[goalId]/page-controller.ts:12-17` | Low | Skipped — `product_decision_log` is mandated by Spec §39 and `page.tsx`/`getSharedWorkspaceService` are Next.js App Router entry points |
| **S9** | `structure` | **Low** | Duplicated `CitationMarker` formatting across `DeterministicRubricProvider`, `GeminiLLMProvider`, and `SocraticTutorEngine` | `src/lib/llm/provider.ts:230-241`, `src/lib/llm/gemini-provider.ts:318-330`, `src/engine/socratic-tutor.ts:483-493` | Low | Fixed (`0dde7bb`) |
| **X7** | `security` | **Low** | Raw `err.message` strings returned in HTTP 500 JSON responses | `src/server/app-server.ts:105-111` | Low | Fixed (`ec517fa`) |

---

### Detail — High Severity Only

#### 1. `C1` — `createRelatedGoalWithKnowledgeReuse` Omits `learning_engagement_state` Initialization (`src/engine/syllabus-router.ts:327-340, 461-539`)
- **Evidence (Quoted Code & Command Reproduction):**
  ```ts
  // src/engine/syllabus-router.ts:327-340
  const cur = this.store.db
    .prepare(`SELECT * FROM learning_engagement_state WHERE user_id = ? AND goal_id = ?`)
    .get(params.userId, params.goalId) as {
    planned_sessions: number;
    actual_sessions: number;
    typical_duration_minutes: number;
    consecutive_deferrals: number;
    days_since_last_session: number;
  };

  const daysAway = params.daysSinceLastSession ?? cur.days_since_last_session;
  const deferrals = params.consecutiveDeferrals ?? cur.consecutive_deferrals;
  const duration = params.newPlannedSessionMinutes ?? cur.typical_duration_minutes;
  ```
  - Command run: `node -e "import('./src/server/workspace-service.ts').then(async ({ WorkspaceService }) => { const svc = new WorkspaceService(':memory:'); svc.createWorkspaceRelatedGoal({ newGoalId: 'GOAL-DOC-PR-02' }); svc.updateWorkspacePace({ goalId: 'GOAL-DOC-PR-02', newPlannedSessionMinutes: 15 }); }).catch(e => console.log('VERIFIED_C1:', e.name, e.message))"` → `VERIFIED_C1: TypeError Cannot read properties of undefined (reading 'days_since_last_session')`.
- **Why It Matters:** Creating a related goal (`#btn-create-related-goal`) and then updating session pace or absence (`#btn-simulate-pace-absence`) throws an unhandled `TypeError` (or silently updates 0 rows if all parameters are supplied).
- **Fix Plan:**
  - **What changes:** In `SyllabusRouter.createRelatedGoalWithKnowledgeReuse` (`src/engine/syllabus-router.ts:474-538`), insert an initial `learning_engagement_state` row and `source_sets` row for `params.newGoalId`, and in `updateEngagementAndPace` (`src/engine/syllabus-router.ts:327-340`), guard `cur` with default fallback values (`days_since_last_session: 0`, `consecutive_deferrals: 0`, `typical_duration_minutes: 25`) and use `INSERT ... ON CONFLICT(user_id, goal_id) DO UPDATE`.
  - **What must not change:** Existing return shape of `createRelatedGoalWithKnowledgeReuse` and `updateEngagementAndPace`.
  - **How it will be checked:** Add an assertion in `tests/slice1a2-workspace-ui.test.ts` calling `POST /api/workspace/pace` on `GOAL-DOC-PR-02` right after `POST /api/workspace/related-goal`.

---

#### 2. `C2` — Unhandled `SyntaxError` in `createWorkspaceHttpServer` on Malformed JSON `POST` (`src/server/app-server.ts:52-62, 117-128`)
- **Evidence (Quoted Code):**
  ```ts
  // src/server/app-server.ts:117-128
  return http.createServer(async (req, res) => {
    const rawBody =
      req.method === "POST" ? JSON.stringify(await readJsonBody(req)) : undefined;
    const webReq = new Request(
      `http://${req.headers.host ?? "127.0.0.1"}${req.url ?? "/"}`,
      {
        method: req.method ?? "GET",
        headers: { "Content-Type": "application/json" },
        body: rawBody,
      }
    );
    const webRes = await handleWorkspaceHttpRequest(webReq, service);
  ```
- **Why It Matters:** `await readJsonBody(req)` executes before `handleWorkspaceHttpRequest`'s `try/catch`. A malformed JSON `POST` body throws an unhandled `SyntaxError` rejection in the async HTTP callback, crashing the Node 24 process.
- **Fix Plan:**
  - **What changes:** Wrap the `http.createServer` async listener in `try/catch` (returning HTTP 400 on malformed JSON or oversized payloads) and pass the raw UTF-8 body string directly into `new Request(...)` instead of parsing and re-serializing twice (`P8`), plus guard against `body === null` in `src/app/api/workspace/[action]/route.ts:200-225`.
  - **What must not change:** Valid `POST` and `GET` routing behavior in `handleWorkspaceHttpRequest`.
  - **How it will be checked:** Write a test sending a malformed JSON `POST` request to `handleWorkspaceHttpRequest` / `createWorkspaceHttpServer` and verifying HTTP 400 without an unhandled rejection.

---

#### 3. `C3` — Unguarded `.get(...)` Row Dereferences in `SocraticTutorEngine` and `SyllabusRouter` (`src/engine/socratic-tutor.ts:221-240`, `src/engine/syllabus-router.ts:256-263, 541-558`)
- **Evidence (Quoted Code):**
  ```ts
  // src/engine/socratic-tutor.ts:221-236
  const actRow = this.store.db
    .prepare(`SELECT current_assistance_level, source_set_id FROM activity_events WHERE id = ?`)
    .get(params.activityEventId) as {
    current_assistance_level: AssistanceLevel;
    source_set_id: string;
  };
  const critRow = this.store.db
    .prepare(`SELECT binary_subchecks_json FROM demonstration_criteria WHERE id = ?`)
    .get(params.criterionId) as { binary_subchecks_json: string };
  const userRow = this.store.db
    .prepare(`SELECT domain_background_notes FROM users WHERE id = ?`)
    .get(params.userId) as { domain_background_notes: string };
  const requiredSubchecks = JSON.parse(critRow.binary_subchecks_json) as string[];
  ```
- **Why It Matters:** Calling `submitLearnerTurn`, `recordDeepDiveAndCheckDrift`, or `getRoute` with an unknown or mismatched `activityEventId`, `criterionId`, `userId`, or `goalId` throws an unguarded `TypeError` instead of a descriptive domain error.
- **Fix Plan:**
  - **What changes:** Add explicit `if (!actRow)`, `if (!critRow)`, `if (!userRow)`, `if (!goalRow)`, and `if (!row)` checks throwing descriptive `Error` messages.
  - **What must not change:** Behavior for valid IDs across all 4 test suites.
  - **How it will be checked:** Unit test calling `submitLearnerTurn` with an unknown `criterionId` and verifying a clean domain error message.

---

#### 4. `C4` — Non-Atomic Database Writes Before `await this.llm.generateSocraticTurn` (`src/engine/socratic-tutor.ts:246-425`)
- **Evidence (Quoted Code):**
  ```ts
  // src/engine/socratic-tutor.ts:308-424
  const competencyState = this.competencyEngine.recordObservationAndDeriveState({ ... });
  ...
  const syllabusRoute = this.syllabusRouter.recalculateRoute({ ... });
  if (evaluation.observationStatus === "demonstrated" && effectiveAssistance === "unaided") {
    this.store.db
      .prepare(`UPDATE activity_events SET status = 'completed', ended_at = ? WHERE id = ?`)
      .run(params.nowIso, params.activityEventId);
  }
  ...
  const tutorTurn = await this.llm.generateSocraticTurn({ ... });
  ```
- **Why It Matters:** Because `recordObservationAndDeriveState`, `recalculateRoute`, and `UPDATE activity_events` commit in separate transactions *before* `await this.llm.generateSocraticTurn(...)`, an LLM failure leaves the database permanently mutated while the turn request fails.
- **Fix Plan:**
  - **What changes:** In `SocraticTutorEngine.submitLearnerTurn`, compute the evaluation and await `this.llm.generateSocraticTurn(...)` before committing, or wrap all synchronous SQLite mutations (`UPDATE activity_events`, `recordObservationAndDeriveState`, shared-observation credit, `recalculateRoute`, and completion `UPDATE`) inside a single `this.store.transaction(() => { ... })` block executed after both async LLM calls succeed.
  - **What must not change:** Socratic stage selection, competency calculation, and route revision output.
  - **How it will be checked:** Test `submitLearnerTurn` with a mock `LLMProvider` whose `generateSocraticTurn` throws and verify `evidence_observations` and `living_syllabus_routes` remain unchanged (`0` partial commits).

---

#### 5. `C5` — Hardcoded `this.seeded.sourceSetId` on Non-Git Activities/Turns & Unscoped `source_chunks` Query (`src/server/workspace-service.ts:433-452, 636-678, 739, 804`)
- **Evidence (Quoted Code):**
  ```ts
  // src/server/workspace-service.ts:731-741
  this.tutor.startActivity({
    activityEventId,
    userId: this.seeded.userId,
    goalId,
    sessionId: "SESS-UI",
    activityScope: params.capabilityId ? "integration_challenge" : "concept_exercise",
    capabilityId: params.capabilityId ?? null,
    targetCriterionIds: [params.criterionId],
    sourceSetId: this.seeded.sourceSetId,
    nowIso,
  });
  ```
- **Why It Matters:** When a learner creates a Python CLI, Audio-DSP Q-SYS, or PMI/PMP goal (`Slice 1B`) and submits a turn, `submitWorkspaceTurn` starts the activity with `sourceSetId: "SSET-GIT-CORE"`, grounding the tutor in Git chunks instead of `SSET-${goalId}`. Meanwhile, `getWorkspaceState` (`lines 433-452`) uses `LEFT JOIN source_set_members`, returning all chunks from all goals in the Center Pane.
- **Fix Plan:**
  - **What changes:** Extract `private resolveSourceSetId(goalId: string): string` in `WorkspaceService`, use it in `startWorkspaceActivity`, `submitWorkspaceTurn`, and `addWorkspaceNote`, and change `LEFT JOIN source_set_members` in `getWorkspaceState` (`line 448`) to `JOIN source_set_members ssm ON ssm.source_id = s.id AND ssm.source_set_id = ?` so only chunks belonging to the active goal's `Source Set` are returned.
  - **What must not change:** Source chunk rendering for `GOAL-GIT-PROFICIENCY` and uploaded/discovered sources added to the active goal's `Source Set`.
  - **How it will be checked:** Add an assertion in `tests/slice1b-ingestion-and-voice.test.ts` verifying that a turn submitted on `GOAL-PYTHON-CLI-01` cites `SSET-GOAL-PYTHON-CLI-01` chunks rather than Git chunks.

---

#### 6. `S3` — `capability_dependencies` Written on Goal Seed/Creation But Never Read by `SyllabusRouter` or `CompetencyEngine` (`src/engine/syllabus-router.ts:120-152`, `src/engine/competency.ts:355-434`)
- **Evidence (Quoted Code):**
  ```ts
  // src/engine/syllabus-router.ts:126-145
  const reqConcepts = this.store.db
    .prepare(
      `SELECT concept_id, required_concept_level
         FROM capability_concepts
        WHERE capability_id = ? AND is_blocking = 1`
    )
    .all(cap.id) as Array<{
    concept_id: string;
    required_concept_level: CompetencyLevel;
  }>;

  const prerequisiteReady = reqConcepts.every((rc) => {
    const st = this.competencyEngine.getCompetencyState(
      params.userId,
      "concept",
      rc.concept_id
    );
    return LEVEL_ORDER[st.currentLevel] >= LEVEL_ORDER[rc.required_concept_level];
  });
  ```
- **Why It Matters:** Both `seedGitLearningEnvironment` (`src/db/seed-git-goal.ts:343-354`) and `GoalOrchestrator` (`src/engine/goal-orchestrator.ts:530-543`) populate `capability_dependencies`, but `recalculateRoute` and `recomputeCapabilityState` ignore `capability_dependencies` completely—computing `prerequisiteReady = true` even when a blocking prerequisite capability is still `unverified`.
- **Fix Plan:**
  - **What changes:** In `CompetencyEngine.recomputeCapabilityState` (`src/engine/competency.ts:360-375`) and `SyllabusRouter.recalculateRoute` (`src/engine/syllabus-router.ts:126-145`), also query `SELECT prerequisite_capability_id, required_level FROM capability_dependencies WHERE capability_id = ? AND is_blocking = 1` and require both blocking concepts and blocking prerequisite capabilities to meet their required competency levels.
  - **What must not change:** Existing `RUN-01` through `RUN-05` test progression in `tests/phase0-regression.test.ts`.
  - **How it will be checked:** Verify `npm test` passes and add an assertion checking `capability_dependencies` enforcement on `CAP-SAFE-HISTORY` / `CAP-PY-CLI-BUILD`.

---

#### 7. `X1` — Client-Side DOM & Stored XSS via Unescaped `.innerHTML` (`src/ui/workspace-renderer.ts:1047-1066, 1105-1187`)
- **Evidence (Quoted Code):**
  ```js
  // src/ui/workspace-renderer.ts:1146-1149 & 1181-1183
  const learnerDiv = document.createElement("div");
  learnerDiv.className = "turn-bubble turn-learner";
  learnerDiv.innerHTML = "<strong>Learner:</strong> " + utterance;
  stream.appendChild(learnerDiv);
  ...
  "<p>" + turnResult.tutorTurn.tutorMessage + "</p>"
  ```
- **Why It Matters:** Any `<script>` or HTML payload in a learner utterance, saved highlight/note, deep-dive topic, or tutor message executes arbitrary JavaScript in the browser, and valid Git CLI syntax like `git checkout <branch>` has `<branch>` stripped as an unknown HTML tag.
- **Fix Plan:**
  - **What changes:** Add a client-side `esc(str)` helper inside the `<script>` block in `src/ui/workspace-renderer.ts` and wrap all dynamic strings interpolated into `.innerHTML` (`utterance`, `tutorMessage`, `selectionText`, `learnerComment`, `evaluatorRationale`, `driftAlertMessage`, `returnReason`, `sourceTitle`, `sectionHeading`).
  - **What must not change:** DOM structure, classes, and `data-testid` attributes expected by `tests/slice1a2-workspace-ui.test.ts` and `tests/slice1b-ingestion-and-voice.test.ts`.
  - **How it will be checked:** Add a test verifying client-side `esc(...)` escapes `<script>` and preserves `<branch>` in rendered dialogue/notes.

---

#### 8. `X2` — Unvalidated `canonicalUrl` Scheme (`javascript:` / `data:`) & Case-Sensitive Google Search Filter (`src/engine/source-pipeline.ts:136-145`, `src/ui/workspace-renderer.ts:182-188`)
- **Evidence (Quoted Code):**
  ```ts
  // src/engine/source-pipeline.ts:137-145
  const canonicalUrl =
    input.canonicalUrl?.trim() ||
    `https://local-vault.learningtool.internal/uploads/${slugifyAnchor(input.title)}`;

  if (canonicalUrl.includes("google.com/search")) {
    throw new Error(
      "Google Search redirect URLs are prohibited in source citations (Phase 0 0.37-0.38 fix). Provide a direct canonical URL."
    );
  }
  ```
- **Why It Matters:** `escapeHtml` does not block `javascript:alert(1)` inside `<a href="...">`, and `canonicalUrl.includes("google.com/search")` is bypassed by `HTTPS://WWW.GOOGLE.COM/search`.
- **Fix Plan:**
  - **What changes:** Parse `canonicalUrl` with `new URL(canonicalUrl)` in `ingestDirectUpload`, require `parsedUrl.protocol === "https:" || parsedUrl.protocol === "http:"`, and check `canonicalUrl.toLowerCase().includes("google.com/search")`.
  - **What must not change:** Default `https://local-vault.learningtool.internal/uploads/...` fallback when `canonicalUrl` is omitted or blank.
  - **How it will be checked:** Add assertions in `tests/slice1b-ingestion-and-voice.test.ts` verifying that `javascript:alert(1)` and `HTTPS://WWW.GOOGLE.COM/search?q=git` are rejected.

---

#### 9. `X3` — State-Mutating Actions Execute on `GET /api/workspace/[action]` Requests (`src/server/app-server.ts:88-99`, `src/app/api/workspace/[action]/route.ts:213-225`)
- **Evidence (Quoted Code):**
  ```ts
  // src/server/app-server.ts:88-95
  if (pathname.startsWith("/api/workspace/")) {
    const action = decodeURIComponent(pathname.slice("/api/workspace/".length));
    const body =
      request.method === "POST"
        ? ((await request.json().catch(() => ({}))) as Record<string, unknown>)
        : { goalId: url.searchParams.get("goalId") ?? undefined };
    const { status, payload } = await dispatchWorkspaceAction(action, body, service);
  ```
- **Why It Matters:** A `GET` request to `/api/workspace/rollback`, `/api/workspace/turn`, `/api/workspace/related-goal`, or `/api/workspace/snapshot` mutates or rolls back database state using fallback defaults.
- **Fix Plan:**
  - **What changes:** In `handleWorkspaceHttpRequest` (`src/server/app-server.ts:88-99`) and `GET` (`src/app/api/workspace/[action]/route.ts:213-225`), allow `GET` only when `action === "state"` and return HTTP `405 Method Not Allowed` for any other action on `GET`.
  - **What must not change:** `GET /api/workspace/state` and all `POST /api/workspace/*` endpoints.
  - **How it will be checked:** Add a test in `tests/slice1a2-workspace-ui.test.ts` verifying `GET /api/workspace/rollback` returns HTTP `405` while `GET /api/workspace/state` returns HTTP `200`.

---

***"9 High, 18 Medium, 6 Low — start with C1."***

---

## Revision history

| Version | Date | Tool | R## | Change |
|---|---|---|---|---|
| 01 | 2026-11-01 | antigravity | R17 | Created — complete 4-lens (`crash`, `perf`, `structure`, `security`) read-only code audit report verified by Pass 3 refutation check |
| 02 | 2026-11-02 | antigravity | R22 | Executed `/fix_code all` with Strict Skip-on-Ambiguity: fixed and committed 27 of 33 findings (`9/9 High, 13/18 Medium, 5/6 Low`) with 26 new unit tests in `tests/audit-fixes.test.ts` (`42/42` total tests passing) and marked 6 unmeasured/architectural findings `Skipped` |
| 03 | 2026-11-30 | antigravity | R44 | Executed Slice 2A (`17cb588`) 4-lens read-only code audit (`/audit_code All`) across all 17 `src/` files + Supabase migration with independent Pass 3 refutation verification (`7a55dbd3-e5a8-4030-b5b9-6d7cdca5ce88`), adding 34 deduplicated findings (`11 High, 18 Medium, 5 Low` — `C13–C22`, `P9–P15`, `S10–S15`, `X8–X18`) |
| 04 | 2026-11-30 | antigravity | R45 | Executed `/fix_code all` over Slice 2A findings: fixed and atomically committed 33 of 34 findings (`11/11 High, 17/18 Medium, 5/5 Low`) with 33 new verification tests in `tests/slice2a-audit-fixes.test.ts` (`81/81` total tests passing across 7 suites) and marked `S11` `Skipped` to preserve Slice 1B test/API contracts |
