/**
 * Dynamic Goal Creation Interview, UAT Domain Templates & DAG Validator
 * (src/engine/goal-orchestrator.ts — Slice 1B)
 * Covers Spec §4.1-4.4, §5A-5A.1, §33 UAT Templates, and Pass 5 Rank 2 & Kill Criterion 3:
 * - Conducts structured Goal Creation Interviews or provisions §33 UAT Templates
 *   (Python CLI, AVIXA CTS-D / Q-SYS / Crestron DSP, PMI PMP).
 * - Validates Concept and Capability dependency graphs with deterministic `detectCycles()`
 *   before writing to the database.
 * - Reuses shared account-wide `Concept Graph` competency states across goals (`0.45-0.46`).
 * - Supports the Human-in-the-Loop Syllabus Confirmation Card (`Pass 5` Kill Criterion 3).
 */

import {
  LEVEL_ORDER,
  detectCycles,
  sanitizeDependencyEdges,
  type CompetencyLevel,
  type DependencyEdge,
  type LearningStore,
} from "../db/store.ts";
import {
  DeterministicRubricProvider,
  type GoalCurriculumSynthesisInput,
  type LLMProvider,
} from "../lib/llm/provider.ts";
import { CompetencyEngine } from "./competency.ts";

export interface ProposedConceptSpec {
  id: string;
  slug: string;
  title: string;
  description: string;
  domain: string;
  targetLevel: Exclude<CompetencyLevel, "unverified">;
  criterionId: string;
  observableRubric: string;
  binarySubchecks: string[];
}

export interface ProposedCapabilitySpec {
  id: string;
  title: string;
  actionDescription: string;
  sequenceOrder: number;
  blockingConceptIds: string[];
  criterionId: string;
  observableRubric: string;
  binarySubchecks: string[];
}

export interface GoalInterviewInput {
  userId: string;
  goalId: string;
  templateId?: "TEMPLATE-PYTHON-CLI" | "TEMPLATE-AV-DSP-QSYS" | "TEMPLATE-PMI-PMP";
  topic?: string;
  title?: string;
  outcomeStatement?: string;
  domainBackgroundNotesUpdate?: string;
  plannedSessionMinutes?: number;
  recommendedWeeklySessions?: number;
  targetDate?: string;
  synthesisSource?: "template" | "custom" | "gemini_live" | "deterministic_fallback";
  sourceExcerpts?: GoalCurriculumSynthesisInput["sourceExcerpts"];
  customConcepts?: ProposedConceptSpec[];
  customConceptEdges?: DependencyEdge[];
  customCapabilities?: ProposedCapabilitySpec[];
  customCapabilityEdges?: DependencyEdge[];
  nowIso: string;
}

export interface GoalCreationResult {
  goalId: string;
  sourceSetId: string;
  title: string;
  outcomeStatement: string;
  synthesisSource: string;
  sanitizedDroppedEdgesCount: number;
  reusedConceptIds: string[];
  skippedFoundationalConceptIds: string[];
  remainingVerificationConceptIds: string[];
  conceptCount: number;
  capabilityCount: number;
  syllabusConfirmationCard: {
    goalId: string;
    confirmedByLearner: boolean;
    proposedCapabilityOrder: string[];
    proposedConceptDagEdges: DependencyEdge[];
  };
}

export const UAT_DOMAIN_TEMPLATES: Record<
  "TEMPLATE-PYTHON-CLI" | "TEMPLATE-AV-DSP-QSYS" | "TEMPLATE-PMI-PMP",
  {
    title: string;
    outcomeStatement: string;
    concepts: ProposedConceptSpec[];
    conceptEdges: DependencyEdge[];
    capabilities: ProposedCapabilitySpec[];
    capabilityEdges: DependencyEdge[];
  }
