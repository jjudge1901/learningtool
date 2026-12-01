/**
 * Thin Single-Provider LLM Abstraction (src/lib/llm/provider.ts)
 * Covers Spec §30, §30.1, §31 & Pass 5 De-Risk revisions:
 * - Fast conversational turns use `gemini-2.5-flash` (<1.5s target).
 * - Terminal criterion evaluations use `gemini-2.5-pro` structured binary sub-checks.
 * - Includes `DeterministicRubricProvider` for reproducible CI/fixture execution
 *   and adversarial paraphrase testing, plus `GeminiLLMProvider` for live API calls.
 */

import crypto from "node:crypto";

export interface SubcheckEvaluationResult {
  criterionId: string;
  subcheckResults: Record<string, boolean>;
  observationStatus: "demonstrated" | "partial" | "contradicted" | "untested";
  misconceptionTag: string;
  blockingPrerequisiteConceptId: string | null;
  rationale: string;
}

export interface SocraticTurnInput {
  learnerUtterance: string;
  conceptId: string;
  criterionId: string;
  requiredSubchecks: string[];
  satisfiedSubchecks: string[];
  missingSubchecks: string[];
  socraticStage:
    | "diagnose_error"
    | "guiding_question"
    | "progressive_hint"
    | "reframe_analogy"
    | "prerequisite_decomposition"
    | "direct_explanation_assisted";
  sourceChunks: Array<{
    chunkId: string;
    sourceTitle: string;
    publisher: string;
    trustTier: number;
    canonicalUrl: string;
    sectionHeading: string;
    anchorSlug: string;
    contentMarkdown: string;
  }>;
  conflictNotes: string[];
  userDomainBackground: string;
}

export interface CitationMarker {
  chunkId: string;
  sourceTitle: string;
  publisher: string;
  trustTier: number;
  sectionHeading: string;
  directUrlWithAnchor: string;
}

export function formatChunksToCitations(
  chunks: SocraticTurnInput["sourceChunks"]
): CitationMarker[] {
  return chunks.map((chk) => ({
    chunkId: chk.chunkId,
    sourceTitle: chk.sourceTitle,
    publisher: chk.publisher,
    trustTier: chk.trustTier,
    sectionHeading: chk.sectionHeading,
    directUrlWithAnchor: `${chk.canonicalUrl}#${chk.anchorSlug}`,
  }));
}

export interface SocraticTurnOutput {
  modelUsed: "gemini-2.5-flash" | "gemini-2.5-pro";
  tutorMessage: string;
  socraticStage: SocraticTurnInput["socraticStage"];
  revealedFullSolution: boolean;
  citations: CitationMarker[];
  surfacedConflictNote: string | null;
  latencyMs: number;
}

export interface GoalCurriculumSynthesisInput {
  topic: string;
  outcomeStatement?: string;
  userDomainBackground?: string;
  sourceExcerpts?: Array<{
    title: string;
    sectionHeading: string;
    contentMarkdown: string;
  }>;
  existingConceptCatalog?: Array<{
    id: string;
    slug: string;
    title: string;
    domain: string;
  }>;
}

export interface SynthesizedConceptNode {
  id: string;
  slug: string;
  title: string;
  description: string;
  domain: string;
  targetLevel: "awareness" | "working_knowledge" | "proficiency" | "mastery";
  criterionId: string;
  observableRubric: string;
  binarySubchecks: string[];
}

export interface SynthesizedCapabilityNode {
  id: string;
  title: string;
  actionDescription: string;
  sequenceOrder: number;
  blockingConceptIds: string[];
  criterionId: string;
  observableRubric: string;
  binarySubchecks: string[];
}

export interface SynthesizedDependencyEdge {
  parentId: string;
  prerequisiteId: string;
  isBlocking: boolean;
  requiredLevel: "awareness" | "working_knowledge" | "proficiency" | "mastery";
}

export interface SynthesizedGoalCurriculum {
  title: string;
  outcomeStatement: string;
  domain: string;
  synthesisSource: "gemini_live" | "deterministic_fallback";
  concepts: SynthesizedConceptNode[];
  conceptEdges: SynthesizedDependencyEdge[];
  capabilities: SynthesizedCapabilityNode[];
  capabilityEdges: SynthesizedDependencyEdge[];
}

