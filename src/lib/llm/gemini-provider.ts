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
  DeterministicRubricProvider,
  type LLMProvider,
  type SocraticTurnInput,
  type SocraticTurnOutput,
  type SubcheckEvaluationResult,
} from "./provider.ts";

export interface GeminiProviderOptions {
  apiKey?: string;
  baseUrl?: string;
  flashModel?: "gemini-2.5-flash";
  proModel?: "gemini-2.5-pro";
  fallbackToDeterministic?: boolean;
  fetchFn?: typeof fetch;
}

export class GeminiLLMProvider implements LLMProvider {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly flashModel: "gemini-2.5-flash";
  private readonly proModel: "gemini-2.5-pro";
  private readonly fallbackToDeterministic: boolean;
  private readonly fetchFn: typeof fetch;
  private readonly deterministicFallback: DeterministicRubricProvider;

  constructor(options: GeminiProviderOptions = {}) {
    this.apiKey = options.apiKey ?? process.env.GEMINI_API_KEY ?? "";
    this.baseUrl =
      options.baseUrl ?? "https://generativelanguage.googleapis.com/v1beta/models";
    this.flashModel = options.flashModel ?? "gemini-2.5-flash";
    this.proModel = options.proModel ?? "gemini-2.5-pro";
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
                learnerUtterance: params.learnerUtterance,
                userDomainBackground: params.userDomainBackground || "general",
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
                learnerUtterance: input.learnerUtterance,
                satisfiedSubchecks: input.satisfiedSubchecks,
                missingSubchecks: input.missingSubchecks,
                conflictNotes: input.conflictNotes,
                userDomainBackground: input.userDomainBackground,
                sourceChunks: input.sourceChunks.map((c) => ({
                  chunkId: c.chunkId,
                  sourceTitle: c.sourceTitle,
                  sectionHeading: c.sectionHeading,
                  trustTier: c.trustTier,
                  contentMarkdown: c.contentMarkdown,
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

      const citations: CitationMarker[] = (
        matchedChunks.length > 0 ? matchedChunks : input.sourceChunks
      ).map((chk) => ({
        chunkId: chk.chunkId,
        sourceTitle: chk.sourceTitle,
        publisher: chk.publisher,
        trustTier: chk.trustTier,
        sectionHeading: chk.sectionHeading,
        directUrlWithAnchor: `${chk.canonicalUrl}#${chk.anchorSlug}`,
      }));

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
        return this.deterministicFallback.generateSocraticTurn(input);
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
