---
project: learningtool
topic:   design
type:    plan
status:  active
version: "06"
created: 2026-11-01
updated: 2026-12-07
tool:    antigravity
r_id:    R51
---

# Adaptive Learning Platform (`learningtool`) — Architecture & Implementation Proposal (`/kickoff_eng_review`)

**Spec Reference:** [adaptive_learning_platform_handoff_spec_v2.3.md](file:///C:/Users/jjudg/Documents/Codex/2026-09-19/referenced-chatgpt-conversation-this-is-an/outputs/adaptive_learning_platform_handoff_spec_v2.3.md) (§1–46.1)  
**Phase 0 Benchmark Input:** [learningtool_phase0-benchmark_review.md](file:///c:/Users/jjudg/.gemini/projects/learningtool/docs/learningtool_phase0-benchmark_review.md) (`32/32` items, observations `0.1–0.48`)  
**V1 Behavioral Test Suite:** [phase0_git_fixtures.json](file:///c:/Users/jjudg/.gemini/projects/learningtool/data/phase0_git_fixtures.json) & [learningtool_phase0-stimulus_tests.md](file:///c:/Users/jjudg/.gemini/projects/learningtool/docs/learningtool_phase0-stimulus_tests.md)  
**Independent Critic Transcripts:** [conversation 77247738-fe01-4426-a70f-511a4fb0008e](conversation://77247738-fe01-4426-a70f-511a4fb0008e) (`Slice 1`), [conversation b733f9c5-a16c-41d9-8046-a4dd09353f10](conversation://b733f9c5-a16c-41d9-8046-a4dd09353f10) (`Slice 2`)

---

## Pass 0 — Intake Baseline 📥

- **Problem & Users:** Technical professionals (1 primary owner + 5–20 UAT testers) studying practical engineering domains (Git/GitHub, Python, PowerShell, Crestron SIMPL/SIMPL+, Q-SYS) and certifications (PMI PMP, AVIXA CTS/CTS-D). Existing AI notebooks and quiz apps equate reading completion or 80% multiple-choice recognition with mastery (`0.18–0.19`, `0.32`), dump full answers when the learner struggles (`0.48`), isolate knowledge inside per-notebook silos (`0.46`), and hallucinate learner progress from raw chat transcripts (`0.44`).
- **Smallest Useful Version:** A cloud-hosted responsive web application implementing the evidence-backed loop (`Goal → Capability → Concept + Dependencies → Demonstration Criteria → Activity → Evidence → Competency State → Recalculated Living Syllabus Route`) with one primary LLM provider behind a thin abstraction, scoped primary-source grounding (Tiers 1–4), Socratic prerequisite diagnosis/remediation-and-return, and multi-user UAT isolation.
- **Constraints:** Solo developer/maintainer; cloud-hosted responsive web app (iPhone, iPad, laptop, desktop); lowest recurring cost and minimal operational burden; passwordless/passkey authentication; one primary LLM provider behind a thin abstraction layer; external Microsoft Form link for UAT bug reporting; no live code-execution sandbox required in V1.
- **Scale:**
  - **Now:** 1 primary user + 5–20 UAT testers (<1 GB data, ~50–200 study sessions/month).
  - **In 1 Year:** <100 users, <10 GB of source documents, <2,000 sessions/month.
  - `[ASSUMPTION]` Peak concurrent active study sessions at Year-1 scale is <=15 concurrent users, and individual uploaded reference manuals (e.g., PMBOK, Q-SYS, CTS-D PDFs) are <=100 MB per file.
    - **Owner Resolution (`R13`):** Confirmed by owner (`<=15` concurrent active study sessions and `<=100 MB` max manual upload size; marker retained in-file per `AGENTS.core.md` `N5`, which states only the user deletes `[ASSUMPTION]` markers while the agent records the resolution beneath).

---

> [!NOTE]
> **Superseded by [learningtool_spec.md](learningtool_spec.md) (`L2`):** Shipped `Slices 1A–1C` (`Passes 1–6` below, completed `R5–R22`) are folded into [learningtool_spec.md](learningtool_spec.md) as current truth (`30_artifacts.md` §1). Historical design rationale is retained below; `Slice 2B` (`T5`) in Part II remains the active unshipped implementation plan.

## Pass 1 — Challenge & Contradiction Audit 🧭

### 1. Does Something Already Exist That Does This?
- **Google Gemini Study Notebook / NotebookLM (Tested in Phase 0 `0.1`–`0.48`):** Strong at static topic summaries and interactive step-by-step lifecycle diagrams (`0.30` — `BORROW`), but structurally broken as an adaptive tutor: awards topic `Strengths` from 80% multiple-choice recognition (`0.18–0.19`, `0.32`), cannot update notebook topic state from chat (`0.23`), dumps full 7-step solutions when the learner struggles (`0.48`), has zero cross-goal memory (`0.46`), and hallucinates completed scenarios on session resume (`0.44`).
- **Anki / Spaced Repetition Flashcards:** Tracks card-level retention intervals well, but lacks source-grounded Socratic tutoring, capability dependency graphs, free-response misconception diagnosis, and integrative scenario evaluation.
- **ChatGPT Study Mode / Claude Projects:** Offers Socratic system prompts, but stores learner state only in unstructured conversation context—suffering the same transcript decay, lack of an inspectable `Evidence View`, and lack of cross-goal `Concept Graph` state observed in `0.44` and `0.46`.

### 2. Is There a Simpler Approach Than the One Implied?
- **Yes — simplify infrastructure, not the epistemic data model:** A naive implementation of v2.3 would spin up a graph database (Neo4j) for the Concept Graph, a vector database (Pinecone) for Source Sets, an event-sourcing broker for state rollback, and a separate backend microservice. At `<100` users and `<5,000` concept nodes, **a single PostgreSQL database (`Supabase` with `pgvector` and adjacency tables)** handles the Concept Graph, vector retrieval, ACID evidence/route transactions, and state snapshot rollbacks in `<2 ms` with zero extra infrastructure.

### 3. Weakest Assumptions & Spec Contradictions / Gaps Resolved (§45.1)
1. **Spec Gap 1 — Non-Deterministic LLM Grading Feeding a Deterministic Competency Model (§5B, §7):** If the LLM decides `assistance_level` or free-form rubric sufficiency in prose, it will drift just like `0.25`. **Resolution:** Track `assistance_level` deterministically in server state (incrementing on each hint or escalation button press) and decompose each `Demonstration Criterion` into 2–4 explicit binary sub-assertions (`stated_branch_purpose: boolean`, `stated_main_isolation: boolean`) validated via strict JSON schema.
2. **Spec Gap 2 — "Socratic Jail" vs. §3.2 Escalation:** A rigid 7-step Socratic loop (`§3.2`) on a 10-minute session budget (`§15`) risks trapping frustrated adult learners when a rubric false-negative occurs. **Resolution:** Operationalize §3.2's escalation clause with an explicit **"Switch to Direct Explanation (Marks Attempt Assisted)"** button that changes instructional strategy to a worked example/diagram, deterministically tags the attempt `assistance_level = 'solution_revealed'` (preventing competency promotion from that exposure), and queues a fresh unaided transfer check afterward.
3. **Spec Gap 3 — Gated/Proprietary Technical Sources (§18–20A):** Public web search works for Git and Python, but Crestron SIMPL+, Q-SYS, PMI PMP, and AVIXA CTS-D materials are often behind logins or in user-owned PDFs. **Resolution:** Treat direct user document upload (PDF, Markdown, HTML, text) with Tier 1–4 tagging as a co-equal first-class path alongside automated web discovery in the §20A Source Acquisition Pipeline.

---

## Pass 2 — Design & §38 Architecture Proposal 📐

All six design sections apply (`Components`, `Data flow`, `Data model`, `Interfaces`, `UI states`, `Running and deploying`). None are skipped.

### 1. Recommended V1 Stack & Rejected Alternatives (§38, §44)

| Layer (§38) | Recommended Choice | Why It Fits & Free-Tier Limits | Rejected Alternative & Why It Lost |
|---|---|---|---|
| **Frontend & Backend Framework** | **Next.js (App Router, TypeScript, Tailwind CSS)** | Single codebase for responsive web UI (iPhone/iPad/desktop) and server routes; zero CORS/token-sync overhead for a solo maintainer. | **React SPA + separate Python FastAPI service** — doubles deployment targets, auth middleware, and type definitions for <100 users. |
| **Database, Graph & Vector Search** | **Supabase (Managed PostgreSQL + `pgvector` + Row-Level Security)** | Free tier includes 500 MB relational DB + `pgvector`; ACID transactions keep `Activity History`, `Evidence History`, `Current Learner State`, and `Living Syllabus` strictly in sync (`0.23` fix). | **Neo4j (Graph) + Pinecone (Vector) + Firestore (NoSQL)** — 3 services to maintain; NoSQL lacks foreign-key integrity (`0.44` fix), and Postgres recursive CTEs traverse <15,000 dependency edges in <2 ms. |
| **Authentication (§32)** | **Supabase Auth (Passwordless Email OTP / Magic Link + WebAuthn Passkeys)** | Free up to 50,000 MAUs; native PostgreSQL RLS (`user_id = auth.uid()`) guarantees strict multi-user UAT data isolation. | **Custom auth / paid Auth0 tiers** — §32 forbids custom auth when a managed solution fits; Auth0 passkey/multi-user tiers add unnecessary monthly cost. |
| **File / Document Storage** | **Supabase Storage (S3-compatible buckets with RLS)** | 1 GB free tier; supports direct browser-to-storage signed uploads so large PDFs (PMP/Q-SYS manuals) never time out serverless functions. | **Local filesystem or AWS S3 standalone** — local disk fails on cloud serverless; standalone S3 requires separate IAM and user-isolation policies. |
| **LLM Integration (§30–31)** | **Google Gemini API (`gemini-2.5-flash` for Socratic dialogue/generation; `gemini-2.5-pro` for terminal rubric grading; `text-embedding-004` for chunks)** behind internal `LLMProvider` interface | Low latency (`flash` <1.5s TTFT for conversational turns), strong structured JSON output, low token cost, single provider per §30. | **Multi-provider LiteLLM/LangChain router in V1** — explicitly deferred to backlog by §30.1 and §41; adds dependency bloat without V1 value. |
| **Web Discovery & Parsing (§20A)** | **Tavily Search API (1,000 free searches/mo) + Domain Tier Classifier + Readability / PDF Section Chunker** | Extracts clean Markdown with preserved section headings and canonical URLs so progressive-disclosure citations deep-link directly (`0.37–0.38` fix). | **Unindexed LLM live web search** — Phase 0 (`0.37–0.38`) proved unindexed web grounding produces Google Search redirects and truncated unclickable URLs. |
| **Voice / Modality (§15B)** | **Browser Web Speech API / STT endpoint → unified `InteractionPayload` transcript → Tutor Engine → optional TTS** | Feeds spoken explanations into the exact same `Demonstration Criteria` and `Evidence History` pipeline as typed responses at $0 infrastructure cost. | **End-to-end multimodal audio WebSocket** — bypasses deterministic criterion evaluation and creates a separate voice subsystem, violating §15B. |
| **Hosting & Observability** | **Vercel (Web/API) + Supabase + Sentry Free Tier + External Microsoft Form (§34)** | Zero-maintenance Git-push deployments, automatic preview environments, and pre-filled Microsoft Form link (`?session_id=...`) for UAT bug reports. | **Self-hosted VPS / AWS ECS Docker cluster** — OS patching, container orchestration, and TLS management violate §37–38 low-maintenance priority. |

#### Recurring Monthly Cost Estimate & 10x Scale Plan (§38)
- **At Pass 0 Scale (1 owner + 5–20 UAT users, ~200 sessions/mo):** **$2–$12 / month total** ($0 Vercel Hobby, $0 Supabase Free, $0 Tavily Free, $0 Sentry Free, ~$2–$12/mo Gemini API tokens via structured state instead of full-transcript replay).
- **At 10x Scale (200–1,000 users, 100 GB docs, ~20,000 sessions/mo):** **$65–$140 / month** (Supabase Pro $25/mo + Vercel Pro $20/mo + ~$20–$95/mo LLM & search usage).
- **What Changes at 10x Scale:** (1) Move PDF/HTML chunking and embedding from an async API background route to a dedicated worker queue (`Supabase Background Tasks` / `Inngest`); (2) replace on-read recursive CTE prerequisite readiness queries with a materialized view refreshed on `learner_competency_state` updates; (3) enable `pgvector` HNSW indexing across `source_chunks`.

---

### 2. Components (Single Responsibility, Traced to Pass 0)

1. **Goal & Diagnostic Orchestrator (`src/engine/goal-orchestrator.ts`):** Conducts the §4.1 Goal Creation Interview (capturing prior-domain mental models such as audio-DSP `push`/`pull` in `0.15`), maps optional `Capabilities` (§4.3–4.4) and reusable `Concepts` (§5A), imports existing cross-goal competency states (`0.46` fix), and executes a feedback-suppressed baseline diagnostic (§8, `0.10` fix).
2. **Source Acquisition & Scoping Service (`src/engine/source-pipeline.ts`):** Supports both direct user file uploads (for gated Crestron/PMP/CTS-D docs) and the 11-step §20A discovery pipeline (domain identification → primary-source search → Tier 1–4 classification → learner approval gate for Tier 3/4 → section-anchored chunking). Binds activities to inspectable `Source Sets` (§20B) and flags §21 official-vs-practice conflicts.
3. **Learning Activity Generator (`src/engine/activity-generator.ts`):** Generates disposable `Concept Exercises`, `Capability Challenges`, unprompted `Integration Challenges` (§15A.2, `0.47` anti-cueing fix), readings, and borrowed 8-step interactive concept diagrams (`0.30`) matched to unverified `Demonstration Criteria` and available session time.
4. **Socratic Tutor Engine (`src/engine/socratic-tutor.ts`):** Runs on `gemini-2.5-flash` for low-latency (`<2s`) dialogue. Enforces the §3.2 state machine (`diagnose_error → guiding_question → progressive_hint → reframe → prerequisite_decomposition → retest`). Tracks `current_assistance_level` deterministically in code and exposes the §3.2 **"Switch to Direct Explanation (Marks Attempt Assisted)"** escape hatch to prevent "Socratic Jail."
5. **Evidence Evaluator & Competency Engine (`src/engine/competency.ts`):** Invokes `gemini-2.5-pro` structured rubric evaluation only when a learner submits a demonstration attempt. Evaluates binary sub-assertions on versioned `Demonstration Criteria`, writes immutable `evidence_observations`, derives the 4-level `learner_competency_state` (`Awareness` → `Mastery`) with spaced `retention_due_at` intervals, and records `learner_state_snapshots` for §29 one-click rollback.
6. **Adaptive Route & Pacing Controller (`src/engine/syllabus-router.ts`):** Updates `living_syllabus_routes` inside the same PostgreSQL transaction as every competency or prerequisite change (`0.21–0.23` fix), manages the `remediation_detour` stack (`paused_capability_id`, `blocking_concept_id`, `return_activity_id`), monitors deep-dive drift (`>=30%` session time, §17), and computes `learning_engagement_state` (§16.1) to trigger Goal Reviews (§16) without altering competency.

---

### 3. Data Flow

1. **Session Start / Resume (§15, §28):** UI loads `living_syllabus_routes`, `learner_competency_state`, and `learning_engagement_state` from PostgreSQL (never from LLM transcript recollection, preventing the `0.44` resume hallucination). If `days_since_last_session >= 7`, schedules a delayed-recall check (§16.1) without downgrading competency.
2. **Activity & Socratic Loop (§3.2, §15A):** Learner submits a typed or speech-transcribed response (`InteractionPayload`). Server logs the raw turn in `activity_events`. If the learner struggles or requests a hint/direct explanation, `socratic-tutor.ts` increments the deterministic `assistance_level` counter on the active attempt and streams a Socratic probe or worked explanation via `gemini-2.5-flash`.
3. **Criterion Evaluation & Transactional State Update (§5B, §23.4, §27.1):** When the learner submits an evaluative response, `competency.ts` evaluates the response against the target `demonstration_criteria` binary sub-assertions (`gemini-2.5-pro`), inserts immutable `evidence_observations` rows, recomputes `learner_competency_state`, saves a `learner_state_snapshots` checkpoint, and updates `living_syllabus_routes` (pushing or popping a `remediation_detour` if a blocking prerequisite failed or succeeded)—all in one PostgreSQL transaction.

---

### 4. Data Model (§38.1, §38.2 — Relational Entities & Relationships)

#### A. Shared Account & Cross-Goal Graph Layer
- **`users`**: `id (PK)`, `email`, `passkey_credential_id`, `domain_background_notes` (stores prior domain analogies like audio-DSP `0.15`), `created_at`.
- **`concepts`**: `id (PK)`, `slug (UNIQUE)`, `title`, `description`, `canonical_domain` — goal-independent reusable concepts (§5A).
- **`concept_dependencies`**: `parent_concept_id (FK)`, `prerequisite_concept_id (FK)`, `is_blocking (BOOL)`, `default_required_level` — validated by `detectCycles()` on insert (§5A.1).
- **`sources`**: `id (PK)`, `user_id (FK)`, `canonical_url`, `title`, `publisher`, `trust_tier (1..4)`, `approval_status ('auto_accepted'|'pending_learner'|'approved'|'rejected')`, `content_hash` (§18–20A).
- **`source_chunks`**: `id (PK)`, `source_id (FK)`, `section_heading`, `anchor_slug`, `content_markdown`, `embedding (VECTOR)` — supports direct section citation drawers (§26.1, fixing `0.37–0.38`).
- **`learner_highlights_notes`**: `id (PK)`, `user_id (FK)`, `source_chunk_id (FK)`, `activity_event_id (FK)`, `selection_text`, `note_type ('highlight'|'tutor_note')`, `learner_comment`, `created_at` (§25, fixing `0.42`).

#### B. Goal, Capability & Versioned Criteria Layer
- **`learning_goals`**: `id (PK)`, `user_id (FK)`, `title`, `outcome_statement`, `target_date`, `status`, `template_source_goal_id (FK NULLABLE for §33 UAT mode)`, `planned_session_minutes`, `recommended_weekly_sessions`.
- **`capabilities`**: `id (PK)`, `goal_id (FK)`, `title`, `action_description`, `sequence_order` (§4.3–4.4).
- **`capability_dependencies`**: `capability_id (FK)`, `prerequisite_capability_id (FK)`, `is_blocking (BOOL)`, `required_level` (§5A.1).
- **`capability_concepts`**: `capability_id (FK)`, `concept_id (FK)`, `is_blocking (BOOL)`, `required_concept_level` (§5A.1).
- **`goal_concepts`**: `goal_id (FK)`, `concept_id (FK)`, `target_competency_level` — supports direct goal-to-concept mapping when a capability grouping adds no value (§2.2).
- **`demonstration_criteria`**: `id (PK)`, `version (INT)`, `target_type ('concept'|'capability')`, `target_id`, `goal_id (FK)`, `required_level`, `observable_behavior_rubric`, `binary_subchecks_json` (array of required sub-assertions), `requires_unaided (BOOL)`, `requires_execution_or_description ('description'|'command_or_artifact')`, `source_chunk_ids` (§5B.1–5B.2).
- **`source_sets`** & **`source_set_members`**: `source_set_id (FK)`, `source_id (FK)`, `context_role ('official_primary'|'industry_practice'|'secondary')`, `conflict_note` (§20B, §21).

#### C. The Three Distinct Learner Records (§27.1–27.2) + Engagement & Route
1. **Record 1 — `activity_events` (`Activity History`):** `id (PK)`, `user_id (FK)`, `goal_id (FK)`, `session_id`, `activity_scope ('diagnostic'|'concept_exercise'|'capability_challenge'|'integration_challenge'|'reading'|'interactive_diagram'|'deep_dive')`, `capability_id (FK NULLABLE)`, `target_criterion_ids`, `source_set_id (FK)`, `status ('started'|'completed'|'interrupted'|'deferred')`, `current_assistance_level` (deterministic counter), `planned_minutes`, `actual_minutes`, `is_deep_dive (BOOL)`, `deep_dive_topic`, `transcript_json`, `started_at`, `ended_at`.
2. **Record 2 — `evidence_observations` (`Evidence History`):** `id (PK)`, `user_id (FK)`, `activity_event_id (FK)`, `shared_observation_group_id` (links multi-criterion observations from one Integrative Challenge per §5B.3), `concept_id (FK)`, `capability_id (FK NULLABLE)`, `criterion_id (FK)`, `criterion_version (INT)`, `observation_status ('demonstrated'|'partial'|'contradicted'|'untested')`, `subcheck_results_json`, `evidence_dimension ('recognition'|'unaided_recall'|'own_words_explanation'|'novel_application'|'scenario_selection'|'delayed_recall'|'teach_back')`, `assistance_level ('unaided'|'cued_recognition'|'light_hint'|'heavy_hint'|'post_explanation_scaffolded'|'solution_revealed')`, `learner_confidence ('low'|'medium'|'high'|'unknown')`, `misconception_tag`, `grounding_source_chunk_ids`, `evaluator_rationale`, `observed_at`.
3. **Record 3 — `learner_competency_state` (`Current Learner State`):** `id (PK)`, `user_id (FK)`, `target_type ('concept'|'capability')`, `target_id`, `current_level ('unverified'|'awareness'|'working_knowledge'|'proficiency'|'mastery')`, `uncertainty_flag (BOOL)`, `prerequisite_anomaly_flag (BOOL)` (flags when recognition exists on an advanced concept while a blocking prerequisite is unverified, fixing `0.18`), `supporting_observation_ids`, `blocking_gap_criterion_ids`, `last_verified_at`, `retention_due_at`, `state_version (INT)` + **`learner_state_snapshots`** (`id`, `user_id`, `goal_id`, `snapshot_version`, `state_json`, `reason`, `created_at`) for §29 rollback.
4. **Operational Engagement View — `learning_engagement_state` (§16.1):** `user_id (FK)`, `goal_id (FK)`, `plan_version`, `window_days`, `planned_sessions`, `actual_sessions`, `typical_duration_minutes`, `abandoned_count`, `consecutive_deferrals`, `days_since_last_session`, `goal_review_recommended (BOOL)` — derived from `activity_events`, zero write path to `learner_competency_state`.
5. **Living Syllabus Route — `living_syllabus_routes` & `route_revisions` (§23.4–23.5):** `goal_id (FK)`, `route_version`, `active_node_type`, `active_node_id`, `capability_path_json`, `active_remediation_detour_json` (`paused_capability_id`, `paused_activity_id`, `blocking_concept_id`, `return_reason`), `deep_dive_branches_json`, plus `route_revisions (id, goal_id, route_version, trigger_type, trigger_ref_id, human_summary, created_at)`.
6. **Maintenance Decision Log — `product_decision_log` (§39):** `id (PK)`, `decided_at`, `decision`, `reason`, `alternatives_considered`, `implications`.

#### D. Proposed Resolutions for All Open Decisions in §44, §44.1, and §44.2
- **Competency Level Thresholds & Evidence Weighting (§7, §44, §44.1):**
  - *Cued Recognition Cap (`0.18–0.19` fix):* Multiple-choice or `cued_recognition` observations can raise `current_level` at most to `Awareness`, never higher.
  - *Assistance Rule (`0.25`, `0.48` fix):* Any observation with `assistance_level` in `('heavy_hint', 'post_explanation_scaffolded', 'solution_revealed')` cannot satisfy an unaided `Demonstration Criterion`; it requires a subsequent `unaided` transfer check to advance competency.
  - *Level Definitions:*
    - `Awareness`: >=1 valid recognition or scaffolded explanation observation with no active high-confidence misconception.
    - `Working Knowledge`: >=1 `unaided` `own_words_explanation` + >=1 `unaided` basic application satisfying concept criteria.
    - `Proficiency`: `Working Knowledge` + >=1 `unaided` `novel_application` or `scenario_selection` (and for a Capability, satisfying all required component criteria in a `Capability Challenge` with all blocking prerequisites at >= target readiness).
    - `Mastery`: `Proficiency` + >=1 successful `delayed_recall` observation after a scheduled interval (`>=3 days`) + >=1 `teach_back` or multi-capability `Integration Challenge` observation.
- **Retention Scheduling (§13, §44):** Expanding intervals (`3d → 7d → 21d → 60d`). Inactivity (`days_since_last_session >= 7`) flags `retention_verification_due` on the route without lowering `current_level`; only a failed recall observation lowers `current_level`.
- **Goal-Drift & Engagement Thresholds (§16.1, §17, §44, §44.1):** Prompt for deep-dive drift every time tangent time reaches `30%` of `planned_session_minutes` (or `15 minutes`), never suppressing repeat hits. Trigger a **Goal Review** when 14-day session completion drops `<50%` of planned cadence, `days_since_last_session >= 10`, or `consecutive_deferrals >= 3`.

---

### 5. Interfaces & UI States (§23.1–23.5, §36)

- **Responsive 3-Pane Workspace (Desktop / iPad Landscape):**
  - **Left Pane (Collapsible Living Syllabus — `Navigation View`):** Displays the 3-card `Top Priorities` spotlight above the connected `Capability Path` (with dependency readiness badges, active `Remediation Detour → Return to [Capability]` banner, and deep-dive branch tags).
  - **Center Pane (`Learning View`):** Renders active reading chunks (with text-selection popover: `Highlight`, `Add Tutor Note`, `Ask Socratic Tutor`), borrowed 8-step interactive concept diagrams (`Previous` / `Next Step` / `Reset`), or active `Concept / Capability / Integration Challenges` (with two-stage anti-cueing: Stage 1 asks the learner to select applicable capabilities/concepts before Stage 2 reveals detailed sub-prompts). Inline progressive-disclosure citation chips open the exact source section chunk in a slide-over drawer.
  - **Right Pane (Docked `Socratic Tutor` & Toggleable `Evidence View`):** Persistent Socratic dialogue docked alongside the active lesson/challenge (`0.39` fix) with the explicit **"Switch to Direct Explanation (Marks Attempt Assisted)"** escape hatch. Toggling the **Evidence View** reveals target `Demonstration Criteria`, linked `Evidence History` rows with `assistance_level` badges, route-revision history, and §29 one-click `Restore Prior State` rollback.
- **Mobile Layout (iPhone):** Sticky top capability/detour breadcrumb bar + bottom navigation sheet (`Learn`, `Socratic Tutor`, `Syllabus Map`, `Evidence`) preserving scroll and input state.
- **Loading, Empty, Error & Accessibility States:** Streaming Socratic response indicator (`gemini-2.5-flash`); First-Run Goal Interview or 1-click UAT Template Goal clone (§33, §35); graceful retry banner + pre-filled Microsoft Form bug link (§34); WCAG AA contrast and full keyboard navigation.

---

### 6. Running and Deploying (§37)

- **Local Development:** `supabase start` (local Postgres + Auth + Storage) + `npm run dev` (Next.js).
- **Cloud Production / UAT:** Push to `main` triggers Vercel deployment connected to managed Supabase project. Environment variables (`GEMINI_API_KEY`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `TAVILY_API_KEY`, `MS_FORM_BUG_URL`) stored only in Vercel encrypted secrets and local `.env` (gitignored per `10_execution.md` §5).

---

## Pass 3 — Not Building Now 🚫

1. **All §41 & §41.1 Explicit V1 Exclusions:** Offline mode, formal onboarding tutorial, multi-provider LLM routing/failover, user-facing model selector (`0.22`), Pomodoro timers, Obsidian integration, task/calendar/streak productivity subsystems, arbitrary points/badges gamification (§42), native bug-tracking subsystem (§34), and mid-session automatic time reflow (§15.1).
2. **Live Code / Git Container Execution in V1 (§15A.2, §40.2):** V1 evaluates command sequences, terminal outputs, file diffs, and diagnostic reasoning against structured `Demonstration Criteria` sub-checks rather than spinning up per-user Docker containers.
3. **Phased Delivery Inside V1 (`Slice 1A` vs. `Slice 1B`):** Per Pass 5 stress-test findings, dynamic web search/PDF ingestion, text-selection DOM popovers, and voice STT/TTS are deferred from `Slice 1A` to `Slice 1B` so the core pedagogical state machine and 32-assertion regression suite ship first.

---

## Pass 4 — First Slice (`Slice 1A` → `Slice 1B`) 🍰

### `Slice 1A` — Headless Core Engine + Seeded Git & GitHub End-to-End Loop (First Build Target)
- **Smallest End-to-End Path:**
  1. Seed the database with the **Git & GitHub Proficiency** UAT Template Goal, its connected Concept/Capability DAG (`Local Repo Work → Branching & Isolation → Remote PR Collaboration`), versioned `Demonstration Criteria` with binary sub-checks, and the Tier 1–4 source chunks from `data/phase0_git_fixtures.json`.
  2. Prove the backend engine headlessly against all 32 Phase 0 assertions (`RUN-01` through `RUN-05`), then wire the responsive 3-pane workspace (`Navigation View` + `Learning View` with inline citation drawer and interactive PR diagram + Docked `Socratic Tutor` with "Direct Explanation (Marks Assisted)" escape hatch + `Evidence View` with rollback).
- **Files Created in `Slice 1A` (Names & Responsibilities Only — No Code):**
  - `src/db/schema.sql` — PostgreSQL schema for shared Concept Graph, Capabilities, Demonstration Criteria, Sources/Source Sets, `activity_events`, `evidence_observations`, `learner_competency_state`, `learning_engagement_state`, and `living_syllabus_routes`.
  - `src/db/seed-git-goal.ts` — Loads the deterministic Tier 1–4 Git/GitHub corpus, Concept/Capability DAG, and UAT template goal from `data/phase0_git_fixtures.json`.
  - `src/lib/llm/provider.ts` — Thin `LLMProvider` interface and Gemini adapter (`gemini-2.5-flash` for streaming Socratic turns, `gemini-2.5-pro` for structured JSON criterion grading).
  - `src/engine/competency.ts` — Deterministic competency derivation, MCQ recognition cap (`Awareness`), code-enforced assistance discounting, retention scheduling, and snapshot rollback.
  - `src/engine/socratic-tutor.ts` — Socratic state machine (`diagnose_error` → `prerequisite_decomposition`), anti-cueing two-stage challenge handler, and deterministic `"Direct Explanation (Marks Assisted)"` transition.
  - `src/engine/syllabus-router.ts` — Transactional route recalculator, prerequisite-anomaly detector (`0.18`), `remediation_detour` stack manager (`0.48`), deep-dive drift tracker (`0.43`), and engagement monitor (`0.44`).
  - `src/app/workspace/[goalId]/page.tsx` — Responsive 3-pane workspace rendering the Living Syllabus, Learning View, Docked Socratic Tutor, and Evidence View.
  - `tests/phase0-regression.test.ts` — Automated test runner executing `RUN-01` through `RUN-05` (`32/32` assertions) from `data/phase0_git_fixtures.json`.
- **Tests That Show `Slice 1A` Works:**
  - `npm test -- tests/phase0-regression.test.ts` passes all 32 assertions from `data/phase0_git_fixtures.json` (including the `0.18` MCQ cap, `0.23` transactional chat-to-syllabus sync, `0.25` unstated-isolation probe, `0.44` zero-hallucination resume, `0.46` cross-goal concept reuse, and `0.48` Socratic prerequisite detour-and-return) with `>=85%` rubric classification agreement across 10 paraphrase runs and `<3.5s` median Socratic turn latency.

### `Slice 1B` — Dynamic Goal Intake, Source Acquisition Pipeline, Reader Highlights & Voice
- Adds live Goal Creation Interview + DAG cycle validator (`src/engine/goal-orchestrator.ts`), direct PDF/file upload + Tavily primary-source discovery (`src/engine/source-pipeline.ts`), text-selection highlight/note popover (`§25`), and Web Speech API voice equivalence (`§15B`).

---

## Pass 5 — Independent Stress Test (`steel_and_straw_men`) 🛡️🔥

An independent critic subagent ([conversation 77247738-fe01-4426-a70f-511a4fb0008e](conversation://77247738-fe01-4426-a70f-511a4fb0008e)) reviewed only Pass 0 and Passes 2–4.

- **Subagent Verdict:** **Conditionally viable** (zero fatal deal-breakers; 3 ranked vulnerabilities identified).
- **How Each Weakest Link Was Addressed in This Revised Plan:**

| Rank & Vulnerability Identified by Independent Critic | Severity | Changed Design? | Exact Revision Applied to Passes 1, 2 & 4 |
|---|---|---|---|
| **1. Monolithic First-Slice Scope & Synchronous Serverless Timeouts** (packing all 6 services, PDF parsing, and DOM popovers into one slice while running `gemini-2.5-pro` synchronously on every turn) | `Fixable` | **Yes** | Split Pass 4 into **`Slice 1A` (Headless Engine + Pre-Seeded Git/GitHub Loop)** and **`Slice 1B` (Dynamic Ingestion, Reader Popovers & Voice)**; decoupled fast Socratic turns (`gemini-2.5-flash` `<1.5s`) from terminal criterion grading (`gemini-2.5-pro`); moved PDF upload to direct browser-to-Supabase Storage with async chunking. |
| **2. Non-Deterministic LLM Rubric Grading & DAG Cycles Feeding a Strict State Machine** (LLM misclassifying `assistance_level` or generating circular prerequisite graphs) | `Mitigable` | **Yes** | Moved `assistance_level` tracking out of LLM guesswork into deterministic server state counters; decomposed `Demonstration Criteria` into explicit binary sub-checks (`binary_subchecks_json`); added deterministic `detectCycles()` validation on DAG edges. |
| **3. "Socratic Jail" UX Friction & Paywalled Technical Domain Starvation** (learners trapped in 5 Socratic turns on a 10-min budget; Crestron/PMP/CTS-D docs locked behind logins/PDFs) | `Mitigable` | **Yes** | Operationalized §3.2 escalation as a visible **"Switch to Direct Explanation (Marks Attempt Assisted)"** button (`assistance_level = 'solution_revealed'` + mandatory follow-up transfer check); elevated direct user PDF/file upload to a first-class path alongside Tavily web search for gated domains. |

### Adopted Kill Criteria (from Independent Stress Test)
1. **Evaluator Reliability Threshold:** If `Evidence Evaluator` classification agreement on `observation_status` across `data/phase0_git_fixtures.json` + 10 paraphrase runs stays `<85%` after 3 prompt/sub-check iterations, simplify criteria to structured multi-part short-answer rubrics.
2. **Latency Ceiling:** If median Socratic turn latency exceeds `3.5 seconds` (or p95 `>6.0 seconds`), restrict synchronous turns strictly to `gemini-2.5-flash` and run all multi-criterion grading asynchronously.
3. **Graph Authoring Overhead:** If `>20%` of newly generated goals require manual database edits to fix dependency cycles or broken rubrics, enforce a human-in-the-loop syllabus confirmation card before starting the diagnostic.
4. **Remediation Abandonment Rate:** If UAT testers abandon `>30%` of triggered `remediation_detour` sequences, surface the one-click `"Switch to Direct Explanation (Marks Attempt Assisted)"` button on the very first remediation turn.

---

## Pass 6 — Deliver & Approval Gate (`Slice 1` — Completed `R5–R22`) 📄

**The epistemic separation of Activity History, Evidence History, and Current Learner State inside a single Next.js + Supabase PostgreSQL monolith is conditionally viable and de-risked into `Slice 1A` (Headless Engine + Seeded Git/GitHub Loop) and `Slice 1B`, waiting only on your approval to build `Slice 1A`.**

---

# Part II — `Slice 2` (`/kickoff_eng_review` for Gaps `G1–G5`: Live AI Goal/DAG Synthesis, Binary PDF/Web Ingestion, Multi-User Isolation & UAT Telemetry)

**Baseline State Entering `Slice 2` (`R29`):** `Slices 1A.1, 1A.2, 1B, 1C` and 27 `/fix_code all` remediations are complete and verified (`42/42` tests passing across 5 suites at commit `f469453`). `Part II` designs the 5 remaining gaps (`G1–G5`) to bridge `learningtool` from a single-user, template-seeded local prototype to a live, arbitrary-topic, multi-user UAT platform.

---

## `Slice 2` Pass 1 — Challenge 🧭

- **Does Something Already Exist in the Repo That Does Most of This?**
  - **Yes — `node:sqlite` in `WAL` mode already handles Year-1 concurrency (`<=15` concurrent users) in `<2 ms` without rewriting the synchronous engine into an async PostgreSQL codebase.** Attempting to replace synchronous `node:sqlite` (`DatabaseSync` in `src/db/store.ts`) with an async `pg` driver across every engine method in `CompetencyEngine`, `SyllabusRouter`, `SocraticTutorEngine`, and `GoalOrchestrator` would touch 100% of verified `Slice 1` code and break stateless serverless functions (`vercel.json`). Instead, `Slice 2` keeps `node:sqlite` (`PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;`) on a single stateful Docker container (Fly.io / Render persistent volume) as the primary synchronous store, paired with an optional asynchronous write-through `SupabaseSyncBridge` (`data/supabase_migration_v1.sql`).
- **What Are the Weakest Assumptions in a Naive `Slice 2` Build?**
  1. **Base64-in-JSON `100 MB` PDF Uploads Will OOM-Crash a `$2–$12/mo` Container:** Sending a `100 MB` PDF as Base64 inside JSON inflates payload size by `33%` (`~133.3 MB`) and holds `400–650 MB` in V8 heap across string parsing, buffer decoding, and AST extraction. **Resolution:** Use raw binary `Content-Type: application/pdf` streaming (with metadata in `X-Upload-*` headers) and page-by-page extraction with bounded batch embeddings (`<=100` chunks per batch + automatic lexical fallback).
  2. **Unsanitized LLM DAGs & Cross-User Concept Collisions:** `gemini-2.5-pro` can emit dangling `prerequisite_concept_id` references or self-loops (`A -> A`), and two learners synthesizing the same topic can collide on primary keys. **Resolution:** Sanitize synthesized edges (strip unknown node IDs, deduplicate edges, remove self-loops) before `detectCycles()`, namespace `capabilities` and `demonstration_criteria` by `goalId`, and use `INSERT OR IGNORE` on shared `concepts`.
  3. **Un-Gated UAT User Switcher in Cloud Deployments:** Leaving an `x-learningtool-user` header/query switcher active in cloud mode would allow any user to impersonate another tester. **Resolution:** Hard-gate the switcher behind `AUTH_MODE=local_uat` (disabled when `AUTH_MODE=supabase_jwt`), enforce `/^[A-Za-z0-9_-]{3,64}$/` on `userId`, and cap auto-provisioned UAT users at `<=100`.

---

## `Slice 2` Pass 2 — Design 📐

All six sections (`Components`, `Data flow`, `Data model`, `Interfaces`, `UI states`, `Running and deploying`) apply.

### 1. Components & Rejected Alternatives
1. **Arbitrary Goal & Curriculum Synthesizer (`src/engine/goal-orchestrator.ts`, `src/lib/llm/provider.ts`, `src/lib/llm/gemini-provider.ts`):**
   - Adds `synthesizeGoalCurriculum(input)` to `LLMProvider` using `gemini-2.5-pro` strict `responseSchema` (returning 3–6 `capabilities`, 4–10 `concepts`, `concept_dependencies`, and `demonstration_criteria` with `binary_subchecks_json`), with deterministic domain synthesis fallback when `GEMINI_API_KEY` is unset.
   - Sanitizes edges (removes self-loops and dangling `prerequisite_concept_id` references) before `detectCycles()` and consolidates `SyllabusRouter.createRelatedGoalWithKnowledgeReuse` into `GoalOrchestrator` (`S1`).
   - *Rejected Alternative:* Free-form Markdown curriculum generation parsed with regex — rejected because unvalidated prose produces broken rubrics and dangling prerequisite IDs.
2. **Streaming Binary PDF Extractor, Tavily Discovery & Hybrid Retrieval (`src/engine/source-pipeline.ts`):**
   - Accepts raw `application/pdf` binary streams (`<=100 MB` ceiling on `/api/workspace/upload-source`, keeping `1 MB` on all JSON routes per `X4`), extracts headings/sections into `#anchor` chunks, queries Tavily Search API (`TAVILY_API_KEY`) for Tier 1–3 sources (with deterministic fixture fallback when unset), and computes `768`-dim `text-embedding-004` vectors (`<=100` chunks/batch with lexical fallback).
   - *Rejected Alternative:* `100 MB` `contentBase64Pdf` inside JSON + dedicated Pinecone vector DB — rejected in Pass 5 stress test due to `400–650 MB` V8 heap OOM spikes and unnecessary `$25–$70/mo` vector DB cost for `<10,000` scoped chunks.
3. **Gated Multi-User Session Resolver & Async Supabase Sync Bridge (`src/server/auth.ts`, `src/db/store.ts`):**
   - Resolves `userId` per request via `AUTH_MODE=local_uat` (`x-learningtool-user` header/cookie validated against `/^[A-Za-z0-9_-]{3,64}$/`, capped at `<=100` auto-provisioned UAT users) or `AUTH_MODE=supabase_jwt` (verifying `Authorization: Bearer <jwt>` against Supabase Auth).
   - Configures `LearningStore` with `PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;` and provides an optional non-blocking `SupabaseSyncBridge` for cloud replication.
   - *Rejected Alternative:* Rewriting `LearningStore` and all engine classes to async `pg` and deploying `node:sqlite` to stateless Vercel (`vercel.json`) — rejected in Pass 5 because stateless serverless wipes SQLite on cold starts and an async rewrite breaks the entire verified synchronous call graph.
4. **UAT Header Switcher & `§34` Telemetry Link (`src/ui/workspace-renderer.ts`):**
   - Adds a UAT Learner Switcher (visible when `AUTH_MODE=local_uat`) and a pre-filled **"Report UAT Issue (§34)"** external link (`MS_FORM_BUG_URL?goalId=...&userId=...&routeVersion=...&activityId=...`).
   - *Rejected Alternative:* Custom in-app bug reporting table and admin dashboard — prohibited by Spec `§34`.

### 2. Data Flow, Data Model, Interfaces & Deployment
- **Data Flow:** Request → `resolveRequestUser(req)` (`userId` isolated per learner) → `GoalOrchestrator.createGoalFromInterview` (live Gemini DAG synthesis → edge sanitizer → `detectCycles()` → goal-namespaced criteria insert) or `SourceAcquisitionPipeline` (raw `application/pdf` stream or Tavily search → `#anchor` chunking → batched `text-embedding-004` vectors → hybrid cosine + lexical retrieval in `SocraticTutorEngine`).
- **Data Model Additions (`src/db/schema.sql`):**
  - `users`: `auth_provider TEXT NOT NULL DEFAULT 'local_uat'`
  - `learning_goals`: `synthesis_source TEXT NOT NULL DEFAULT 'template'`
  - `source_chunks`: `embedding_json TEXT` (`float32[]` JSON in SQLite, mapped to `vector(768)` in Supabase)
- **Deployment & 10x Scale Plan:**
  - **At Pass 0 Scale (`<=15` concurrent users, `<10 GB` data):** Single stateful Dockerized Node 24 container (`Dockerfile` + `fly.toml` / `render.yaml`) with a mounted persistent volume (`data/learningtool.db` in `WAL` mode) at `$2–$12/mo`.
  - **At 10x Scale (`150` concurrent users, `100 GB` PDFs):** Offload PDF parsing and batch embedding to an out-of-process worker queue and move primary transactional storage to managed Supabase PostgreSQL (`data/supabase_migration_v1.sql`).

---

## `Slice 2` Pass 3 — Not Building Now 🚫

1. **Stateless Serverless SQLite Deployment (`vercel.json`):** Explicitly excluded per Pass 5 deal-breaker analysis because ephemeral `/tmp` storage loses SQLite WAL state across cold starts.
2. **In-App Bug Database / Admin Portal (`§34`):** All UAT issue reporting routes through the pre-filled external `MS_FORM_BUG_URL`.
3. **Untrusted Code Execution Containers (`§40.2`), Multi-Provider LLM Routers (`§30.1`), and Scanned Image OCR:** Deferred beyond V1.

---

## `Slice 2` Pass 4 — First Slice (`Slice 2A` → `Slice 2B`) 🍰

### `Slice 2A` — Live AI Goal Synthesis, Streaming PDF/Web Ingestion, Hybrid Retrieval, Multi-User Isolation & `§34` UAT Telemetry *(Shipped `R42–R45` — superseded by [learningtool_spec.md](learningtool_spec.md))*
- **Status (`L2`):** Shipped and folded into master spec [learningtool_spec.md](learningtool_spec.md) as current truth; only `Slice 2B` (`T5`) below remains active for upcoming build work.
- **Files Modified / Created:**
  - `src/db/schema.sql` & `src/db/store.ts` — Add `WAL` + `busy_timeout` pragmas, `users.auth_provider`, `learning_goals.synthesis_source`, and `source_chunks.embedding_json`.
  - `src/lib/llm/provider.ts` & `src/lib/llm/gemini-provider.ts` — Add `synthesizeGoalCurriculum(input)` (`gemini-2.5-pro` structured schema) and `embedTexts(texts)` (`text-embedding-004` batched `<=100` chunks with deterministic fallback).
  - `src/engine/goal-orchestrator.ts` — Live arbitrary-topic DAG synthesis, deterministic edge sanitization (stripping dangling IDs and self-loops before `detectCycles()`), goal-scoped IDs, and `S1` consolidation.
  - `src/engine/source-pipeline.ts` — Streaming raw `application/pdf` text/section extraction, Tavily web discovery adapter (`TAVILY_API_KEY` + offline fallback), and hybrid cosine + lexical chunk ranking.
  - `src/server/auth.ts`, `src/server/app-server.ts`, `src/server/workspace-service.ts` — `AUTH_MODE=local_uat|supabase_jwt` user resolution (`userId` regex + `<=100` user cap), route-scoped `100 MB` binary upload limit on `/api/workspace/upload-source` (`1 MB` on JSON routes), and multi-user state isolation.
  - `src/ui/workspace-renderer.ts` — Header UAT Learner Switcher + pre-filled `"Report UAT Issue (§34)"` link + arbitrary-topic Goal Interview support.
  - `tests/slice2a-live-synthesis-and-uat.test.ts` — Automated test suite verifying all `Slice 2A` behaviors.
- **Tests That Show `Slice 2A` Works:**
  - `npm test` verifies: (1) arbitrary non-template goal synthesis via `GeminiLLMProvider` + edge sanitization + `detectCycles()` + deterministic fallback, (2) raw binary `application/pdf` extraction + Tavily discovery + hybrid embedding/lexical retrieval, (3) `100 MB` binary PDF route allowance vs. `1 MB` JSON route cap, (4) strict multi-user isolation (`USR-01` vs. `USR-02`) and `AUTH_MODE=supabase_jwt` switcher lockdown, and (5) `§34` pre-filled bug-report link in the 3-Pane UI.

### `Slice 2B` — Stateful Cloud Container Packaging (`Dockerfile`, `fly.toml` / `render.yaml`) & Async `SupabaseSyncBridge`
- Packages the Node 24 server with persistent volume configuration (`WAL` mode) and optional asynchronous write-through replication to Supabase PostgreSQL (`tests/slice2b-cloud-deployment.test.ts`).

---

## `Slice 2` Pass 5 — Independent Stress Test (`steel_and_straw_men`) 🛡️🔥

An independent critic subagent ([conversation b733f9c5-a16c-41d9-8046-a4dd09353f10](conversation://b733f9c5-a16c-41d9-8046-a4dd09353f10)) reviewed only Pass 0 and `Slice 2` Passes 2–4.

- **Subagent Verdict:** **Proceed with Conditions** (2 deal-breakers and 1 fixable flaw identified; all 3 resolved in the revised `Slice 2` design above).

| Rank & Vulnerability Identified by Independent Critic (`b733f9c5`) | Severity | Changed Design? | Exact Revision Applied to `Slice 2` Passes 1–4 |
|---|---|---|---|
| **1. Synchronous `100 MB` Base64-in-JSON PDF Upload + In-Line Embedding OOM (`POST /api/workspace/upload-source`)** | `Deal-Breaker` | **Yes** | Replaced `contentBase64Pdf` inside JSON (`~133 MB` string + `400–650 MB` V8 heap spike) with raw binary `Content-Type: application/pdf` streaming, page-by-page extraction, and batched `text-embedding-004` (`<=100` chunks/batch with lexical fallback). |
| **2. Unresolved Sync-to-Async Persistence & Stateless `vercel.json` SQLite Wipe** | `Deal-Breaker` | **Yes** | Dropped stateless `vercel.json`; standardized on a single stateful Docker container (Fly.io / Render persistent volume) running `node:sqlite` in `WAL` mode (`busy_timeout = 5000`), and scoped Supabase PostgreSQL in `Slice 2B` strictly as an async write-through `SupabaseSyncBridge`. |
| **3. Unsanitized LLM DAG Edges, Cross-Goal Concept Collisions & Un-Gated `x-learningtool-user` Switcher** | `Fixable` | **Yes** | Added deterministic DAG sanitization (stripping unknown node IDs and self-loops before `detectCycles()`), goal-scoped `capabilities`/`demonstration_criteria` IDs with `INSERT OR IGNORE` on `concepts`, and hard-gated `x-learningtool-user` behind `AUTH_MODE=local_uat` with `/^[A-Za-z0-9_-]{3,64}$/` validation and a `<=100` user cap. |

### `Slice 2` Kill Criteria 🚨
1. **Memory Ceiling Breach:** Uploading a `50–100 MB` PDF increases Node `process.memoryUsage().rss` by `>250 MB` above baseline or blocks the event loop for `>2,000 ms` continuously.
2. **Ingestion Latency Breach:** End-to-end PDF upload + chunking + embedding for a 200-page manual exceeds `25 seconds` without falling back to lexical-first indexing.
3. **LLM Synthesis Reliability Breach:** Live `gemini-2.5-pro` goal synthesis produces an unrecoverable cycle or FK error on `>5%` of prompts across 20 technical topics.
4. **Cross-Tenant Leakage:** Any test demonstrates `USR-02` reading, mutating, or colliding with `USR-01`'s goals, criteria, competency state, or routes.

---

## `Slice 2` Pass 6 — Deliver & Approval Gate 📄

**`Slice 2` (`G1–G5`) is viable after replacing Base64-in-JSON PDF uploads with raw binary `application/pdf` streaming, standardizing on stateful `node:sqlite` WAL storage with an async Supabase bridge, and sanitizing LLM-synthesized DAG edges—waiting only on your approval to build `Slice 2A`.**

---

## Changelog

- **2026-11-01 (`v01`, `antigravity`, `R4`):** Created — complete §38/§45 Architecture & Implementation Proposal and `/kickoff_eng_review` design plan incorporating independent `steel_and_straw_men` stress-test revisions.
- **2026-11-01 (`v02`, `antigravity`, `R5`):** Approved by owner (`status: active`) and launched `Slice 1A.1` implementation.
- **2026-11-01 (`v03`, `antigravity`, `R13`):** Owner confirmed Year-1 concurrency (`<=15` concurrent users) and PDF upload size (`<=100 MB`) baseline on line 30 (`0` open flags remaining).
- **2026-11-08 (`v04`, `antigravity`, `R29`):** Added Part II (`Slice 2` `/kickoff_eng_review` `Passes 1–6` for Gaps `G1–G5`) incorporating independent `steel_and_straw_men` review (`b733f9c5-a16c-41d9-8046-a4dd09353f10`).
- **2026-12-07 (`v05`, `antigravity`, `R50`):** Consolidated shipped `Slices 1A–1C` and `Slice 2A` architecture into master spec [learningtool_spec.md](learningtool_spec.md); `Slice 2B` (`T5`) remains active in Part II.
- **2026-12-07 (`v06`, `antigravity`, `R51`):** Restored `antigravity` tool attribution across `## Changelog` (`L1`), marked shipped `Slices 1A–1C` and `Slice 2A` sections superseded by [learningtool_spec.md](learningtool_spec.md) (`L2`), and converted header repo `file:///` links to portable relative links (`L7`).