> = {
  "TEMPLATE-PYTHON-CLI": {
    title: "Python CLI & Automation Scripting in Git Repositories",
    outcomeStatement:
      "Build, version-control, and test idempotent Python command-line automation scripts with argparse and subprocess.",
    concepts: [
      {
        id: "CON-BRANCH-ISOLATION",
        slug: "branch_isolation_and_head",
        title: "Branching, HEAD & Mainline Isolation",
        description: "Creating independent lines of development without mutating main.",
        domain: "git",
        targetLevel: "working_knowledge",
        criterionId: "CRIT-PY-BRANCH-REUSE",
        observableRubric:
          "Explain how feature branches isolate experimental Python automation scripts from main.",
        binarySubchecks: [
          "states_offshoot_or_feature_purpose",
          "states_mainline_isolation_non_impact",
        ],
      },
      {
        id: "CON-PY-VENV",
        slug: "python_virtual_environments",
        title: "Python Virtual Environments & Dependency Pinning",
        description: "Isolating project packages with venv/uv so system Python stays clean.",
        domain: "python",
        targetLevel: "working_knowledge",
        criterionId: "CRIT-PY-VENV",
        observableRubric:
          "Explain why a virtual environment isolates site-packages and how requirements are pinned.",
        binarySubchecks: [
          "explains_site_packages_isolation",
          "explains_reproducible_dependency_lock",
        ],
      },
      {
        id: "CON-PY-ARGPARSE",
        slug: "python_argparse_cli_contracts",
        title: "CLI Argument Parsing & Exit Codes (argparse)",
        description: "Defining positional/optional CLI flags and returning non-zero exit codes on failure.",
        domain: "python",
        targetLevel: "proficiency",
        criterionId: "CRIT-PY-ARGPARSE",
        observableRubric:
          "Design an argparse CLI contract with typed flags and explicit exit codes.",
        binarySubchecks: [
          "defines_argparse_flags",
          "returns_nonzero_exit_code_on_error",
        ],
      },
    ],
    conceptEdges: [
      {
        parentId: "CON-PY-ARGPARSE",
        prerequisiteId: "CON-PY-VENV",
        isBlocking: true,
        requiredLevel: "working_knowledge",
      },
    ],
    capabilities: [
      {
        id: "CAP-PY-ENV-SETUP",
        title: "Bootstrap an Isolated Python Project in Git",
        actionDescription:
          "Create an isolated virtual environment on a dedicated Git feature branch.",
        sequenceOrder: 1,
        blockingConceptIds: ["CON-BRANCH-ISOLATION", "CON-PY-VENV"],
        criterionId: "CRIT-CAP-PY-ENV",
        observableRubric:
          "Set up a feature branch and isolated Python environment without polluting global packages.",
        binarySubchecks: [
          "creates_feature_branch",
          "activates_isolated_venv",
        ],
      },
      {
        id: "CAP-PY-CLI-BUILD",
        title: "Build & Validate an Idempotent Python CLI Tool",
        actionDescription:
          "Implement an argparse CLI script that validates inputs and exits cleanly.",
        sequenceOrder: 2,
        blockingConceptIds: ["CON-PY-VENV", "CON-PY-ARGPARSE"],
        criterionId: "CRIT-CAP-PY-CLI",
        observableRubric:
          "Build a Python CLI tool with structured flags and error exit codes.",
        binarySubchecks: [
          "parses_cli_arguments",
          "handles_errors_with_exit_code",
        ],
      },
    ],
    capabilityEdges: [
      {
        parentId: "CAP-PY-CLI-BUILD",
        prerequisiteId: "CAP-PY-ENV-SETUP",
        isBlocking: true,
        requiredLevel: "working_knowledge",
      },
    ],
  },
  "TEMPLATE-AV-DSP-QSYS": {
    title: "AVIXA CTS-D & Q-SYS / Crestron Audio-DSP System Design",
    outcomeStatement:
      "Design balanced gain structure, acoustic echo cancellation (AEC) signal chains, and deterministic control routing.",
    concepts: [
      {
        id: "CON-DSP-GAIN-STRUCTURE",
        slug: "dsp_gain_structure_headroom",
        title: "Unity Gain Structure, Noise Floor & Clipping Headroom",
        description: "Setting preamp sensitivity and DSP stage levels to maximize SNR without digital clipping.",
        domain: "av_dsp",
        targetLevel: "proficiency",
        criterionId: "CRIT-DSP-GAIN",
        observableRubric:
          "Explain how nominal level, noise floor, and headroom interact across an analog-to-Dante DSP input stage.",
        binarySubchecks: [
          "distinguishes_noise_floor_from_clip_point",
          "sets_preamp_gain_before_digital_trim",
        ],
      },
      {
        id: "CON-DSP-AEC-ROUTING",
        slug: "dsp_acoustic_echo_cancellation_reference",
        title: "Acoustic Echo Cancellation (AEC) Reference Routing",
        description: "Feeding far-end program audio (excluding local mic reinforcement) into the AEC reference.",
        domain: "av_dsp",
        targetLevel: "proficiency",
        criterionId: "CRIT-DSP-AEC",
        observableRubric:
          "Diagnose why routing local voice-lift mics into an AEC reference causes hollow double-talk artifacts.",
        binarySubchecks: [
          "includes_far_end_and_program_in_aec_ref",
          "excludes_local_mic_reinforcement_from_aec_ref",
        ],
      },
    ],
    conceptEdges: [
      {
        parentId: "CON-DSP-AEC-ROUTING",
        prerequisiteId: "CON-DSP-GAIN-STRUCTURE",
        isBlocking: true,
        requiredLevel: "working_knowledge",
      },
    ],
    capabilities: [
      {
        id: "CAP-DSP-CONFERENCE-ROOM",
        title: "Commission a Conference Room DSP Signal Chain",
        actionDescription:
          "Configure mic preamp gain structure and clean AEC reference mixes in Q-SYS / Crestron.",
        sequenceOrder: 1,
        blockingConceptIds: ["CON-DSP-GAIN-STRUCTURE", "CON-DSP-AEC-ROUTING"],
        criterionId: "CRIT-CAP-DSP-ROOM",
        observableRubric:
          "Design and troubleshoot a multi-mic conference room DSP layout with clean AEC referencing.",
        binarySubchecks: [
          "verifies_input_headroom",
          "routes_clean_far_end_aec_reference",
        ],
      },
    ],
    capabilityEdges: [],
  },
  "TEMPLATE-PMI-PMP": {
    title: "PMI PMP Project Governance, Critical Path & Risk Management",
    outcomeStatement:
      "Establish scope baselines, analyze critical-path schedule float, and execute quantitative risk responses.",
    concepts: [
      {
        id: "CON-PMP-WBS-SCOPE",
        slug: "pmp_wbs_deliverable_decomposition",
        title: "Work Breakdown Structure (WBS) & Scope Baseline",
        description: "Decomposing project scope into deliverable-oriented work packages (100% rule).",
        domain: "pmp",
        targetLevel: "working_knowledge",
        criterionId: "CRIT-PMP-WBS",
        observableRubric:
          "Distinguish deliverable-oriented WBS work packages from schedule activities.",
        binarySubchecks: [
          "applies_100_percent_deliverable_rule",
          "distinguishes_work_package_from_activity",
        ],
      },
      {
        id: "CON-PMP-CRITICAL-PATH",
        slug: "pmp_critical_path_and_total_float",
        title: "Critical Path Method (CPM) & Total Float vs. Free Float",
        description: "Calculating early/late dates and identifying zero-total-float paths.",
        domain: "pmp",
        targetLevel: "proficiency",
        criterionId: "CRIT-PMP-CPM",
        observableRubric:
          "Determine how a delay on a non-critical activity affects total float vs. project finish date.",
        binarySubchecks: [
          "identifies_zero_float_critical_path",
          "computes_impact_of_delay_exceeding_float",
        ],
      },
    ],
    conceptEdges: [
      {
        parentId: "CON-PMP-CRITICAL-PATH",
        prerequisiteId: "CON-PMP-WBS-SCOPE",
        isBlocking: true,
        requiredLevel: "working_knowledge",
      },
    ],
    capabilities: [
      {
        id: "CAP-PMP-SCHEDULE-RECOVERY",
        title: "Diagnose Schedule Variance & Recommend Crashing vs. Fast-Tracking",
        actionDescription:
          "Evaluate critical-path delays and select schedule compression without violating governance.",
        sequenceOrder: 1,
        blockingConceptIds: ["CON-PMP-WBS-SCOPE", "CON-PMP-CRITICAL-PATH"],
        criterionId: "CRIT-CAP-PMP-RECOVERY",
        observableRubric:
          "Select between crashing and fast-tracking on a delayed critical path while managing risk.",
        binarySubchecks: [
          "targets_critical_path_activities_only",
          "weighs_cost_of_crashing_vs_rework_risk_of_fast_tracking",
        ],
      },
    ],
    capabilityEdges: [],
  },
};

