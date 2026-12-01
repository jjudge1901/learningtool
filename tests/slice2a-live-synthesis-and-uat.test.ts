/**
 * Slice 2A — Live AI Goal Synthesis (NotebookLM-Style), Streaming Binary PDF Ingestion,
 * Tavily Discovery, Hybrid Semantic/Lexical Retrieval, Multi-User Auth Isolation & §34 Telemetry
 * (tests/slice2a-live-synthesis-and-uat.test.ts)
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { describe, it } from "node:test";
import { LearningStore, sanitizeDependencyEdges } from "../src/db/store.ts";
import {
  classifyUrlTrustTier,
  extractTextFromPdfBuffer,
  rankSourceChunksHybrid,
} from "../src/engine/source-pipeline.ts";
import { GeminiLLMProvider } from "../src/lib/llm/gemini-provider.ts";
import { handleWorkspaceHttpRequest } from "../src/server/app-server.ts";
import { signHs256Jwt } from "../src/server/auth.ts";
import { WorkspaceService } from "../src/server/workspace-service.ts";

/**
 * Generates a real standards-compliant PDF buffer with a `/FlateDecode` zlib-compressed text stream.
 */
function buildCompressedPdfBuffer(lines: string[]): Buffer {
  const ops = lines
    .map((ln) => {
      const escaped = ln.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
      return `(${escaped}) Tj`;
    })
    .join("\n");
  const contentStream = `BT\n/F1 12 Tf\n72 720 Td\n${ops}\nET\n`;
  const compressed = zlib.deflateSync(Buffer.from(contentStream, "utf8"));

  const header = Buffer.from(
    `%PDF-1.4\n1 0 obj\n<< /Length ${compressed.byteLength} /Filter /FlateDecode >>\nstream\n`,
    "latin1"
  );
  const footer = Buffer.from(`\nendstream\nendobj\n%%EOF\n`, "latin1");
  return Buffer.concat([header, compressed, footer]);
}

