/**
 * Production Gemini LLM Provider (src/lib/llm/gemini-provider.ts)
 * Covers Spec §30, §30.1, §31 & Pass 5 De-Risk Architecture:
 * - Fast conversational turns use `gemini-2.5-flash` (<1.5s latency target, structured JSON).
 * - Terminal criterion evaluations use `gemini-2.5-pro` (temperature 0.0, strict binary sub-check schema).
 * - Post-processes all LLM output to strip any `google.com/search` links (0.37-0.38)
 *   and bind citations strictly to the active Source Set's direct `#anchor` URLs (§20B, §26.1).
 * - Gracefully falls back to `DeterministicRubricProvider` when `GEMINI_API_KEY` is unset
 *   or when offline fallback mode is enabled.
 */

import {
  type CitationMarker,
  computeDeterministicEmbedding,
  DeterministicRubricProvider,
  formatChunksToCitations,
  type GoalCurriculumSynthesisInput,
  type LLMProvider,
  type SocraticTurnInput,
  type SocraticTurnOutput,
  type SubcheckEvaluationResult,
  type SynthesizedGoalCurriculum,
} from "./provider.ts";

export interface GeminiProviderOptions {
  apiKey?: string;
  baseUrl?: string;
  flashModel?: "gemini-2.5-flash";
  proModel?: "gemini-2.5-pro";
  embeddingModel?: string;
  fallbackToDeterministic?: boolean;
  fetchFn?: typeof fetch;
}

export class GeminiLLMProvider implements LLMProvider {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly flashModel: "gemini-2.5-flash";
  private readonly proModel: "gemini-2.5-pro";
  private readonly embeddingModel: string;
  private readonly fallbackToDeterministic: boolean;
  private readonly fetchFn: typeof fetch;
  private readonly deterministicFallback: DeterministicRubricProvider;

  constructor(options: GeminiProviderOptions = {}) {
    this.apiKey = options.apiKey ?? process.env.GEMINI_API_KEY ?? "";
    this.baseUrl =
      options.baseUrl ?? "https://generativelanguage.googleapis.com/v1beta/models";
    this.flashModel = options.flashModel ?? "gemini-2.5-flash";
    this.proModel = options.proModel ?? "gemini-2.5-pro";
    this.embeddingModel = options.embeddingModel ?? "text-embedding-004";
    this.fallbackToDeterministic = options.fallbackToDeterministic ?? true;
    this.fetchFn = options.fetchFn ?? globalThis.fetch;
    this.deterministicFallback = new DeterministicRubricProvider();
  }

  public isConfiguredWithApiKey(): boolean {
    return this.apiKey.trim().length > 0;
  }