export class GoalOrchestrator {
  private readonly store: LearningStore;
  private readonly competencyEngine: CompetencyEngine;
  private readonly llm: LLMProvider;

  constructor(
    store: LearningStore,
    competencyEngine: CompetencyEngine,
    llm: LLMProvider = new DeterministicRubricProvider()
  ) {
    this.store = store;
    this.competencyEngine = competencyEngine;
    this.llm = llm;
  }

  /**
   * NotebookLM-style dynamic Goal Creation (`Slice 2A`):
   * - If `templateId` or `customConcepts` is provided, delegates straight to `conductGoalCreationInterview`.
   * - Otherwise synthesizes a custom, cycle-free curriculum DAG + binary grading sub-checks for ANY
   *   arbitrary `topic` / `title` (optionally grounded in uploaded `sourceExcerpts`), runs deterministic
   *   edge sanitization (`sanitizeDependencyEdges`) before `detectCycles`, and persists the goal.
   */
  public async synthesizeAndCreateGoal(
    input: GoalInterviewInput
  ): Promise<GoalCreationResult> {
    if (input.templateId || (input.customConcepts && input.customConcepts.length > 0)) {
      return this.conductGoalCreationInterview(input);
    }

    const topic = (input.topic ?? input.title ?? "").trim();
    if (!topic) {
      throw new Error(
        "Goal creation requires a templateId, customConcepts, or a custom topic/title."
      );
    }

    const userRow = this.store.db
      .prepare(`SELECT domain_background_notes FROM users WHERE id = ?`)
      .get(input.userId) as { domain_background_notes: string } | undefined;

    const existingConceptCatalog = this.store.db
      .prepare(
        `SELECT DISTINCT c.id, c.slug, c.title, c.canonical_domain AS domain
           FROM concepts c
           JOIN goal_concepts gc ON gc.concept_id = c.id
           JOIN learning_goals g ON g.id = gc.goal_id
          WHERE g.user_id = ?
          ORDER BY c.id ASC`
      )
      .all(input.userId) as Array<{ id: string; slug: string; title: string; domain: string }>;

    const fallbackProvider = this.llm.synthesizeGoalCurriculum
      ? null
      : new DeterministicRubricProvider();
    const synthesizer = this.llm.synthesizeGoalCurriculum
      ? this.llm.synthesizeGoalCurriculum.bind(this.llm)
      : fallbackProvider!.synthesizeGoalCurriculum.bind(fallbackProvider);

    const synthesized = await synthesizer({
      topic,
      outcomeStatement: input.outcomeStatement,
      userDomainBackground:
        input.domainBackgroundNotesUpdate ?? userRow?.domain_background_notes ?? "",
      sourceExcerpts: input.sourceExcerpts,
      existingConceptCatalog,
    });

    // Sanitize edges BEFORE detectCycles (`Slice 2A` Pass 5 mitigation):
    // strip self-loops, unknown node IDs, duplicates, and cycle-forming back-edges deterministically.
    const existingConceptEdges = (
      this.store.db
        .prepare(
          `SELECT parent_concept_id AS parentId,
                  prerequisite_concept_id AS prerequisiteId,
                  is_blocking AS isBlocking,
                  default_required_level AS requiredLevel
             FROM concept_dependencies`
        )
        .all() as Array<{
        parentId: string;
        prerequisiteId: string;
        isBlocking: number;
        requiredLevel: Exclude<CompetencyLevel, "unverified">;
      }>
    ).map((e) => ({
      parentId: e.parentId,
      prerequisiteId: e.prerequisiteId,
      isBlocking: Boolean(e.isBlocking),
      requiredLevel: e.requiredLevel,
    }));

    const validConceptIds = new Set<string>([
      ...existingConceptCatalog.map((c) => c.id),
      ...synthesized.concepts.map((c) => c.id),
    ]);
    const conceptEdgeSan = sanitizeDependencyEdges(
      synthesized.conceptEdges,
      validConceptIds,
      existingConceptEdges
    );

    const validCapabilityIds = new Set<string>(synthesized.capabilities.map((c) => c.id));
    const capEdgeSan = sanitizeDependencyEdges(synthesized.capabilityEdges, validCapabilityIds);

    const sanitizedCapabilities: ProposedCapabilitySpec[] = synthesized.capabilities.map((cap) => {
      const rawBlocking = Array.isArray(cap.blockingConceptIds) ? cap.blockingConceptIds : [];
      const validBlocking = rawBlocking.filter((cid) => validConceptIds.has(cid));
      return {
        ...cap,
        blockingConceptIds:
          validBlocking.length > 0
            ? validBlocking
            : synthesized.concepts.slice(0, 1).map((c) => c.id),
      };
    });

    const result = this.conductGoalCreationInterview({
      ...input,
      title: input.title?.trim() || synthesized.title,
      outcomeStatement: input.outcomeStatement?.trim() || synthesized.outcomeStatement,
      synthesisSource: synthesized.synthesisSource,
      customConcepts: synthesized.concepts,
      customConceptEdges: conceptEdgeSan.sanitized,
      customCapabilities: sanitizedCapabilities,
      customCapabilityEdges: capEdgeSan.sanitized,
    });

    return {
      ...result,
      sanitizedDroppedEdgesCount: conceptEdgeSan.droppedCount + capEdgeSan.droppedCount,
    };
  }

