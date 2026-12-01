/**
 * Seed Git & GitHub Proficiency Goal, Shared Concept DAG, Criteria & Tier 1-4 Corpus
 * (src/db/seed-git-goal.ts)
 * Loads `data/phase0_git_fixtures.json` and populates the relational schema.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { LearningStore, detectCycles, type DependencyEdge } from "./store.ts";
import { computeDeterministicEmbedding } from "../lib/llm/provider.ts";

export interface SeededGitEnvironment {
  userId: string;
  primaryGoalId: string;
  sourceSetId: string;
  fixtureData: Record<string, unknown>;
}

let cachedFixtureData: Record<string, unknown> | null = null;

export function seedGitLearningEnvironment(
  store: LearningStore,
  nowIso = "2026-11-01T20:00:00Z"
): SeededGitEnvironment {
  if (cachedFixtureData === null) {
    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    const fixturePath = path.resolve(__dirname, "../../data/phase0_git_fixtures.json");
    cachedFixtureData = JSON.parse(fs.readFileSync(fixturePath, "utf8")) as Record<
      string,
      unknown
    >;
  }
  const fixtureData = cachedFixtureData;

  const userId = "USR-PRIMARY-01";
  const primaryGoalId = "GOAL-GIT-PROFICIENCY";
  const sourceSetId = "SSET-GIT-CORE";

  const existingUser = store.db
    .prepare(`SELECT id FROM users WHERE id = ?`)
    .get(userId) as { id: string } | undefined;

  if (existingUser) {
    return {
      userId,
      primaryGoalId,
      sourceSetId,
      fixtureData,
    };
  }

  store.transaction(() => {
    // 1. Seed User with Audio-DSP prior-domain background note (Phase 0 0.15)
    store.db
      .prepare(
        `INSERT INTO users (id, email, passkey_credential_id, domain_background_notes, created_at)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(
        userId,
        "owner@learningtool.local",
        "PK-WEBAUTHN-01",
        "Audio DSP engineer: in DSP hardware workflows, 'push' sends an offline config directly to live running hardware and 'pull' downloads live device state to the workstation.",
        nowIso
      );

    // 2. Seed Shared Concept Graph (§5A)
    const concepts = [
      {
        id: "CON-VCS-ARCH",
        slug: "git_architecture_and_staging",
        title: "Git Architecture & Staging Area (Index)",
        description: "Working directory, staging area (index), and local commit repository.",
        domain: "git",
      },
      {
        id: "CON-COMMITS",
        slug: "staging_and_committing",
        title: "Staging & Committing Snapshots",
        description: "Tracking file changes with git add and creating atomic commits.",
        domain: "git",
      },
      {
        id: "CON-BRANCH-ISOLATION",
        slug: "branch_isolation_and_head",
        title: "Branching, HEAD & Mainline Isolation",
        description: "Creating independent lines of development without mutating main.",
        domain: "git",
      },
      {
        id: "CON-MERGE-CONFLICTS",
        slug: "merging_and_conflict_resolution",
        title: "Merging & Competing Line Conflict Resolution",
        description: "Three-way merges, fast-forward merges, and resolving competing same-line edits.",
        domain: "git",
      },
      {
        id: "CON-REMOTE-FORK",
        slug: "remote_fork_origin_upstream",
        title: "Remotes, Forking, Origin vs. Upstream",
        description: "Distinguishing personal remote fork (origin) from upstream maintainer repository.",
        domain: "github",
      },
      {
        id: "CON-PULL-REQUESTS",
        slug: "pull_request_review_lifecycle",
        title: "Pull Request Purpose, Draft PRs & Code Review",
        description: "Proposing, reviewing, and discussing branch changes before integration (not live deployment).",
        domain: "github",
      },
      {
        id: "CON-REBASE",
        slug: "git_rebasing_and_history_rewriting",
        title: "Rebasing & Shared History Safety",
        description: "Replaying commits onto a new base, new SHA hashes, and why rebasing shared history is dangerous.",
        domain: "git",
      },
    ];

    const insertConcept = store.db.prepare(
      `INSERT INTO concepts (id, slug, title, description, canonical_domain)
       VALUES (?, ?, ?, ?, ?)`
    );
    for (const c of concepts) {
      insertConcept.run(c.id, c.slug, c.title, c.description, c.domain);
    }

    // 3. Seed Directed Concept Dependencies (§5A.1) and verify acyclic
    const conceptEdges: DependencyEdge[] = [
      {
        parentId: "CON-COMMITS",
        prerequisiteId: "CON-VCS-ARCH",
        isBlocking: true,
        requiredLevel: "working_knowledge",
      },
      {
        parentId: "CON-BRANCH-ISOLATION",
        prerequisiteId: "CON-COMMITS",
        isBlocking: true,
        requiredLevel: "working_knowledge",
      },
      {
        parentId: "CON-MERGE-CONFLICTS",
        prerequisiteId: "CON-BRANCH-ISOLATION",
        isBlocking: true,
        requiredLevel: "working_knowledge",
      },
      {
        parentId: "CON-REMOTE-FORK",
        prerequisiteId: "CON-BRANCH-ISOLATION",
        isBlocking: true,
        requiredLevel: "working_knowledge",
      },
      {
        parentId: "CON-PULL-REQUESTS",
        prerequisiteId: "CON-REMOTE-FORK",
        isBlocking: true,
        requiredLevel: "working_knowledge",
      },
      {
        parentId: "CON-REBASE",
        prerequisiteId: "CON-BRANCH-ISOLATION",
        isBlocking: true,
        requiredLevel: "proficiency",
      },
      {
        parentId: "CON-REBASE",
        prerequisiteId: "CON-MERGE-CONFLICTS",
        isBlocking: true,
        requiredLevel: "working_knowledge",
      },
    ];

    for (const edge of conceptEdges) {
      store.addConceptDependency(edge);
    }

    // 4. Seed Tier 1-4 Sources from `data/phase0_git_fixtures.json` (§18-21)
    const insertSource = store.db.prepare(
      `INSERT INTO sources
        (id, user_id, canonical_url, title, publisher, trust_tier, approval_status, content_hash, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const insertChunk = store.db.prepare(
      `INSERT INTO source_chunks (id, source_id, section_heading, anchor_slug, content_markdown, embedding_json)
       VALUES (?, ?, ?, ?, ?, ?)`
    );

    const corpus = fixtureData.source_corpus as Array<{
      source_id: string;
      tier: number;
      title: string;
      publisher: string;
      url: string;
      auto_trusted: boolean;
      key_facts?: string[];
      conflict_hook_section_21?: string;
    }>;

    for (const src of corpus) {
      const approvalStatus = src.auto_trusted ? "auto_accepted" : "approved";
      insertSource.run(
        src.source_id,
        userId,
        src.url,
        src.title,
        src.publisher,
        src.tier,
        approvalStatus,
        `HASH-${src.source_id}`,
        nowIso
      );

      const facts = src.key_facts ?? [src.conflict_hook_section_21 ?? ""];
      facts.forEach((fact, idx) => {
        const anchorSlug =
          src.source_id === "SRC-T1-GH-PR" && idx === 0
            ? "draft-pull-requests"
            : `section-${idx + 1}`;
        const heading =
          src.source_id === "SRC-T1-GH-PR" && idx === 0
            ? "Draft pull requests"
            : `${src.title} — Section ${idx + 1}`;
        const embJson = JSON.stringify(
          computeDeterministicEmbedding(`${src.title} ${heading} ${fact}`, 64)
        );
        insertChunk.run(
          `CHK-${src.source_id}-${idx + 1}`,
          src.source_id,
          heading,
          anchorSlug,
          fact,
          embJson
        );
      });
    }

    // 5. Seed Primary Learning Goal (§4)
    store.db
      .prepare(
        `INSERT INTO learning_goals
          (id, user_id, title, outcome_statement, target_date, status, template_source_goal_id, planned_session_minutes, recommended_weekly_sessions, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        primaryGoalId,
        userId,
        "Git & GitHub Proficiency",
        "Understand Git and GitHub sufficiently to use them confidently in normal development workflows.",
        "2026-12-15",
        "active",
        null,
        25,
        3,
        nowIso
      );

    // 6. Seed Scoped Source Set (§20B, §21)
    store.db
      .prepare(
        `INSERT INTO source_sets (id, goal_id, name, policy_notes)
         VALUES (?, ?, ?, ?)`
      )
      .run(
        sourceSetId,
        primaryGoalId,
        "Git & GitHub Official + Conflict Comparison Set",
        "Primary Tier 1/2 sources auto-trusted; Tier 3 Atlassian workflow comparison included to surface §21 rebase vs. merge team policy trade-offs."
      );

    const insertSetMember = store.db.prepare(
      `INSERT INTO source_set_members (source_set_id, source_id, context_role, conflict_note)
       VALUES (?, ?, ?, ?)`
    );
    insertSetMember.run(sourceSetId, "SRC-T1-GH-PR", "official_primary", "");
    insertSetMember.run(sourceSetId, "SRC-T1-GIT-REBASE", "official_primary", "");
    insertSetMember.run(sourceSetId, "SRC-T2-PROGIT", "official_primary", "");
    insertSetMember.run(
      sourceSetId,
      "SRC-T3-CONFLICT-BLOG",
      "industry_practice",
      "§21 Conflict: Official Git allows rebasing unpushed local history (Pro Git), whereas some enterprise teams enforce merge-commit-only policies for auditability."
    );
    insertSetMember.run(sourceSetId, "SRC-T4-LEARNER-DSP", "learner_context", "");

    // 7. Seed Capabilities & Dependencies (§4.3-4.4, §5A.1)
    const capabilities = [
      {
        id: "CAP-LOCAL-REPO",
        title: "Work Confidently in a Local Repository",
        desc: "Stage, inspect, and commit changes cleanly in a local Git repository.",
        order: 1,
        concepts: ["CON-VCS-ARCH", "CON-COMMITS"],
      },
      {
        id: "CAP-BRANCH-MERGE",
        title: "Work Effectively with Branches & Resolve Conflicts",
        desc: "Isolate feature work on branches, merge changes, and resolve competing line conflicts.",
        order: 2,
        concepts: ["CON-BRANCH-ISOLATION", "CON-MERGE-CONFLICTS"],
      },
      {
        id: "CAP-REMOTE-PR",
        title: "Collaborate Through a Remote Repository & Pull Requests",
        desc: "Fork, clone, push a feature branch to origin, and open/manage a Pull Request.",
        order: 3,
        concepts: ["CON-REMOTE-FORK", "CON-PULL-REQUESTS"],
      },
      {
        id: "CAP-SAFE-HISTORY",
        title: "Maintain & Recover History Safely (Rebase vs. Merge)",
        desc: "Decide when to rebase vs. merge without corrupting shared remote history.",
        order: 4,
        concepts: ["CON-REBASE"],
      },
    ];

    const insertCap = store.db.prepare(
      `INSERT INTO capabilities (id, goal_id, title, action_description, sequence_order)
       VALUES (?, ?, ?, ?, ?)`
    );
    const insertCapConcept = store.db.prepare(
      `INSERT INTO capability_concepts (capability_id, concept_id, is_blocking, required_concept_level)
       VALUES (?, ?, 1, 'working_knowledge')`
    );

    for (const cap of capabilities) {
      insertCap.run(cap.id, primaryGoalId, cap.title, cap.desc, cap.order);
      for (const cid of cap.concepts) {
        insertCapConcept.run(cap.id, cid);
      }
    }

    const capEdges: DependencyEdge[] = [
      {
        parentId: "CAP-BRANCH-MERGE",
        prerequisiteId: "CAP-LOCAL-REPO",
        isBlocking: true,
        requiredLevel: "working_knowledge",
      },
      {
        parentId: "CAP-REMOTE-PR",
        prerequisiteId: "CAP-BRANCH-MERGE",
        isBlocking: true,
        requiredLevel: "working_knowledge",
      },
      {
        parentId: "CAP-SAFE-HISTORY",
        prerequisiteId: "CAP-BRANCH-MERGE",
        isBlocking: true,
        requiredLevel: "proficiency",
      },
    ];
    detectCycles(capEdges);

    const insertCapDep = store.db.prepare(
      `INSERT INTO capability_dependencies (capability_id, prerequisite_capability_id, is_blocking, required_level)
       VALUES (?, ?, ?, ?)`
    );
    for (const ce of capEdges) {
      insertCapDep.run(
        ce.parentId,
        ce.prerequisiteId,
        ce.isBlocking ? 1 : 0,
        ce.requiredLevel
      );
    }

    // 8. Seed Goal Concepts & Initial Unverified Learner Competency States (§7, §27.1)
    const insertGoalConcept = store.db.prepare(
      `INSERT INTO goal_concepts (goal_id, concept_id, target_competency_level)
       VALUES (?, ?, ?)`
    );
    const insertCompState = store.db.prepare(
      `INSERT INTO learner_competency_state
        (id, user_id, target_type, target_id, current_level, uncertainty_flag, prerequisite_anomaly_flag, supporting_observation_ids_json, blocking_gap_criterion_ids_json, last_verified_at, retention_due_at, state_version)
       VALUES (?, ?, ?, ?, 'unverified', 0, 0, '[]', '[]', NULL, NULL, 1)`
    );

    for (const c of concepts) {
      const targetLevel = c.id === "CON-REBASE" ? "working_knowledge" : "proficiency";
      insertGoalConcept.run(primaryGoalId, c.id, targetLevel);
      insertCompState.run(`LCS-${userId}-${c.id}`, userId, "concept", c.id);
    }
    for (const cap of capabilities) {
      insertCompState.run(`LCS-${userId}-${cap.id}`, userId, "capability", cap.id);
    }

    // 9. Seed Versioned Demonstration Criteria with Binary Sub-Checks (§5B.1-5B.2)
    const criteria = [
      {
        id: "CRIT-VCS-ARCH",
        targetType: "concept",
        targetId: "CON-VCS-ARCH",
        level: "working_knowledge",
        rubric: "Explain the staging area (index) as an intermediate preparation zone between working directory edits and commits.",
        subchecks: ["identifies_intermediate_holding_zone", "distinguishes_working_dir_from_commit"],
        chunks: ["CHK-SRC-T2-PROGIT-1"],
      },
      {
        id: "CRIT-COMMITS",
        targetType: "concept",
        targetId: "CON-COMMITS",
        level: "working_knowledge",
        rubric: "Explain that modified tracked files stay unstaged in the working directory until git add stages them for git commit.",
        subchecks: ["states_tracked_edit_unstaged_until_git_add", "links_git_add_to_commit_snapshot"],
        chunks: ["CHK-SRC-T2-PROGIT-1"],
      },
      {
        id: "CRIT-BRANCH-ISOLATION",
        targetType: "concept",
        targetId: "CON-BRANCH-ISOLATION",
        level: "proficiency",
        rubric: "Explain a branch both as a line of development for feature/fix work AND that commits on the branch are isolated from main until merged.",
        subchecks: ["states_offshoot_or_feature_purpose", "states_mainline_isolation_non_impact"],
        chunks: ["CHK-SRC-T2-PROGIT-1"],
      },
      {
        id: "CRIT-MERGE-CONFLICTS",
        targetType: "concept",
        targetId: "CON-MERGE-CONFLICTS",
        level: "proficiency",
        rubric: "Identify competing edits to the same lines across branches and explain how to resolve conflict markers and commit the resolution.",
        subchecks: ["identifies_competing_same_line_edits", "explains_manual_marker_resolution_and_commit"],
        chunks: ["CHK-SRC-T2-PROGIT-2"],
      },
      {
        id: "CRIT-REMOTE-FORK",
        targetType: "concept",
        targetId: "CON-REMOTE-FORK",
        level: "working_knowledge",
        rubric: "Distinguish forking an upstream repository to a personal GitHub copy (origin) from pushing directly to the maintainer's upstream main branch.",
        subchecks: ["distinguishes_fork_origin_from_upstream", "explains_push_targets_own_fork_branch"],
        chunks: ["CHK-SRC-T1-GH-PR-1"],
      },
      {
        id: "CRIT-PULL-REQUESTS",
        targetType: "concept",
        targetId: "CON-PULL-REQUESTS",
        level: "proficiency",
        rubric: "Explain that a Pull Request proposes and reviews branch changes prior to merge (not live hardware/production deployment) and how Draft PRs suppress code-owner review until marked ready.",
        subchecks: ["distinguishes_pr_review_from_live_deployment", "explains_draft_pr_merge_and_review_behavior"],
        chunks: ["CHK-SRC-T1-GH-PR-1", "CHK-SRC-T1-GH-PR-2", "CHK-SRC-T1-GH-PR-3"],
      },
      {
        id: "CRIT-REBASE",
        targetType: "concept",
        targetId: "CON-REBASE",
        level: "working_knowledge",
        rubric: "Explain that git rebase replays commits onto a new base creating new SHA hashes, why rebasing shared public history breaks collaborators, and when local cleanup rebase vs. merge is appropriate.",
        subchecks: ["explains_commit_replay_and_new_hashes", "explains_shared_remote_history_hazard"],
        chunks: ["CHK-SRC-T1-GIT-REBASE-1", "CHK-SRC-T2-PROGIT-1", "CHK-SRC-T3-CONFLICT-BLOG-1"],
      },
      {
        id: "CRIT-CAP-REMOTE-PR",
        targetType: "capability",
        targetId: "CAP-REMOTE-PR",
        level: "proficiency",
        rubric: "Independently sequence an open-source documentation fix workflow: fork to personal account, clone/create isolated branch, stage and commit fix, push to origin fork, and open a Pull Request against upstream.",
        subchecks: [
          "step_fork_and_clone_personal_copy",
          "step_create_isolated_feature_branch",
          "step_edit_stage_and_commit_locally",
          "step_push_origin_and_open_upstream_pr",
        ],
        chunks: ["CHK-SRC-T1-GH-PR-1", "CHK-SRC-T2-PROGIT-1"],
      },
    ];

    const insertCriterion = store.db.prepare(
      `INSERT INTO demonstration_criteria
        (id, version, target_type, target_id, goal_id, required_level, observable_behavior_rubric, binary_subchecks_json, requires_unaided, requires_execution_or_description, source_chunk_ids_json)
       VALUES (?, 1, ?, ?, ?, ?, ?, ?, 1, 'command_or_artifact', ?)`
    );

    for (const cr of criteria) {
      insertCriterion.run(
        cr.id,
        cr.targetType,
        cr.targetId,
        primaryGoalId,
        cr.level,
        cr.rubric,
        JSON.stringify(cr.subchecks),
        JSON.stringify(cr.chunks)
      );
    }

    // 10. Seed Initial Engagement State & Living Syllabus Route (§16.1, §23.4)
    store.db
      .prepare(
        `INSERT INTO learning_engagement_state
          (user_id, goal_id, plan_version, window_days, planned_sessions, actual_sessions, typical_duration_minutes, abandoned_count, consecutive_deferrals, days_since_last_session, retention_verification_due, goal_review_recommended, goal_review_reasons_json)
         VALUES (?, ?, 1, 14, 6, 0, 25, 0, 0, 0, 0, 0, '[]')`
      )
      .run(userId, primaryGoalId);

    const initialTopPriorities = ["CON-VCS-ARCH", "CON-COMMITS", "CON-BRANCH-ISOLATION"];
    const initialCapPath = capabilities.map((c) => ({
      capabilityId: c.id,
      title: c.title,
      status: "unverified",
      prerequisiteReady: c.id === "CAP-LOCAL-REPO",
    }));

    store.db
      .prepare(
        `INSERT INTO living_syllabus_routes
          (goal_id, route_version, active_node_type, active_node_id, top_priorities_json, capability_path_json, active_remediation_detour_json, deep_dive_branches_json, drift_alert_active, drift_alert_message, updated_at)
         VALUES (?, 1, 'capability', 'CAP-LOCAL-REPO', ?, ?, NULL, '[]', 0, '', ?)`
      )
      .run(
        primaryGoalId,
        JSON.stringify(initialTopPriorities),
        JSON.stringify(initialCapPath),
        nowIso
      );

    store.db
      .prepare(
        `INSERT INTO route_revisions
          (id, goal_id, route_version, trigger_type, trigger_ref_id, human_summary, created_at)
         VALUES ('RREV-INIT-1', ?, 1, 'initial_seed', 'SEED', 'Initialized Git & GitHub Proficiency route awaiting baseline diagnostic.', ?)`
      )
      .run(primaryGoalId, nowIso);
  });

  return {
    userId,
    primaryGoalId,
    sourceSetId,
    fixtureData,
  };
}