  /**
   * Builds the Gemini structured-output JSON schema for `evaluateCriterionAttempt` (`gemini-2.5-pro`).
   */
  public buildRubricEvaluationPayload(params: {
    criterionId: string;
    requiredSubchecks: string[];
    learnerUtterance: string;
    userDomainBackground: string;
  }): Record<string, unknown> {
    const subcheckProperties: Record<string, unknown> = {};
    for (const sc of params.requiredSubchecks) {
      subcheckProperties[sc] = {
        type: "BOOLEAN",
        description: `True if and only if the learner explicitly demonstrated sub-check '${sc}' in their own words without guessing.`,
      };
    }

    const systemInstruction = [
      "You are the Competency Rubric Evaluator for an adaptive mastery learning platform.",
      "Evaluate the learner's utterance strictly against the required binary sub-checks.",
      "Rules:",
      "1. Mark a sub-check TRUE only if the learner explicitly states or demonstrates it.",
      "2. Do NOT infer unstated sub-checks from partial answers (Phase 0 0.25-0.26).",
      "3. If the learner says 'i have no idea' or is blank, mark all sub-checks FALSE, observationStatus='untested', and identify the earliest blocking prerequisite concept.",
      "4. Consider the userDomainBackground field in the user JSON payload when tagging domain-transfer misconceptions (Phase 0 0.15).",
    ].join("\n");

    return {
      systemInstruction: {
        parts: [{ text: systemInstruction }],
      },
      contents: [
        {
          role: "user",
          parts: [
            {
              text: JSON.stringify({
                criterionId: params.criterionId,
                requiredSubchecks: params.requiredSubchecks,
                learnerUtterance: params.learnerUtterance.slice(0, 4000),
                userDomainBackground: (params.userDomainBackground || "general").slice(0, 1500),
              }),
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.0,
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT",
          required: [
            "subcheckResults",
            "observationStatus",
            "misconceptionTag",
            "blockingPrerequisiteConceptId",
            "rationale",
          ],
          properties: {
            subcheckResults: {
              type: "OBJECT",
              properties: subcheckProperties,
              required: params.requiredSubchecks,
            },
            observationStatus: {
              type: "STRING",
              enum: ["demonstrated", "partial", "contradicted", "untested"],
            },
            misconceptionTag: {
              type: "STRING",
            },
            blockingPrerequisiteConceptId: {
              type: "STRING",
              nullable: true,
            },
            rationale: {
              type: "STRING",
            },
          },
        },
      },
    };
  }

  /**
   * Builds the Gemini structured-output JSON schema for `generateSocraticTurn` (`gemini-2.5-flash`).
   */
  public buildSocraticTurnPayload(input: SocraticTurnInput): Record<string, unknown> {
    const systemInstruction = [
      "You are a Socratic Mastery Tutor grounded strictly in the provided Source Set chunks.",
      "Pedagogical Non-Negotiables:",
      "1. If socraticStage is NOT 'direct_explanation_assisted', NEVER reveal the full solution or dump multi-step command lists (Phase 0 0.48).",
      "2. Probe the missingSubchecks one step at a time using guiding questions.",
      "3. Ground every claim strictly in the provided sourceChunks. Select the chunkIds you used.",
      "4. NEVER emit a Google Search URL (google.com/search) in your response (Phase 0 0.37-0.38).",
      "5. If conflictNotes are present, explicitly contrast official documentation vs. industry practice (§21).",
    ].join("\n");

    return {
      systemInstruction: {
        parts: [{ text: systemInstruction }],
      },
      contents: [
        {
          role: "user",
          parts: [
            {
              text: JSON.stringify({
                conceptId: input.conceptId,
                criterionId: input.criterionId,
                socraticStage: input.socraticStage,
                learnerUtterance: input.learnerUtterance.slice(0, 4000),
                satisfiedSubchecks: input.satisfiedSubchecks,
                missingSubchecks: input.missingSubchecks,
                conflictNotes: input.conflictNotes.slice(0, 6).map((n) => n.slice(0, 500)),
                userDomainBackground: (input.userDomainBackground || "").slice(0, 1500),
                sourceChunks: input.sourceChunks.slice(0, 8).map((c) => ({
                  chunkId: c.chunkId,
                  sourceTitle: c.sourceTitle,
                  sectionHeading: c.sectionHeading,
                  trustTier: c.trustTier,
                  contentMarkdown: c.contentMarkdown.slice(0, 2000),
                })),
              }),
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT",
          required: ["tutorMessage", "revealedFullSolution", "selectedChunkIds"],
          properties: {
            tutorMessage: {
              type: "STRING",
            },
            revealedFullSolution: {
              type: "BOOLEAN",
            },
            selectedChunkIds: {
              type: "ARRAY",
              items: { type: "STRING" },
            },
          },
        },
      },
    };
  }

  public async evaluateCriterionAttempt(params: {
    criterionId: string;
    requiredSubchecks: string[];
    learnerUtterance: string;
    userDomainBackground: string;
  }): Promise<SubcheckEvaluationResult> {
    if (!this.isConfiguredWithApiKey()) {
      return this.deterministicFallback.evaluateCriterionAttempt(params);
    }

    const payload = this.buildRubricEvaluationPayload(params);
    const endpoint = `${this.baseUrl}/${this.proModel}:generateContent`;

    try {
      const response = await this.fetchFn(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": this.apiKey,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(15000),
      });

      if (!response.ok) {
        throw new Error(`Gemini API HTTP ${response.status}`);
      }

      const data = (await response.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };

      const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) {
        throw new Error("Empty Gemini rubric evaluation candidate text.");
      }

      const parsed = JSON.parse(rawText) as {
        subcheckResults: Record<string, boolean>;
        observationStatus: "demonstrated" | "partial" | "contradicted" | "untested";
        misconceptionTag?: string;
        blockingPrerequisiteConceptId?: string | null;
        rationale?: string;
      };

      const normalizedSubchecks: Record<string, boolean> = {};
      for (const sc of params.requiredSubchecks) {
        normalizedSubchecks[sc] = Boolean(parsed.subcheckResults?.[sc]);
      }

      const validStatuses = new Set(["demonstrated", "partial", "contradicted", "untested"]);
      const vals = Object.values(normalizedSubchecks);
      const fallbackStatus: SubcheckEvaluationResult["observationStatus"] =
        vals.length > 0 && vals.every(Boolean)
          ? "demonstrated"
          : vals.some(Boolean)
            ? "partial"
            : "contradicted";
      const validObservationStatus: SubcheckEvaluationResult["observationStatus"] =
        validStatuses.has(parsed.observationStatus)
          ? parsed.observationStatus
          : fallbackStatus;

      return {
        criterionId: params.criterionId,
        subcheckResults: normalizedSubchecks,
        observationStatus: validObservationStatus,
        misconceptionTag: parsed.misconceptionTag ?? "",
        blockingPrerequisiteConceptId: parsed.blockingPrerequisiteConceptId ?? null,
        rationale: parsed.rationale ?? "Evaluated by gemini-2.5-pro structured rubric schema.",
      };
    } catch (err) {
      if (this.fallbackToDeterministic) {
        console.warn(
          `[GeminiLLMProvider.evaluateCriterionAttempt] Falling back to deterministic provider: ${
            err instanceof Error ? err.message : String(err)
          }`
        );
        return this.deterministicFallback.evaluateCriterionAttempt(params);
      }
      throw err;
    }
  }

  public async generateSocraticTurn(input: SocraticTurnInput): Promise<SocraticTurnOutput> {
    if (!this.isConfiguredWithApiKey()) {
      return this.deterministicFallback.generateSocraticTurn(input);
    }

    const startMs = performance.now();
    const payload = this.buildSocraticTurnPayload(input);
    const endpoint = `${this.baseUrl}/${this.flashModel}:generateContent`;

    try {
      const response = await this.fetchFn(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": this.apiKey,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(15000),
      });

      if (!response.ok) {
        throw new Error(`Gemini API HTTP ${response.status}`);
      }

      const data = (await response.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };

      const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) {
        throw new Error("Empty Gemini Socratic turn candidate text.");
      }

      const parsed = JSON.parse(rawText) as {
        tutorMessage: string;
        revealedFullSolution: boolean;
        selectedChunkIds?: string[];
      };

      // Guardrail 0.37-0.38: strip any accidental google.com/search links from prose
      const sanitizedMessage = parsed.tutorMessage.replace(
        /https?:\/\/(?:www\.)?google\.com\/search\S*/gi,
        "[search-link-blocked]"
      );

      // Map selectedChunkIds strictly to the active Source Set's direct #anchor URLs (§20B, §26.1)
      const selectedSet = new Set(parsed.selectedChunkIds ?? []);
      const matchedChunks =
        selectedSet.size > 0
          ? input.sourceChunks.filter((c) => selectedSet.has(c.chunkId))
          : input.sourceChunks;

      const citations: CitationMarker[] = formatChunksToCitations(
        matchedChunks.length > 0 ? matchedChunks : input.sourceChunks
      );

      const surfacedConflictNote =
        input.conflictNotes.length > 0 ? input.conflictNotes.join(" | ") : null;

      const latencyMs = Math.max(1, Math.round(performance.now() - startMs));

      return {
        modelUsed: this.flashModel,
        tutorMessage: sanitizedMessage,
        socraticStage: input.socraticStage,
        revealedFullSolution:
          input.socraticStage === "direct_explanation_assisted" ||
          Boolean(parsed.revealedFullSolution),
        citations,
        surfacedConflictNote,
        latencyMs,
      };
    } catch (err) {
      if (this.fallbackToDeterministic) {
        console.warn(
          `[GeminiLLMProvider.generateSocraticTurn] Falling back to deterministic provider: ${
            err instanceof Error ? err.message : String(err)
          }`
        );
        return this.deterministicFallback.generateSocraticTurn(input);
      }
      throw err;
    }
  }

