/**
 * Slice 1C — Live Gemini Provider Adapter & Supabase Migration Suite
 * (tests/slice1c-gemini-and-supabase.test.ts)
 * Verifies:
 * 1. `GeminiLLMProvider` builds strict `responseSchema` JSON payloads for `gemini-2.5-pro`
 *    (`evaluateCriterionAttempt`, temperature 0.0) and `gemini-2.5-flash` (`generateSocraticTurn`).
 * 2. `GeminiLLMProvider` parses structured Gemini responses, sanitizes accidental `google.com/search`
 *    links (0.37-0.38), and binds `selectedChunkIds` to direct `#anchor` URLs from the active Source Set.
 * 3. `GeminiLLMProvider` falls back to `DeterministicRubricProvider` when `GEMINI_API_KEY` is unset
 *    or when a network failure occurs with `fallbackToDeterministic: true`.
 * 4. `scripts/export_supabase_migration.ts` generates `data/supabase_migration_v1.sql` with
 *    `pgvector` (`vector(768)` + `USING hnsw`), `GIN` full-text index, Row-Level Security (`ENABLE ROW LEVEL SECURITY`
 *    + `auth.uid()`), and the atomic `record_turn_and_recompute_route` PL/pgSQL stored procedure.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { describe, it } from "node:test";
import {
  buildSupabaseMigrationSql,
  exportSupabaseMigrationFile,
} from "../scripts/export_supabase_migration.ts";
import { GeminiLLMProvider } from "../src/lib/llm/gemini-provider.ts";

describe("Slice 1C — Live Gemini Structured-Output Provider & Supabase Migration Suite", () => {
  it("GeminiLLMProvider calls gemini-2.5-pro with strict binary sub-check responseSchema and parses JSON", async () => {
    const capturedRequests: Array<{ url: string; body: Record<string, unknown> }> = [];

    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      const body = JSON.parse(String(init?.body ?? "{}"));
      capturedRequests.push({ url, body });

      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      subcheckResults: {
                        states_offshoot_or_feature_purpose: true,
                        states_mainline_isolation_non_impact: false,
                      },
                      observationStatus: "partial",
                      misconceptionTag: "",
                      blockingPrerequisiteConceptId: null,
                      rationale:
                        "Learner stated feature purpose but omitted mainline non-impact.",
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    };

    const provider = new GeminiLLMProvider({
      apiKey: "test-gemini-key-123",
      fetchFn: mockFetch,
      fallbackToDeterministic: false,
    });

    assert.equal(provider.isConfiguredWithApiKey(), true);

    const evalRes = await provider.evaluateCriterionAttempt({
      criterionId: "CRIT-BRANCH-ISOLATION",
      requiredSubchecks: [
        "states_offshoot_or_feature_purpose",
        "states_mainline_isolation_non_impact",
      ],
      learnerUtterance: "Branches are used for feature work.",
      userDomainBackground: "Audio DSP",
    });

    assert.equal(capturedRequests.length, 1);
    assert.ok(
      capturedRequests[0].url.includes("gemini-2.5-pro:generateContent?key=test-gemini-key-123")
    );
    const genConfig = capturedRequests[0].body.generationConfig as {
      temperature: number;
      responseMimeType: string;
      responseSchema: { required: string[] };
    };
    assert.equal(genConfig.temperature, 0.0);
    assert.equal(genConfig.responseMimeType, "application/json");
    assert.ok(genConfig.responseSchema.required.includes("subcheckResults"));

    assert.equal(evalRes.observationStatus, "partial");
    assert.equal(evalRes.subcheckResults.states_offshoot_or_feature_purpose, true);
    assert.equal(evalRes.subcheckResults.states_mainline_isolation_non_impact, false);
  });

  it("GeminiLLMProvider calls gemini-2.5-flash, strips google.com/search links, and binds direct #anchor citations", async () => {
    const mockFetch: typeof fetch = async () => {
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      tutorMessage:
                        "Check what happens on main when you switch back (never use https://www.google.com/search?q=git+branch).",
                      revealedFullSolution: false,
                      selectedChunkIds: ["CHK-PRO-GIT-BRANCH"],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    };

    const provider = new GeminiLLMProvider({
      apiKey: "test-gemini-key-123",
      fetchFn: mockFetch,
      fallbackToDeterministic: false,
    });

    const turnRes = await provider.generateSocraticTurn({
      learnerUtterance: "Branches are for features.",
      conceptId: "CON-BRANCH-ISOLATION",
      criterionId: "CRIT-BRANCH-ISOLATION",
      requiredSubchecks: [
        "states_offshoot_or_feature_purpose",
        "states_mainline_isolation_non_impact",
      ],
      satisfiedSubchecks: ["states_offshoot_or_feature_purpose"],
      missingSubchecks: ["states_mainline_isolation_non_impact"],
      socraticStage: "guiding_question",
      sourceChunks: [
        {
          chunkId: "CHK-PRO-GIT-BRANCH",
          sourceTitle: "Pro Git — Ch. 3 Git Branching",
          publisher: "git-scm.com",
          trustTier: 1,
          canonicalUrl: "https://git-scm.com/book/en/v2/Git-Branching-Branches-in-a-Nutshell",
          sectionHeading: "Switching Branches",
          anchorSlug: "switching-branches",
          contentMarkdown: "Commits on a feature branch do not modify main.",
        },
      ],
      conflictNotes: ["Industry practice vs official docs note"],
      userDomainBackground: "Audio DSP",
    });

    assert.equal(turnRes.modelUsed, "gemini-2.5-flash");
    assert.ok(!turnRes.tutorMessage.includes("google.com/search"));
    assert.ok(turnRes.tutorMessage.includes("[search-link-blocked]"));
    assert.equal(turnRes.citations.length, 1);
    assert.equal(
      turnRes.citations[0].directUrlWithAnchor,
      "https://git-scm.com/book/en/v2/Git-Branching-Branches-in-a-Nutshell#switching-branches"
    );
    assert.equal(turnRes.surfacedConflictNote, "Industry practice vs official docs note");
  });

  it("GeminiLLMProvider falls back cleanly to DeterministicRubricProvider when API key is missing or network fails", async () => {
    const unconfigured = new GeminiLLMProvider({ apiKey: "" });
    assert.equal(unconfigured.isConfiguredWithApiKey(), false);

    const fallbackEval = await unconfigured.evaluateCriterionAttempt({
      criterionId: "CRIT-BRANCH-ISOLATION",
      requiredSubchecks: [
        "states_offshoot_or_feature_purpose",
        "states_mainline_isolation_non_impact",
      ],
      learnerUtterance:
        "A branch is an isolated feature offshoot so main stays unchanged.",
      userDomainBackground: "",
    });
    assert.equal(fallbackEval.observationStatus, "demonstrated");

    // Also test network error fallback when fallbackToDeterministic: true
    const errorFetch: typeof fetch = async () => {
      throw new Error("Simulated network outage");
    };
    const resilientProvider = new GeminiLLMProvider({
      apiKey: "key-with-outage",
      fetchFn: errorFetch,
      fallbackToDeterministic: true,
    });
    const resilientEval = await resilientProvider.evaluateCriterionAttempt({
      criterionId: "CRIT-BRANCH-ISOLATION",
      requiredSubchecks: [
        "states_offshoot_or_feature_purpose",
        "states_mainline_isolation_non_impact",
      ],
      learnerUtterance: "i have no idea",
      userDomainBackground: "",
    });
    assert.equal(resilientEval.observationStatus, "untested");
  });

  it("exportSupabaseMigrationFile produces a complete PostgreSQL + pgvector + RLS + stored-procedure migration bundle", () => {
    const exported = exportSupabaseMigrationFile();
    assert.ok(exported.bytesWritten > 15000);
    assert.ok(fs.existsSync(exported.outputPath));

    const sql = fs.readFileSync(exported.outputPath, "utf-8");
    assert.ok(sql.includes("CREATE EXTENSION IF NOT EXISTS vector;"));
    assert.ok(
      sql.includes("ALTER TABLE source_chunks ADD COLUMN IF NOT EXISTS embedding vector(768);")
    );
    assert.ok(sql.includes("USING hnsw (embedding vector_cosine_ops)"));
    assert.ok(sql.includes("ENABLE ROW LEVEL SECURITY;"));
    assert.ok(sql.includes("auth.uid()::text = user_id"));
    assert.ok(sql.includes("CREATE OR REPLACE FUNCTION record_turn_and_recompute_route("));

    // Verify deterministic pure builder as well
    const sampleSql = buildSupabaseMigrationSql("CREATE TABLE test_table (id TEXT PRIMARY KEY);");
    assert.ok(sampleSql.includes("CREATE TABLE test_table"));
    assert.ok(sampleSql.includes("record_turn_and_recompute_route"));
  });
});