describe("Slice 2A — Live Synthesis, Binary PDF/Tavily Ingestion, Hybrid Retrieval & Multi-User Isolation", () => {
  it("1. Live Gemini arbitrary-topic synthesis strips dangling/self-loop edges before detectCycles and persists synthesis_source='gemini_live'", async () => {
    let capturedEndpoint = "";
    const mockedGemini = new GeminiLLMProvider({
      apiKey: "test-slice2a-key",
      fallbackToDeterministic: false,
      fetchFn: async (input) => {
        capturedEndpoint = String(input);
        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        title: "Kubernetes Pod Networking & Ingress",
                        outcomeStatement: "Diagnose Pod CIDR routing, Services, and Ingress rules.",
                        domain: "kubernetes",
                        concepts: [
                          {
                            id: "CON-K8S-POD-IP",
                            slug: "k8s_pod_ip_model",
                            title: "Pod IP-per-Pod Networking Model",
                            description: "Every Pod gets a routable cluster IP without NAT.",
                            domain: "kubernetes",
                            targetLevel: "working_knowledge",
                            criterionId: "CRIT-K8S-POD-IP",
                            observableRubric: "Explain why containers in one Pod share localhost.",
                            binarySubchecks: ["explains_shared_netns", "explains_flat_pod_ip"],
                          },
                          {
                            id: "CON-K8S-SERVICE",
                            slug: "k8s_service_clusterip",
                            title: "ClusterIP Services & EndpointSlices",
                            description: "Stable virtual IPs load-balancing ephemeral Pod IPs.",
                            domain: "kubernetes",
                            targetLevel: "proficiency",
                            criterionId: "CRIT-K8S-SERVICE",
                            observableRubric: "Explain how kube-proxy routes ClusterIP traffic.",
                            binarySubchecks: ["explains_ephemeral_pods", "explains_selector_routing"],
                          },
                        ],
                        // Intentionally include a self-loop, a dangling node, and a duplicate edge
                        conceptEdges: [
                          {
                            parentId: "CON-K8S-SERVICE",
                            prerequisiteId: "CON-K8S-POD-IP",
                            isBlocking: true,
                            requiredLevel: "working_knowledge",
                          },
                          {
                            parentId: "CON-K8S-SERVICE",
                            prerequisiteId: "CON-K8S-POD-IP",
                            isBlocking: true,
                            requiredLevel: "working_knowledge",
                          },
                          {
                            parentId: "CON-K8S-POD-IP",
                            prerequisiteId: "CON-K8S-POD-IP",
                            isBlocking: true,
                            requiredLevel: "working_knowledge",
                          },
                          {
                            parentId: "CON-K8S-SERVICE",
                            prerequisiteId: "CON-NONEXISTENT-HALLUCINATED",
                            isBlocking: true,
                            requiredLevel: "working_knowledge",
                          },
                        ],
                        capabilities: [
                          {
                            id: "CAP-K8S-EXPOSE",
                            title: "Expose a Multi-Pod Service Safely",
                            actionDescription: "Wire Pod labels to a ClusterIP Service and Ingress.",
                            sequenceOrder: 1,
                            blockingConceptIds: ["CON-K8S-POD-IP", "CON-K8S-SERVICE", "CON-BAD"],
                            criterionId: "CRIT-CAP-K8S-EXPOSE",
                            observableRubric: "Trace traffic from Ingress through Service to Pod.",
                            binarySubchecks: ["matches_label_selector", "traces_service_endpoints"],
                          },
                        ],
                        capabilityEdges: [],
                      }),
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200 }
        );
      },
    });

    const svc = new WorkspaceService(":memory:", mockedGemini);
    const res = await handleWorkspaceHttpRequest(
      new Request("http://127.0.0.1:3000/api/workspace/create-goal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goalId: "GOAL-K8S-NET-01",
          topic: "Kubernetes Pod Networking & Ingress",
        }),
      }),
      svc
    );
    assert.equal(res.status, 200);
    const json = (await res.json()) as {
      creationResult: {
        goalId: string;
        synthesisSource: string;
        sanitizedDroppedEdgesCount: number;
        conceptCount: number;
        capabilityCount: number;
      };
      workspace: { activeGoal: { synthesisSource: string } };
    };

    assert.match(capturedEndpoint, /gemini-2\.5-pro:generateContent/);
    assert.equal(json.creationResult.goalId, "GOAL-K8S-NET-01");
    assert.equal(json.creationResult.synthesisSource, "gemini_live");
    assert.equal(json.creationResult.sanitizedDroppedEdgesCount, 3);
    assert.equal(json.creationResult.conceptCount, 2);
    assert.equal(json.creationResult.capabilityCount, 1);
    assert.equal(json.workspace.activeGoal.synthesisSource, "gemini_live");

    // Verify sanitizeDependencyEdges directly
    const san = sanitizeDependencyEdges(
      [
        { parentId: "A", prerequisiteId: "A", isBlocking: true, requiredLevel: "working_knowledge" },
        { parentId: "A", prerequisiteId: "MISSING", isBlocking: true, requiredLevel: "working_knowledge" },
      ],
      new Set(["A", "B"])
    );
    assert.equal(san.sanitized.length, 0);
    assert.equal(san.droppedCount, 2);
  });

  it("2. NotebookLM-style offline synthesis grounds custom goals directly in uploaded source text and stores chunk embeddings", async () => {
    const svc = new WorkspaceService(":memory:");
    const res = await handleWorkspaceHttpRequest(
      new Request("http://127.0.0.1:3000/api/workspace/create-goal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goalId: "GOAL-NLM-SQLITE-01",
          topic: "SQLite WAL Concurrency & Indexing",
          sourceTitle: "SQLite Production Field Guide",
          rawSourceText: [
            "# Write-Ahead Logging Mode",
            "WAL mode allows concurrent readers alongside a single writer without blocking SELECT queries.",
            "",
            "## Covering Indexes & Query Plans",
            "Use EXPLAIN QUERY PLAN to confirm index scans and avoid full table scans on hot foreign keys.",
          ].join("\n"),
        }),
      }),
      svc
    );

    assert.equal(res.status, 200);
    const json = (await res.json()) as {
      creationResult: {
        synthesisSource: string;
        conceptCount: number;
        goalId: string;
      };
      workspace: {
        concepts: Array<{ canonicalName: string }>;
        sourceChunks: Array<{ sourceTitle: string; sectionHeading: string }>;
      };
    };

    assert.equal(json.creationResult.synthesisSource, "deterministic_fallback");
    assert.ok(json.creationResult.conceptCount >= 2);
    assert.ok(
      json.workspace.concepts.some((c) => c.canonicalName.includes("Write-Ahead Logging Mode")),
      "NotebookLM-style synthesis must derive concepts from uploaded document headings"
    );
    assert.ok(
      json.workspace.sourceChunks.some((ch) => ch.sourceTitle === "SQLite Production Field Guide"),
      "Uploaded NotebookLM source must be attached to the new goal's active Source Set"
    );

    // Verify embedding_json persisted on chunks
    const embRow = svc.store.db
      .prepare(`SELECT embedding_json FROM source_chunks WHERE section_heading = 'Write-Ahead Logging Mode'`)
      .get() as { embedding_json: string | null } | undefined;
    assert.ok(embRow?.embedding_json && JSON.parse(embRow.embedding_json).length === 64);
  });

  it("3. Raw binary application/pdf streaming upload extracts /FlateDecode text, chunks #anchors, synthesizes a goal, and rejects corrupt PDFs", async () => {
    const pdfBuf = buildCompressedPdfBuffer([
      "Section 1: AEC Reference Routing",
      "Feed far-end conferencing audio into the AEC reference pin and exclude local voice-lift mics.",
      "Section 2: Input Preamp Gain Staging",
      "Calibrate analog mic preamp headroom to -18 dBFS nominal before digital processing.",
    ]);

    const extracted = extractTextFromPdfBuffer(pdfBuf);
    assert.match(extracted, /# Section 1: AEC Reference Routing/);
    assert.match(extracted, /# Section 2: Input Preamp Gain Staging/);

    const svc = new WorkspaceService(":memory:");
    const upRes = await handleWorkspaceHttpRequest(
      new Request("http://127.0.0.1:3000/api/workspace/upload-source", {
        method: "POST",
        headers: {
          "Content-Type": "application/pdf",
          "X-Upload-Title": "Q-SYS Conference Room Manual",
          "X-Upload-Publisher": "QSC Official",
          "X-Upload-Trust-Tier": "1",
          "X-Upload-Synthesize-Goal": "true",
        },
        body: new Uint8Array(pdfBuf),
      }),
      svc
    );

    assert.equal(upRes.status, 200);
    const upJson = (await upRes.json()) as {
      ingestedSource: {
        trustTier: number;
        chunks: Array<{ anchorSlug: string }>;
      };
      creationResult: { goalId: string; conceptCount: number };
      workspace: { activeGoal: { id: string } };
    };
    assert.equal(upJson.ingestedSource.trustTier, 1);
    assert.equal(upJson.ingestedSource.chunks.length, 2);
    assert.equal(upJson.ingestedSource.chunks[0].anchorSlug, "section-1-aec-reference-routing");
    assert.ok(upJson.creationResult.conceptCount >= 2);
    assert.equal(upJson.workspace.activeGoal.id, upJson.creationResult.goalId);

    // Invalid PDF binary must fail loudly (not silently swallow error)
    const badRes = await handleWorkspaceHttpRequest(
      new Request("http://127.0.0.1:3000/api/workspace/upload-source", {
        method: "POST",
        headers: { "Content-Type": "application/pdf" },
        body: Buffer.from("NOT A REAL PDF FILE", "utf8"),
      }),
      svc
    );
    assert.equal(badRes.status, 500);
    const badJson = (await badRes.json()) as { error: string };
    assert.match(badJson.error, /Invalid PDF binary: missing %PDF- header/);
  });

  it("4. Live Tavily web discovery classifies Tier 1-3 domains, blocks google.com/search, and hybrid semantic+lexical ranking surfaces top chunk", async () => {
    assert.equal(classifyUrlTrustTier("https://kubernetes.io/docs/concepts/"), 1);
    assert.equal(classifyUrlTrustTier("https://github.com/kubernetes/kubernetes"), 2);
    assert.equal(classifyUrlTrustTier("https://medium.com/some-blog/k8s-tips"), 3);

    const svc = new WorkspaceService(":memory:");
    const res = await svc.discoverWorkspaceSourcesLive(
      { domainQuery: "kubernetes pod networking" },
      {
        tavilyApiKey: "tvly-test-key",
        fetchFn: async () =>
          new Response(
            JSON.stringify({
              results: [
                {
                  title: "Kubernetes Official Networking Docs",
                  url: "https://kubernetes.io/docs/concepts/cluster-administration/networking/",
                  content: "Every Pod receives its own unique IP address across the cluster.",
                },
                {
                  title: "Blocked Google Search Redirect",
                  url: "https://www.google.com/search?q=kubernetes+networking",
                  content: "Should be blocked by 0.37-0.38 rule.",
                },
                {
                  title: "Community Kubernetes Blog",
                  url: "https://medium.com/devops-tips/pod-network-deep-dive",
                  content: "Opinionated CNI plugin comparisons for homelabs.",
                },
              ],
            }),
            { status: 200 }
          ),
      }
    );

    assert.equal(res.discoveryProvider, "tavily_live");
    assert.equal(res.discoveredSources.length, 2);
    const official = res.discoveredSources.find((s) => s.trustTier === 1);
    const blog = res.discoveredSources.find((s) => s.trustTier === 3);
    assert.equal(official?.approvalStatus, "auto_accepted");
    assert.equal(official?.addedToActiveSourceSet, true);
    assert.equal(blog?.approvalStatus, "pending_learner");
    assert.equal(blog?.addedToActiveSourceSet, false);

    // Hybrid ranking test: query about AEC routing must rank the AEC chunk #1 among 8 chunks
    const candidates = [
      ...Array.from({ length: 7 }, (_, i) => ({
        chunkId: `CHK-NOISE-${i}`,
        sourceTitle: `Unrelated Tax Manual ${i}`,
        publisher: "Generic",
        trustTier: 4,
        canonicalUrl: `https://example.com/tax-${i}`,
        sectionHeading: `Depreciation Schedule ${i}`,
        anchorSlug: `tax-${i}`,
        contentMarkdown: "Quarterly amortization and ledger balancing rules for inventory.",
      })),
      {
        chunkId: "CHK-AEC-MATCH",
        sourceTitle: "Q-SYS Designer Help",
        publisher: "QSC",
        trustTier: 1,
        canonicalUrl: "https://q-syshelp.qsc.com/aec",
        sectionHeading: "AEC Reference Routing",
        anchorSlug: "aec-reference",
        contentMarkdown: "Feed far-end audio into the AEC Reference pin and never route local mics into it.",
      },
    ];
    const ranked = rankSourceChunksHybrid(
      candidates,
      "How should I wire the AEC Reference pin for far-end audio?",
      undefined,
      3
    );
    assert.equal(ranked[0].chunkId, "CHK-AEC-MATCH");
  });

  it("5. Multi-user isolation separates USR-UAT-01 vs USR-UAT-02, enforces AUTH_MODE=supabase_jwt lockdown, and renders §34 UAT telemetry link", async () => {
    const svc = new WorkspaceService(":memory:");

    // User 1 adds a note and completes a turn
    await handleWorkspaceHttpRequest(
      new Request("http://127.0.0.1:3000/api/workspace/note", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-learningtool-user": "USR-UAT-01",
        },
        body: JSON.stringify({
          goalId: "GOAL-GIT-PR-01",
          sourceChunkId: "CHK-SRC-T1-GH-PR-1",
          noteType: "highlight",
          selectionText: "User 1 private highlight",
          learnerComment: "Only User 1 should see this.",
        }),
      }),
      svc
    );

    // User 2 requests state -> isolated workspace with 0 notes and own starter goal
    const u2StateRes = await handleWorkspaceHttpRequest(
      new Request("http://127.0.0.1:3000/api/workspace/state", {
        method: "GET",
        headers: { "x-learningtool-user": "USR-UAT-02" },
      }),
      svc
    );
    assert.equal(u2StateRes.status, 200);
    const u2Json = (await u2StateRes.json()) as {
      workspace: {
        user: { id: string };
        highlightsAndNotes: unknown[];
        activeGoal: { id: string };
        bugReportUrl: string;
      };
    };
    assert.equal(u2Json.workspace.user.id, "USR-UAT-02");
    assert.equal(u2Json.workspace.highlightsAndNotes.length, 0);
    assert.notEqual(u2Json.workspace.activeGoal.id, "GOAL-GIT-PR-01");
    assert.match(u2Json.workspace.bugReportUrl, /userId=USR-UAT-02/);

    // Invalid userId rejected with HTTP 400
    const badUserRes = await handleWorkspaceHttpRequest(
      new Request("http://127.0.0.1:3000/api/workspace/state", {
        method: "GET",
        headers: { "x-learningtool-user": "../admin;DROP" },
      }),
      svc
    );
    assert.equal(badUserRes.status, 400);

    // AUTH_MODE=supabase_jwt lockdown: ignores x-learningtool-user and rejects unauthenticated requests with HTTP 401
    const jwtSecret = "super-secret-supabase-jwt-test-key";
    const blockedRes = await handleWorkspaceHttpRequest(
      new Request("http://127.0.0.1:3000/api/workspace/state", {
        method: "GET",
        headers: { "x-learningtool-user": "USR-UAT-01" },
      }),
      svc,
      { authMode: "supabase_jwt", jwtSecret }
    );
    assert.equal(blockedRes.status, 401);

    // Valid signed HS256 JWT authenticates cleanly and hides UAT switcher from HTML while keeping §34 bug report link
    const validToken = signHs256Jwt(
      { sub: "USR-JWT-42", exp: Math.floor(Date.now() / 1000) + 3600 },
      jwtSecret
    );
    const jwtHtmlRes = await handleWorkspaceHttpRequest(
      new Request("http://127.0.0.1:3000/workspace/GOAL-GIT-PR-01", {
        method: "GET",
        headers: {
          Authorization: `Bearer ${validToken}`,
          "x-learningtool-user": "USR-UAT-01", // must be ignored!
        },
      }),
      svc,
      { authMode: "supabase_jwt", jwtSecret }
    );
    assert.equal(jwtHtmlRes.status, 200);
    const jwtHtml = await jwtHtmlRes.text();
    assert.equal(
      jwtHtml.includes('data-testid="uat-user-selector"'),
      false,
      "UAT user switcher must be hidden when AUTH_MODE=supabase_jwt"
    );
    assert.match(jwtHtml, /data-testid="btn-report-uat-issue"/);
    assert.match(jwtHtml, /userId=USR-JWT-42/);
  });

  it("6. File-backed LearningStore activates SQLite WAL mode and idempotent Slice 2A schema columns", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "lt-slice2a-wal-"));
    const dbFile = path.join(tmpDir, "wal-check.db");
    try {
      const store = new LearningStore(dbFile);
      const modeRow = store.db.prepare(`PRAGMA journal_mode;`).get() as {
        journal_mode: string;
      };
      assert.equal(modeRow.journal_mode.toLowerCase(), "wal");
      store.db.close();
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