  /**
   * Builds the Gemini `gemini-2.5-pro` structured-output JSON schema payload for NotebookLM-style
   * arbitrary-topic (and source-grounded) curriculum synthesis (`Slice 2A`).
   */
  public buildGoalSynthesisPayload(
    input: GoalCurriculumSynthesisInput
  ): Record<string, unknown> {
    const systemInstruction = [
      "You are the Curriculum Architect for an evidence-backed adaptive mastery platform.",
      "Given a learner's topic, optional goal outcome, prior domain background, and optional uploaded source excerpts (NotebookLM-style),",
      "synthesize a strictly acyclic learning graph consisting of 4 to 10 concepts and 2 to 6 practical capabilities.",
      "Rules:",
      "1. Every concept and capability must include an observableBehaviorRubric and 2 to 4 snake_case binarySubchecks.",
      "2. Concept and capability dependency edges must form a strict DAG (zero self-loops, zero cycles, only referencing IDs defined in concepts/capabilities or existingConceptCatalog).",
      "3. When existingConceptCatalog contains an already-tracked concept that directly matches a prerequisite, reuse its exact concept id and slug.",
      "4. When sourceExcerpts are supplied, ground concepts and rubrics directly in those uploaded passages.",
    ].join("\n");

    const edgeSchema = {
      type: "OBJECT",
      required: ["parentId", "prerequisiteId", "isBlocking", "requiredLevel"],
      properties: {
        parentId: { type: "STRING" },
        prerequisiteId: { type: "STRING" },
        isBlocking: { type: "BOOLEAN" },
        requiredLevel: {
          type: "STRING",
          enum: ["awareness", "working_knowledge", "proficiency", "mastery"],
        },
      },
    };

    return {
      systemInstruction: {
        parts: [{ text: systemInstruction }],
      },
      contents: [
        {
          role: "user",
          parts: [
            {
              text: JSON.stringify({
                topic: input.topic,
                outcomeStatement: input.outcomeStatement ?? "",
                userDomainBackground: input.userDomainBackground ?? "general",
                sourceExcerpts: (input.sourceExcerpts ?? []).slice(0, 12).map((s) => ({
                  title: s.title,
                  sectionHeading: s.sectionHeading,
                  contentMarkdown: s.contentMarkdown.slice(0, 800),
                })),
                existingConceptCatalog: (input.existingConceptCatalog ?? []).slice(0, 40),
              }),
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT",
          required: [
            "title",
            "outcomeStatement",
            "domain",
            "concepts",
            "conceptEdges",
            "capabilities",
            "capabilityEdges",
          ],
          properties: {
            title: { type: "STRING" },
            outcomeStatement: { type: "STRING" },
            domain: { type: "STRING" },
            concepts: {
              type: "ARRAY",
              items: {
                type: "OBJECT",
                required: [
                  "id",
                  "slug",
                  "title",
                  "description",
                  "domain",
                  "targetLevel",
                  "criterionId",
                  "observableRubric",
                  "binarySubchecks",
                ],
                properties: {
                  id: { type: "STRING" },
                  slug: { type: "STRING" },
                  title: { type: "STRING" },
                  description: { type: "STRING" },
                  domain: { type: "STRING" },
                  targetLevel: {
                    type: "STRING",
                    enum: ["awareness", "working_knowledge", "proficiency", "mastery"],
                  },
                  criterionId: { type: "STRING" },
                  observableRubric: { type: "STRING" },
                  binarySubchecks: {
                    type: "ARRAY",
                    items: { type: "STRING" },
                  },
                },
              },
            },
            conceptEdges: {
              type: "ARRAY",
              items: edgeSchema,
            },
            capabilities: {
              type: "ARRAY",
              items: {
                type: "OBJECT",
                required: [
                  "id",
                  "title",
                  "actionDescription",
                  "sequenceOrder",
                  "blockingConceptIds",
                  "criterionId",
                  "observableRubric",
                  "binarySubchecks",
                ],
                properties: {
                  id: { type: "STRING" },
                  title: { type: "STRING" },
                  actionDescription: { type: "STRING" },
                  sequenceOrder: { type: "INTEGER" },
                  blockingConceptIds: {
                    type: "ARRAY",
                    items: { type: "STRING" },
                  },
                  criterionId: { type: "STRING" },
                  observableRubric: { type: "STRING" },
                  binarySubchecks: {
                    type: "ARRAY",
                    items: { type: "STRING" },
                  },
                },
              },
            },
            capabilityEdges: {
              type: "ARRAY",
              items: edgeSchema,
            },
          },
        },
      },
    };
  }

  /**
   * Synthesizes a structured curriculum DAG for any arbitrary topic (and optional uploaded sources)
   * using `gemini-2.5-pro` structured output, falling back deterministically when offline.
   */
  public async synthesizeGoalCurriculum(
    input: GoalCurriculumSynthesisInput
  ): Promise<SynthesizedGoalCurriculum> {
    if (!this.isConfiguredWithApiKey()) {
      return this.deterministicFallback.synthesizeGoalCurriculum(input);
    }

    const payload = this.buildGoalSynthesisPayload(input);
    const endpoint = `${this.baseUrl}/${this.proModel}:generateContent`;

    try {
      const response = await this.fetchFn(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": this.apiKey,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(25000),
      });

      if (!response.ok) {
        throw new Error(`Gemini Synthesis API HTTP ${response.status}`);
      }

      const data = (await response.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };

      const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) {
        throw new Error("Empty Gemini goal curriculum synthesis candidate text.");
      }

      const parsed = JSON.parse(rawText) as Omit<SynthesizedGoalCurriculum, "synthesisSource">;
      if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.concepts) || parsed.concepts.length === 0) {
        throw new Error("Gemini synthesis returned zero concepts.");
      }