  /**
   * Conducts a dynamic Goal Creation Interview (§4.1-4.4) or provisions a §33 UAT template,
   * validates acyclic Concept/Capability DAGs (`detectCycles`), and reuses existing
   * account-wide `Concept Graph` states (`0.45-0.46`).
   */
  public conductGoalCreationInterview(input: GoalInterviewInput): GoalCreationResult {
    const template = input.templateId
      ? UAT_DOMAIN_TEMPLATES[input.templateId]
      : undefined;

    const title = input.title ?? template?.title ?? "Custom Adaptive Learning Goal";
    const outcomeStatement =
      input.outcomeStatement ??
      template?.outcomeStatement ??
      "Demonstrate unaided proficiency across all goal capabilities.";
    const synthesisSource =
      input.synthesisSource ?? (input.templateId ? "template" : "custom");

    const concepts = input.customConcepts ?? template?.concepts ?? [];
    const conceptEdges = input.customConceptEdges ?? template?.conceptEdges ?? [];
    const capabilities = input.customCapabilities ?? template?.capabilities ?? [];
    const capabilityEdges = input.customCapabilityEdges ?? template?.capabilityEdges ?? [];

    if (concepts.length === 0) {
      throw new Error("Goal interview must define at least one target concept.");
    }

    // Validate Capability DAG for cycles before starting transaction (`Pass 5` Rank 2)
    detectCycles(capabilityEdges);

    return this.store.transaction(() => {
      if (input.domainBackgroundNotesUpdate) {
        this.store.db
          .prepare(`UPDATE users SET domain_background_notes = ? WHERE id = ?`)
          .run(input.domainBackgroundNotesUpdate, input.userId);
      }

      const sourceSetId = `SSET-${input.goalId}`;

      this.store.db
        .prepare(
          `INSERT INTO learning_goals
            (id, user_id, title, outcome_statement, target_date, status, template_source_goal_id, synthesis_source, planned_session_minutes, recommended_weekly_sessions, created_at)
           VALUES (?, ?, ?, ?, ?, 'active', ?, ?, ?, ?, ?)`
        )
        .run(
          input.goalId,
          input.userId,
          title,
          outcomeStatement,
          input.targetDate ?? "2026-12-31",
          input.templateId ?? null,
          synthesisSource,
          input.plannedSessionMinutes ?? 25,
          input.recommendedWeeklySessions ?? 3,
          input.nowIso
        );

      this.store.db
        .prepare(
          `INSERT INTO source_sets (id, goal_id, name, policy_notes)
           VALUES (?, ?, ?, ?)`
        )
        .run(
          sourceSetId,
          input.goalId,
          `${title} — Scoped Source Set`,
          "Tier 1/2 official sources auto-trusted; Tier 3 requires learner approval; Tier 4 direct uploads scoped to goal."
        );

      // Link existing primary sources owned by this learner so new goals start with grounded context
      const defaultSources = this.store.db
        .prepare(
          `SELECT id, trust_tier FROM sources WHERE user_id = ? AND trust_tier IN (1, 2) LIMIT 2`
        )
        .all(input.userId) as Array<{ id: string; trust_tier: number }>;
      for (const s of defaultSources) {
        this.store.db
          .prepare(
            `INSERT OR IGNORE INTO source_set_members (source_set_id, source_id, context_role, conflict_note)
             VALUES (?, ?, 'official_primary', '')`
          )
          .run(sourceSetId, s.id);
      }

      const reusedConceptIds: string[] = [];
      const skippedFoundationalConceptIds: string[] = [];
      const remainingVerificationConceptIds: string[] = [];
      const conceptIdMap = new Map<string, string>();

      for (const c of concepts) {
        const existingConcept = this.store.db
          .prepare(`SELECT id FROM concepts WHERE id = ? OR slug = ? LIMIT 1`)
          .get(c.id, c.slug) as { id: string } | undefined;

        const resolvedConceptId = existingConcept ? existingConcept.id : c.id;
        conceptIdMap.set(c.id, resolvedConceptId);

        if (existingConcept) {
          reusedConceptIds.push(resolvedConceptId);
        } else {
          this.store.db
            .prepare(
              `INSERT OR IGNORE INTO concepts (id, slug, title, description, canonical_domain)
               VALUES (?, ?, ?, ?, ?)`
            )
            .run(resolvedConceptId, c.slug, c.title, c.description, c.domain);
        }

        this.store.db
          .prepare(
            `INSERT OR REPLACE INTO goal_concepts (goal_id, concept_id, target_competency_level)
             VALUES (?, ?, ?)`
          )
          .run(input.goalId, resolvedConceptId, c.targetLevel);

        const existingCrit = this.store.db
          .prepare(`SELECT id, goal_id FROM demonstration_criteria WHERE id = ?`)
          .get(c.criterionId) as { id: string; goal_id: string } | undefined;
        const resolvedConceptCritId =
          existingCrit && existingCrit.goal_id !== input.goalId
            ? `${c.criterionId}-${input.goalId}`
            : c.criterionId;

        this.store.db
          .prepare(
            `INSERT OR REPLACE INTO demonstration_criteria
              (id, version, target_type, target_id, goal_id, required_level, observable_behavior_rubric, binary_subchecks_json, requires_unaided, requires_execution_or_description, source_chunk_ids_json)
             VALUES (?, 1, 'concept', ?, ?, ?, ?, ?, 1, 'description', '[]')`
          )
          .run(
            resolvedConceptCritId,
            resolvedConceptId,
            input.goalId,
            c.targetLevel,
            c.observableRubric,
            JSON.stringify(c.binarySubchecks)
          );

        const state = this.competencyEngine.getCompetencyState(
          input.userId,
          "concept",
          resolvedConceptId
        );

        if (state.stateVersion === 0) {
          this.store.db
            .prepare(
              `INSERT OR IGNORE INTO learner_competency_state
                (id, user_id, target_type, target_id, current_level, uncertainty_flag, prerequisite_anomaly_flag, supporting_observation_ids_json, blocking_gap_criterion_ids_json, last_verified_at, retention_due_at, state_version)
               VALUES (?, ?, 'concept', ?, 'unverified', 0, 0, '[]', ?, NULL, NULL, 1)`
            )
            .run(
              `LCS-${input.userId}-${resolvedConceptId}`,
              input.userId,
              resolvedConceptId,
              JSON.stringify([resolvedConceptCritId])
            );
        }

        if (LEVEL_ORDER[state.currentLevel] >= LEVEL_ORDER["working_knowledge"]) {
          skippedFoundationalConceptIds.push(resolvedConceptId);
        } else {
          remainingVerificationConceptIds.push(resolvedConceptId);
        }
      }

      // Add Concept Dependency edges (validates acyclic graph across entire shared Concept Graph!)
      for (const edge of conceptEdges) {
        const mappedParent = conceptIdMap.get(edge.parentId) ?? edge.parentId;
        const mappedPrereq = conceptIdMap.get(edge.prerequisiteId) ?? edge.prerequisiteId;
        if (mappedParent !== mappedPrereq) {
          this.store.addConceptDependency({
            ...edge,
            parentId: mappedParent,
            prerequisiteId: mappedPrereq,
          });
        }
      }

      // Add Capabilities & Capability Criteria (namespacing IDs if template is provisioned more than once)
      const capIdMap = new Map<string, string>();
      for (const cap of capabilities) {
        const existingCap = this.store.db
          .prepare(`SELECT id, goal_id FROM capabilities WHERE id = ?`)
          .get(cap.id) as { id: string; goal_id: string } | undefined;
        const resolvedCapId =
          existingCap && existingCap.goal_id !== input.goalId
            ? `${cap.id}-${input.goalId}`
            : cap.id;
        capIdMap.set(cap.id, resolvedCapId);

        const existingCapCrit = this.store.db
          .prepare(`SELECT id, goal_id FROM demonstration_criteria WHERE id = ?`)
          .get(cap.criterionId) as { id: string; goal_id: string } | undefined;
        const resolvedCapCritId =
          existingCapCrit && existingCapCrit.goal_id !== input.goalId
            ? `${cap.criterionId}-${input.goalId}`
            : cap.criterionId;

        this.store.db
          .prepare(
            `INSERT OR REPLACE INTO capabilities (id, goal_id, title, action_description, sequence_order)
             VALUES (?, ?, ?, ?, ?)`
          )
          .run(resolvedCapId, input.goalId, cap.title, cap.actionDescription, cap.sequenceOrder);

        for (const bcId of cap.blockingConceptIds) {
          const mappedBcId = conceptIdMap.get(bcId) ?? bcId;
          this.store.db
            .prepare(
              `INSERT OR REPLACE INTO capability_concepts
                (capability_id, concept_id, is_blocking, required_concept_level)
               VALUES (?, ?, 1, 'working_knowledge')`
            )
            .run(resolvedCapId, mappedBcId);
        }

        this.store.db
          .prepare(
            `INSERT OR REPLACE INTO demonstration_criteria
              (id, version, target_type, target_id, goal_id, required_level, observable_behavior_rubric, binary_subchecks_json, requires_unaided, requires_execution_or_description, source_chunk_ids_json)
             VALUES (?, 1, 'capability', ?, ?, 'proficiency', ?, ?, 1, 'command_or_artifact', '[]')`
          )
          .run(
            resolvedCapCritId,
            resolvedCapId,
            input.goalId,
            cap.observableRubric,
            JSON.stringify(cap.binarySubchecks)
          );

        this.store.db
          .prepare(
            `INSERT OR IGNORE INTO learner_competency_state
              (id, user_id, target_type, target_id, current_level, uncertainty_flag, prerequisite_anomaly_flag, supporting_observation_ids_json, blocking_gap_criterion_ids_json, last_verified_at, retention_due_at, state_version)
             VALUES (?, ?, 'capability', ?, 'unverified', 0, 0, '[]', ?, NULL, NULL, 1)`
          )
          .run(
            `LCS-${input.userId}-${resolvedCapId}`,
            input.userId,
            resolvedCapId,
            JSON.stringify([resolvedCapCritId])
          );
      }

      for (const ce of capabilityEdges) {
        const parentCapId = capIdMap.get(ce.parentId) ?? ce.parentId;
        const prereqCapId = capIdMap.get(ce.prerequisiteId) ?? ce.prerequisiteId;
        this.store.db
          .prepare(
            `INSERT OR REPLACE INTO capability_dependencies
              (capability_id, prerequisite_capability_id, is_blocking, required_level)
             VALUES (?, ?, ?, ?)`
          )
          .run(
            parentCapId,
            prereqCapId,
            ce.isBlocking ? 1 : 0,
            ce.requiredLevel
          );
      }

      // Initialize Engagement State (§16.1)
      this.store.db
        .prepare(
          `INSERT OR REPLACE INTO learning_engagement_state
            (user_id, goal_id, planned_sessions, actual_sessions, typical_duration_minutes, consecutive_deferrals, days_since_last_session, retention_verification_due, goal_review_recommended, goal_review_reasons_json, plan_version)
           VALUES (?, ?, ?, 0, ?, 0, 0, 0, 0, '[]', 1)`
        )
        .run(
          input.userId,
          input.goalId,
          input.recommendedWeeklySessions ?? 3,
          input.plannedSessionMinutes ?? 25
        );

      const initialCapabilityPath = capabilities.map((cap) => ({
        capabilityId: capIdMap.get(cap.id) ?? cap.id,
        title: cap.title,
        status: "unverified" as CompetencyLevel,
        prerequisiteReady: cap.blockingConceptIds.every((cid) =>
          skippedFoundationalConceptIds.includes(cid)
        ),
      }));

      const topPriorities = remainingVerificationConceptIds.slice(0, 3);
      const firstCapId = capabilities[0] ? capIdMap.get(capabilities[0].id) ?? capabilities[0].id : undefined;
      const activeNodeId =
        firstCapId ?? remainingVerificationConceptIds[0] ?? concepts[0].id;

      this.store.db
        .prepare(
          `INSERT INTO living_syllabus_routes
            (goal_id, route_version, active_node_type, active_node_id, top_priorities_json, capability_path_json, active_remediation_detour_json, deep_dive_branches_json, drift_alert_active, drift_alert_message, updated_at)
           VALUES (?, 1, ?, ?, ?, ?, NULL, '[]', 0, '', ?)`
        )
        .run(
          input.goalId,
          capabilities.length > 0 ? "capability" : "concept",
          activeNodeId,
          JSON.stringify(topPriorities),
          JSON.stringify(initialCapabilityPath),
          input.nowIso
        );

      this.store.db
        .prepare(
          `INSERT INTO route_revisions
            (id, goal_id, route_version, trigger_type, trigger_ref_id, human_summary, created_at)
           VALUES (?, ?, 1, 'cross_goal_reuse', ?, ?, ?)`
        )
        .run(
          `RREV-${input.goalId}-1`,
          input.goalId,
          input.goalId,
          `Created goal '${title}'. Reused shared concepts: [${reusedConceptIds.join(", ") || "none"}]; skipped foundational instruction for: [${skippedFoundationalConceptIds.join(", ") || "none"}].`,
          input.nowIso
        );

      return {
        goalId: input.goalId,
        sourceSetId,
        title,
        outcomeStatement,
        synthesisSource,
        sanitizedDroppedEdgesCount: 0,
        reusedConceptIds,
        skippedFoundationalConceptIds,
        remainingVerificationConceptIds,
        conceptCount: concepts.length,
        capabilityCount: capabilities.length,
        syllabusConfirmationCard: {
          goalId: input.goalId,
          confirmedByLearner: true,
          proposedCapabilityOrder: capabilities.map((c) => c.id),
          proposedConceptDagEdges: conceptEdges,
        },
      };
    });
  }
}
