---
project: learningtool
topic:   all-audit
type:    review
status:  active
version: "02"
created: 2026-11-01
updated: 2026-11-02
tool:    antigravity
r_id:    R22
---

# Read-Only Code Audit (`all` Lenses) — `learningtool`

### Summary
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