      const validLevels = new Set(["awareness", "working_knowledge", "proficiency", "mastery"]);
      const sanitizedConcepts = parsed.concepts
        .filter((c) => c && typeof c.id === "string" && c.id.trim().length > 0 && typeof c.title === "string")
        .map((c, idx) => ({
          id: c.id.trim(),
          slug: typeof c.slug === "string" && c.slug.trim() ? c.slug.trim() : `concept_${idx + 1}`,
          title: c.title.trim(),
          description: typeof c.description === "string" ? c.description : c.title.trim(),
          domain: typeof c.domain === "string" && c.domain.trim() ? c.domain.trim() : parsed.domain || "custom",
          targetLevel: (validLevels.has(c.targetLevel) ? c.targetLevel : "working_knowledge") as
            | "awareness"
            | "working_knowledge"
            | "proficiency"
            | "mastery",
          criterionId:
            typeof c.criterionId === "string" && c.criterionId.trim()
              ? c.criterionId.trim()
              : `CRIT-${c.id.trim()}`,
          observableRubric:
            typeof c.observableRubric === "string" && c.observableRubric.trim()
              ? c.observableRubric.trim()
              : `Explain and apply ${c.title.trim()} accurately unaided.`,
          binarySubchecks:
            Array.isArray(c.binarySubchecks) && c.binarySubchecks.length > 0
              ? c.binarySubchecks.filter((s): s is string => typeof s === "string" && s.trim().length > 0)
              : [`explains_${idx + 1}_core_mechanism`],
        }));