/**
 * Computes a deterministic, normalized fixed-dimension feature-hashing embedding vector
 * from text tokens (used as an offline fallback when Gemini `text-embedding-004` is unavailable).
 */
export function computeDeterministicEmbedding(text: string, dims = 64): number[] {
  const vec = new Array<number>(dims).fill(0);
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2);

  for (const tok of tokens) {
    let hash = 2166136261;
    for (let i = 0; i < tok.length; i++) {
      hash ^= tok.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const idx = Math.abs(hash) % dims;
    const sign = (hash & 1) === 0 ? 1 : -1;
    vec[idx] += sign;
  }

  const norm = Math.sqrt(vec.reduce((acc, v) => acc + v * v, 0));
  if (norm === 0) {
    return vec;
  }
  return vec.map((v) => Number((v / norm).toFixed(6)));
}

/**
 * Cosine similarity between two equal-length numeric embedding vectors (`[-1, 1]`).
 */
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || a.length !== b.length) {
    return 0;
  }
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

export interface LLMProvider {
  evaluateCriterionAttempt(params: {
    criterionId: string;
    requiredSubchecks: string[];
    learnerUtterance: string;
    userDomainBackground: string;
  }): Promise<SubcheckEvaluationResult>;

  generateSocraticTurn(input: SocraticTurnInput): Promise<SocraticTurnOutput>;

  synthesizeGoalCurriculum?(
    input: GoalCurriculumSynthesisInput
  ): Promise<SynthesizedGoalCurriculum>;

  embedTexts?(texts: string[]): Promise<number[][]>;
}

/**
 * Deterministic Rubric & Socratic Provider used for headless verification
 * against `data/phase0_git_fixtures.json` and paraphrase consistency checks.
 */