      if (sanitizedConcepts.length === 0) {
        throw new Error("Gemini synthesis returned no valid concept definitions.");
      }

      const sanitizedCapabilities = (Array.isArray(parsed.capabilities) ? parsed.capabilities : [])
        .filter((cap) => cap && typeof cap.id === "string" && cap.id.trim().length > 0 && typeof cap.title === "string")
        .map((cap, idx) => ({
          id: cap.id.trim(),
          title: cap.title.trim(),
          actionDescription:
            typeof cap.actionDescription === "string" ? cap.actionDescription : cap.title.trim(),
          sequenceOrder: typeof cap.sequenceOrder === "number" ? cap.sequenceOrder : idx + 1,
          blockingConceptIds: Array.isArray(cap.blockingConceptIds)
            ? cap.blockingConceptIds.filter((cid): cid is string => typeof cid === "string")
            : [],
          criterionId:
            typeof cap.criterionId === "string" && cap.criterionId.trim()
              ? cap.criterionId.trim()
              : `CRIT-${cap.id.trim()}`,
          observableRubric:
            typeof cap.observableRubric === "string" && cap.observableRubric.trim()
              ? cap.observableRubric.trim()
              : `Demonstrate ${cap.title.trim()} unaided.`,
          binarySubchecks:
            Array.isArray(cap.binarySubchecks) && cap.binarySubchecks.length > 0
              ? cap.binarySubchecks.filter((s): s is string => typeof s === "string" && s.trim().length > 0)
              : [`completes_cap_${idx + 1}`],
        }));