export class DeterministicRubricProvider implements LLMProvider {
  public async evaluateCriterionAttempt(params: {
    criterionId: string;
    requiredSubchecks: string[];
    learnerUtterance: string;
    userDomainBackground: string;
  }): Promise<SubcheckEvaluationResult> {
    const text = params.learnerUtterance.toLowerCase().trim();
    const subcheckResults: Record<string, boolean> = {};
    for (const sc of params.requiredSubchecks) {
      subcheckResults[sc] = false;
    }

    // Handle explicit "I have no idea" / blank / stuck utterance (Phase 0 0.48)
    if (
      text === "i have no idea" ||
      text.includes("no idea") ||
      text.includes("don't know where to start") ||
      text.length === 0
    ) {
      return {
        criterionId: params.criterionId,
        subcheckResults,
        observationStatus: "untested",
        misconceptionTag: "",
        blockingPrerequisiteConceptId:
          params.criterionId === "CRIT-CAP-REMOTE-PR" ? "CON-REMOTE-FORK" : "CON-VCS-ARCH",
        rationale:
          "Learner expressed total uncertainty ('i have no idea'); zero sub-checks demonstrated. Trigger prerequisite diagnosis rather than dumping solution.",
      };
    }

    // Criterion-specific binary sub-check evaluation
    if (params.criterionId === "CRIT-BRANCH-ISOLATION") {
      const hasPurpose =
        text.includes("off shoot") ||
        text.includes("offshoot") ||
        text.includes("feature") ||
        text.includes("revision") ||
        text.includes("line of development") ||
        text.includes("parallel");
      const hasIsolation =
        text.includes("isolat") ||
        text.includes("without affecting main") ||
        text.includes("without changing main") ||
        text.includes("main stays unchanged") ||
        text.includes("does not affect main") ||
        text.includes("unaffected on main") ||
        text.includes("safe from breaking main");

      subcheckResults["states_offshoot_or_feature_purpose"] = hasPurpose;
      subcheckResults["states_mainline_isolation_non_impact"] = hasIsolation;
    } else if (params.criterionId === "CRIT-PULL-REQUESTS") {
      if (text.includes("deploy to prod") || text.includes("pull the current state")) {
        return {
          criterionId: params.criterionId,
          subcheckResults,
          observationStatus: "contradicted",
          misconceptionTag: params.userDomainBackground.toLowerCase().includes("dsp")
            ? "audio_dsp_push_pull_hardware_analogy"
            : "pr_confused_with_deployment_or_git_pull",
          blockingPrerequisiteConceptId: "CON-REMOTE-FORK",
          rationale:
            "Learner equated Pull Request with live production deployment or pulling device state (Audio-DSP hardware analogy in 0.15).",
        };
      }
      subcheckResults["distinguishes_pr_review_from_live_deployment"] =
        text.includes("review") || text.includes("propose") || text.includes("discuss");
      subcheckResults["explains_draft_pr_merge_and_review_behavior"] =
        text.includes("draft") &&
        (text.includes("cannot be merged") || text.includes("not merge")) &&
        text.includes("code owner");
    } else if (params.criterionId === "CRIT-CAP-REMOTE-PR") {
      // Multi-component capability challenge (B4, C2, C4, C5)
      const hasForkClone =
        (text.includes("fork") || text.includes("personal copy")) &&
        !text.includes("confused between origin, upstream, and my fork");
      const hasBranch =
        text.includes("branch") || text.includes("checkout -b") || text.includes("switch -c");
      const hasCommit =
        (text.includes("git add") || text.includes("stage")) && text.includes("commit");
      const hasPushPr =
        text.includes("pull request") || text.includes("open a pr");

      subcheckResults["step_fork_and_clone_personal_copy"] = hasForkClone;
      subcheckResults["step_create_isolated_feature_branch"] = hasBranch;
      subcheckResults["step_edit_stage_and_commit_locally"] = hasCommit;
      subcheckResults["step_push_origin_and_open_upstream_pr"] = hasPushPr && hasForkClone;

      const values = Object.values(subcheckResults);
      const anyTrue = values.some(Boolean);
      const allTrue = values.every(Boolean);

      return {
        criterionId: params.criterionId,
        subcheckResults,
        observationStatus: allTrue ? "demonstrated" : anyTrue ? "partial" : "contradicted",
        misconceptionTag: !hasForkClone ? "origin_vs_upstream_fork_confusion" : "",
        blockingPrerequisiteConceptId: !hasForkClone ? "CON-REMOTE-FORK" : null,
        rationale: allTrue
          ? "All 4 documentation-PR capability sub-checks demonstrated."
          : "Partial capability demonstration: local edit/stage/commit understood, but blocking prerequisite gap on fork/origin vs. upstream repository detected.",
      };
    } else if (params.criterionId === "CRIT-REMOTE-FORK") {
      subcheckResults["distinguishes_fork_origin_from_upstream"] =
        text.includes("fork") && (text.includes("upstream") || text.includes("maintainer"));
      subcheckResults["explains_push_targets_own_fork_branch"] =
        text.includes("push") && (text.includes("origin") || text.includes("my fork"));
    } else if (params.criterionId === "CRIT-REBASE") {
      subcheckResults["explains_commit_replay_and_new_hashes"] =
        (text.includes("replay") || text.includes("new base") || text.includes("rewrite")) &&
        (text.includes("hash") || text.includes("sha") || text.includes("commit id"));
      subcheckResults["explains_shared_remote_history_hazard"] =
        text.includes("shared") || text.includes("collaborator") || text.includes("public");
    } else {
      // Generic subcheck matching for remaining criteria
      for (const sc of params.requiredSubchecks) {
        const keywords = sc.split("_").filter((w) => w.length > 3);
        subcheckResults[sc] = keywords.some((kw) => text.includes(kw));
      }
    }

    const vals = Object.values(subcheckResults);
    const allPassed = vals.length > 0 && vals.every(Boolean);
    const somePassed = vals.some(Boolean);

    return {
      criterionId: params.criterionId,
      subcheckResults,
      observationStatus: allPassed ? "demonstrated" : somePassed ? "partial" : "contradicted",
      misconceptionTag: "",
      blockingPrerequisiteConceptId: null,
      rationale: allPassed
        ? `All sub-checks (${params.requiredSubchecks.join(", ")}) satisfied.`
        : somePassed
          ? `Partial demonstration: satisfied [${Object.entries(subcheckResults)
              .filter(([, v]) => v)
              .map(([k]) => k)
              .join(", ")}], missing [${Object.entries(subcheckResults)
              .filter(([, v]) => !v)
              .map(([k]) => k)
              .join(", ")}].`
          : "Required sub-checks were not demonstrated.",
    };
  }