      const sanitizeEdgeList = (raw: unknown) =>
        (Array.isArray(raw) ? raw : [])
          .filter(
            (e): e is Record<string, unknown> =>
              Boolean(e && typeof e === "object" && typeof (e as Record<string, unknown>).parentId === "string" && typeof (e as Record<string, unknown>).prerequisiteId === "string")
          )
          .map((e) => ({
            parentId: String(e.parentId).trim(),
            prerequisiteId: String(e.prerequisiteId).trim(),
            isBlocking: e.isBlocking !== false,
            requiredLevel: (validLevels.has(String(e.requiredLevel))
              ? String(e.requiredLevel)
              : "working_knowledge") as "awareness" | "working_knowledge" | "proficiency" | "mastery",
          }));

      return {
        title: parsed.title || input.topic,
        outcomeStatement:
          parsed.outcomeStatement ||
          input.outcomeStatement ||
          `Demonstrate unaided mastery of ${input.topic}.`,
        domain: parsed.domain || "custom",
        synthesisSource: "gemini_live",
        concepts: sanitizedConcepts,
        conceptEdges: sanitizeEdgeList(parsed.conceptEdges),
        capabilities: sanitizedCapabilities,
        capabilityEdges: sanitizeEdgeList(parsed.capabilityEdges),
      };
    } catch (err) {
      if (this.fallbackToDeterministic) {
        console.warn(
          `[GeminiLLMProvider.synthesizeGoalCurriculum] Falling back to deterministic provider: ${
            err instanceof Error ? err.message : String(err)
          }`
        );
        return this.deterministicFallback.synthesizeGoalCurriculum(input);
      }
      throw err;
    }
  }

  /**
   * Computes dense semantic embeddings via Gemini `text-embedding-004` (`batchEmbedContents`)
   * in bounded batches of `<=100` chunks, with automatic deterministic fallback when offline.
   */
  public async embedTexts(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) {
      return [];
    }
    if (!this.isConfiguredWithApiKey()) {
      return texts.map((t) => computeDeterministicEmbedding(t, 64));
    }

    const batchSize = 100;
    const allVectors: number[][] = [];
    const endpoint = `${this.baseUrl}/${this.embeddingModel}:batchEmbedContents`;

    try {
      for (let i = 0; i < texts.length; i += batchSize) {
        const batch = texts.slice(i, i + batchSize);
        const response = await this.fetchFn(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": this.apiKey,
          },
          body: JSON.stringify({
            requests: batch.map((text) => ({
              model: `models/${this.embeddingModel}`,
              content: { parts: [{ text: text.slice(0, 8000) }] },
            })),
          }),
          signal: AbortSignal.timeout(15000),
        });

        if (!response.ok) {
          throw new Error(`Gemini Embeddings API HTTP ${response.status}`);
        }

        const data = (await response.json()) as {
          embeddings?: Array<{ values?: number[] }>;
        };
        if (!Array.isArray(data.embeddings) || data.embeddings.length !== batch.length) {
          throw new Error("Gemini Embeddings API returned mismatched vector count.");
        }
        for (const item of data.embeddings) {
          if (!Array.isArray(item.values) || item.values.length === 0) {
            throw new Error("Gemini Embeddings API returned empty vector.");
          }
          allVectors.push(item.values);
        }
      }
      return allVectors;
    } catch (err) {
      if (this.fallbackToDeterministic) {
        console.warn(
          `[GeminiLLMProvider.embedTexts] Falling back to deterministic embeddings: ${
            err instanceof Error ? err.message : String(err)
          }`
        );
        return texts.map((t) => computeDeterministicEmbedding(t, 64));
      }
      throw err;
    }
  }
}

/**
 * Factory helper that returns `GeminiLLMProvider` (which automatically uses live Gemini
 * when `GEMINI_API_KEY` is present and falls back to `DeterministicRubricProvider` otherwise).
 */
export function createLLMProvider(options: GeminiProviderOptions = {}): LLMProvider {
  return new GeminiLLMProvider(options);
}