  public async generateSocraticTurn(input: SocraticTurnInput): Promise<SocraticTurnOutput> {
    const startMs = performance.now();

    // Build progressive-disclosure direct citations (§26.1 — never a Google search link!)
    const citations: CitationMarker[] = formatChunksToCitations(input.sourceChunks);

    const surfacedConflictNote =
      input.conflictNotes.length > 0 ? input.conflictNotes.join(" | ") : null;

    let tutorMessage = "";
    let revealedFullSolution = false;

    if (input.socraticStage === "direct_explanation_assisted") {
      // Explicit §3.2 learner escalation ("Switch to Direct Explanation (Marks Attempt Assisted)")
      revealedFullSolution = true;
      const facts = input.sourceChunks.map((c) => c.contentMarkdown).join(" ");
      tutorMessage =
        `[Direct Explanation — Marked Assisted] Grounded in ${citations
          .map((c) => `${c.sourceTitle} (§${c.sectionHeading})`)
          .join(", ")}: ${facts}` +
        (surfacedConflictNote ? ` Note on practice conflict (§21): ${surfacedConflictNote}` : "") +
        ` Now let's verify with a fresh unaided scenario check.`;
    } else if (input.socraticStage === "prerequisite_decomposition") {
      // Triggered on "i have no idea" (Phase 0 0.48 fix: NEVER dump the 7-step command list!)
      tutorMessage =
        `Let's break this down into its first building block rather than jumping through all the steps at once. ` +
        `Before you can propose a change to someone else's GitHub repository that you don't have write access to, ` +
        `how do you create your own personal copy of their repository on GitHub so your pushes don't touch their main branch?`;
    } else if (
      input.criterionId === "CRIT-BRANCH-ISOLATION" &&
      input.missingSubchecks.includes("states_mainline_isolation_non_impact")
    ) {
      // Phase 0 0.25-0.26 fix: probe the unstated isolation sub-check instead of supplying it and advancing!
      tutorMessage =
        `You nailed that a branch is an offshoot for feature or revision work. ` +
        `Before we move on to merging, let's check one key aspect you didn't mention yet: ` +
        `if you start on \`main\`, create and switch to a branch \`navigation-update\`, delete three lines in \`index.html\`, commit, ` +
        `and switch back to \`main\`, what happens to those three lines on \`main\`?`;
    } else {
      tutorMessage =
        `Guiding check (${input.socraticStage}) for ${input.conceptId}: ` +
        `Focus on [${input.missingSubchecks.join(", ")}]. What happens to the repository state in that step?`;
    }

    const latencyMs = Math.max(1, Math.round(performance.now() - startMs));

    return {
      modelUsed: "gemini-2.5-flash",
      tutorMessage,
      socraticStage: input.socraticStage,
      revealedFullSolution,
      citations,
      surfacedConflictNote,
      latencyMs,
    };
  }

  /**
   * NotebookLM-style deterministic curriculum synthesizer (`Slice 2A` fallback when GEMINI_API_KEY is unset).
   * Synthesizes a valid, cycle-free 4-concept + 2-capability progression for ANY arbitrary topic,
   * incorporating uploaded source section headings when provided and reusing matching existing concepts.
   */
  public async synthesizeGoalCurriculum(
    input: GoalCurriculumSynthesisInput
  ): Promise<SynthesizedGoalCurriculum> {
    const cleanTopic = input.topic.trim() || "Custom Technical Domain";
    const topicHash = crypto
      .createHash("sha256")
      .update(cleanTopic.toLowerCase(), "utf8")
      .digest("hex")
      .slice(0, 6);
    const rawSlug =
      cleanTopic
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "") || "custom_topic";
    const slugBase = `${rawSlug.slice(0, 20)}_${topicHash}`;
    const rawPrefix = rawSlug.toUpperCase().replace(/[^A-Z0-9]+/g, "-");
    const idPrefix = `${rawPrefix.slice(0, 11)}-${topicHash.toUpperCase()}`;

    const excerpts = input.sourceExcerpts ?? [];
    const existingCatalog = input.existingConceptCatalog ?? [];

    // Reuse any existing account-wide concept whose domain or title strongly matches the topic
    const topicWords = new Set(
      cleanTopic
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length >= 3)
    );
    const matchedExisting = existingCatalog.find((c) => {
      const hay = `${c.title} ${c.domain} ${c.slug}`.toLowerCase();
      return Array.from(topicWords).some((w) => hay.includes(w));
    });

    const conceptSpecs: SynthesizedConceptNode[] = [];

    if (excerpts.length >= 2) {
      // Ground concepts directly in uploaded document headings (NotebookLM-style synthesis)
      const picked = excerpts.slice(0, 4);
      picked.forEach((ex, idx) => {
        const headingSlug =
          ex.sectionHeading
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "_")
            .replace(/^_+|_+$/g, "")
            .slice(0, 24) || `section_${idx + 1}`;
        const cid = `CON-${idPrefix}-S${idx + 1}`;
        const snippet = ex.contentMarkdown.replace(/\s+/g, " ").trim().slice(0, 140);
        conceptSpecs.push({
          id: cid,
          slug: `${slugBase}_${headingSlug}_${idx + 1}`,
          title: ex.sectionHeading,
          description: snippet || `Core principles of ${ex.sectionHeading} from ${ex.title}.`,
          domain: slugBase,
          targetLevel: idx < 2 ? "working_knowledge" : "proficiency",
          criterionId: `CRIT-${idPrefix}-S${idx + 1}`,
          observableRubric: `Explain and apply "${ex.sectionHeading}" in your own words grounded in ${ex.title}.`,
          binarySubchecks: [
            `explains_core_mechanism_of_${headingSlug}`,
            `applies_${headingSlug}_without_hints`,
          ],
        });
      });
    } else {
      // Synthesize a 4-stage acyclic concept progression for any arbitrary subject
      const stages: Array<{
        suffix: string;
        title: string;
        desc: string;
        targetLevel: SynthesizedConceptNode["targetLevel"];
        subchecks: string[];
      }> = [
        {
          suffix: "FOUNDATIONS",
          title: `${cleanTopic}: Core Mental Model & Architecture`,
          desc: `Core components, boundaries, and foundational mental model of ${cleanTopic}.`,
          targetLevel: "working_knowledge",
          subchecks: [`defines_core_components_${slugBase}`, `explains_primary_purpose_${slugBase}`],
        },
        {
          suffix: "WORKFLOW",
          title: `${cleanTopic}: Operational Mechanics & Workflow`,
          desc: `Step-by-step operational behavior and state transitions inside ${cleanTopic}.`,
          targetLevel: "working_knowledge",
          subchecks: [`traces_state_flow_${slugBase}`, `identifies_preconditions_${slugBase}`],
        },
        {
          suffix: "FAILURE-MODES",
          title: `${cleanTopic}: Edge Cases, Failure Modes & Trade-Offs`,
          desc: `Common misconceptions, pitfalls, and engineering trade-offs when operating ${cleanTopic}.`,
          targetLevel: "proficiency",
          subchecks: [`diagnoses_failure_mode_${slugBase}`, `contrasts_tradeoffs_${slugBase}`],
        },
        {
          suffix: "VERIFICATION",
          title: `${cleanTopic}: End-to-End Verification & Production Hardening`,
          desc: `Validating real-world outputs and preventing regressions in ${cleanTopic}.`,
          targetLevel: "proficiency",
          subchecks: [`designs_verification_check_${slugBase}`, `applies_safe_rollback_${slugBase}`],
        },
      ];

      stages.forEach((st, idx) => {
        conceptSpecs.push({
          id: `CON-${idPrefix}-${idx + 1}-${st.suffix}`,
          slug: `${slugBase}_${st.suffix.toLowerCase()}`,
          title: st.title,
          description: st.desc,
          domain: slugBase,
          targetLevel: st.targetLevel,
          criterionId: `CRIT-${idPrefix}-${idx + 1}`,
          observableRubric: `Demonstrate unaided understanding of ${st.title} with concrete reasoning.`,
          binarySubchecks: st.subchecks,
        });
      });
    }

    if (matchedExisting && !conceptSpecs.some((c) => c.id === matchedExisting.id)) {
      conceptSpecs.unshift({
        id: matchedExisting.id,
        slug: matchedExisting.slug,
        title: matchedExisting.title,
        description: `Reused cross-goal prerequisite concept (${matchedExisting.title}).`,
        domain: matchedExisting.domain,
        targetLevel: "working_knowledge",
        criterionId: `CRIT-${idPrefix}-REUSE-${matchedExisting.id}`,
        observableRubric: `Apply prior verified knowledge of ${matchedExisting.title} inside ${cleanTopic}.`,
        binarySubchecks: [`transfers_prior_${matchedExisting.slug}_knowledge`],
      });
    }

    // Build strictly acyclic sequential prerequisite chain
    const conceptEdges: SynthesizedDependencyEdge[] = [];
    for (let i = 1; i < conceptSpecs.length; i++) {
      conceptEdges.push({
        parentId: conceptSpecs[i].id,
        prerequisiteId: conceptSpecs[i - 1].id,
        isBlocking: true,
        requiredLevel: "working_knowledge",
      });
    }

    const firstHalfIds = conceptSpecs.slice(0, Math.ceil(conceptSpecs.length / 2)).map((c) => c.id);
    const secondHalfIds = conceptSpecs.slice(Math.ceil(conceptSpecs.length / 2)).map((c) => c.id);

    const capabilities: SynthesizedCapabilityNode[] = [
      {
        id: `CAP-${idPrefix}-CORE`,
        title: `Execute Core ${cleanTopic} Workflow`,
        actionDescription: `Apply foundational mechanics of ${cleanTopic} cleanly on a realistic scenario.`,
        sequenceOrder: 1,
        blockingConceptIds: firstHalfIds,
        criterionId: `CRIT-CAP-${idPrefix}-CORE`,
        observableRubric: `Complete a core ${cleanTopic} workflow unaided without skipping foundational checks.`,
        binarySubchecks: [`executes_core_${slugBase}_steps`, `verifies_baseline_state_${slugBase}`],
      },
      {
        id: `CAP-${idPrefix}-DIAGNOSE`,
        title: `Diagnose & Harden ${cleanTopic} Under Real-World Failure`,
        actionDescription: `Identify edge-case failures, justify trade-offs, and recover safely in ${cleanTopic}.`,
        sequenceOrder: 2,
        blockingConceptIds: secondHalfIds.length > 0 ? secondHalfIds : firstHalfIds,
        criterionId: `CRIT-CAP-${idPrefix}-DIAGNOSE`,
        observableRubric: `Troubleshoot a multi-factor failure scenario in ${cleanTopic} and validate the recovery.`,
        binarySubchecks: [`isolates_root_cause_${slugBase}`, `validates_safe_recovery_${slugBase}`],
      },
    ];

    const capabilityEdges: SynthesizedDependencyEdge[] = [
      {
        parentId: capabilities[1].id,
        prerequisiteId: capabilities[0].id,
        isBlocking: true,
        requiredLevel: "working_knowledge",
      },
    ];

    return {
      title: cleanTopic,
      outcomeStatement:
        input.outcomeStatement?.trim() ||
        `Demonstrate unaided, source-grounded mastery of ${cleanTopic} across core workflows and real-world troubleshooting.`,
      domain: slugBase,
      synthesisSource: "deterministic_fallback",
      concepts: conceptSpecs,
      conceptEdges,
      capabilities,
      capabilityEdges,
    };
  }

  public async embedTexts(texts: string[]): Promise<number[][]> {
    return texts.map((t) => computeDeterministicEmbedding(t, 64));
  }
}
