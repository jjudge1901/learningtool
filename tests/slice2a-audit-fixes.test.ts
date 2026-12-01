/**
 * Slice 2A Audit Fixes Verification Suite (`tests/slice2a-audit-fixes.test.ts`)
 * Test-proven fixes for `/audit_code all` v03 findings (`C13–C22`, `P9–P15`, `S10–S15`, `X8–X18`).
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import zlib from "node:zlib";
import { buildSupabaseMigrationSql } from "../scripts/export_supabase_migration.ts";
import { LearningStore } from "../src/db/store.ts";
import {
  GET as nextApiGet,
  POST as nextApiPost,
} from "../src/app/api/workspace/[action]/route.ts";
import {
  getSharedWorkspaceService,
  resolveWorkspacePage,
} from "../src/app/workspace/[goalId]/page-controller.ts";
import {
  classifyUrlTrustTier,
  extractTextFromPdfBuffer,
} from "../src/engine/source-pipeline.ts";
import { GeminiLLMProvider } from "../src/lib/llm/gemini-provider.ts";
import { handleWorkspaceHttpRequest } from "../src/server/app-server.ts";
import { getActiveAuthMode, signHs256Jwt } from "../src/server/auth.ts";
import { WorkspaceService } from "../src/server/workspace-service.ts";

describe("Slice 2A Audit Fixes Verification Suite (/fix_code all)", () => {
  it("X9: reviewCandidateSource rejects cross-user source approval/rejection and scopes workspace chunks by user_id", () => {
    const svc = new WorkspaceService(":memory:");
    svc.ensureUserWorkspace("USR-UAT-01", "local_uat");
    svc.ensureUserWorkspace("USR-UAT-02", "local_uat");

    const victimUpload = svc.uploadWorkspaceSource({
      userId: "USR-UAT-01",
      title: "Victim Private Tier 3 Notes",
      publisher: "Private Draft",
      trustTier: 3,
      rawText: "# Confidential\nSECRET-ALPHA-999 internal architecture details.",
    });

    assert.equal(victimUpload.ingestedSource.approvalStatus, "pending_learner");

    assert.throws(
      () =>
        svc.reviewWorkspaceSource({
          userId: "USR-UAT-02",
          sourceId: victimUpload.ingestedSource.sourceId,
          decision: "approved",
        }),
      /not found|forbidden|unauthorized|does not belong/i
    );

    assert.throws(
      () =>
        svc.reviewWorkspaceSource({
          userId: "USR-UAT-02",
          sourceId: victimUpload.ingestedSource.sourceId,
          decision: "rejected",
        }),
      /not found|forbidden|unauthorized|does not belong/i
    );

    const attackerVm = svc.getWorkspaceState(undefined, "USR-UAT-02");
    assert.equal(
      attackerVm.sourceChunks.some((c) => c.contentMarkdown.includes("SECRET-ALPHA-999")),
      false
    );

    // Owner can still approve their own source cleanly
    const ownerReview = svc.reviewWorkspaceSource({
      userId: "USR-UAT-01",
      sourceId: victimUpload.ingestedSource.sourceId,
      decision: "approved",
    });
    assert.equal(ownerReview.reviewResult.approvalStatus, "approved");
  });

  it("X10: submitLearnerTurn and addReadingHighlightOrNote reject cross-user activityEventId and sourceChunkId", async () => {
    const svc = new WorkspaceService(":memory:");
    svc.ensureUserWorkspace("USR-UAT-01", "local_uat");
    svc.ensureUserWorkspace("USR-UAT-02", "local_uat");

    const victimUpload = svc.uploadWorkspaceSource({
      userId: "USR-UAT-01",
      title: "Victim Secret Manual",
      publisher: "Internal",
      trustTier: 4,
      rawText: "# Private\nSECRET-BETA-777 proprietary formula.",
    });
    const victimChunkId = victimUpload.ingestedSource.chunks[0].chunkId;
    const victimVm = svc.getWorkspaceState(undefined, "USR-UAT-01");
    const victimConcept = victimVm.concepts[0];

    const started = svc.startWorkspaceActivity({
      userId: "USR-UAT-01",
      goalId: victimVm.activeGoal.id,
      activityEventId: "ACT-VICTIM-X10",
      activityScope: "concept_exercise",
      targetCriterionIds: [victimConcept.criterion.id],
    });
    assert.equal(started.activity.activityEventId, "ACT-VICTIM-X10");

    await assert.rejects(
      () =>
        svc.submitWorkspaceTurn({
          userId: "USR-UAT-02",
          activityEventId: "ACT-VICTIM-X10",
          conceptId: victimConcept.id,
          criterionId: victimConcept.criterion.id,
          learnerUtterance: "explain it",
          requestDirectExplanationEscalation: true,
        }),
      /not found|forbidden|unauthorized|does not belong/i
    );

    const actAfter = svc.store.db
      .prepare(`SELECT current_assistance_level, status FROM activity_events WHERE id = ?`)
      .get("ACT-VICTIM-X10") as { current_assistance_level: string; status: string };
    assert.equal(actAfter.current_assistance_level, "unaided");
    assert.equal(actAfter.status, "started");

    assert.throws(
      () =>
        svc.addWorkspaceNote({
          userId: "USR-UAT-02",
          sourceChunkId: victimChunkId,
          selectionText: "SECRET-BETA-777",
          noteType: "highlight",
          learnerComment: "stolen",
        }),
      /not found|forbidden|unauthorized|does not belong/i
    );
  });

  it("X8: extractTextFromPdfBuffer enforces maxOutputLength and cumulative byte limits against zlib bombs", () => {
    const hugeStream = `BT (${"A".repeat(10 * 1024 * 1024)}) Tj ET`;
    const compressed = zlib.deflateSync(Buffer.from(hugeStream, "utf8"));
    const bombPdf = Buffer.concat([
      Buffer.from("%PDF-1.4\n1 0 obj\n<< /Filter /FlateDecode >>\nstream\n", "latin1"),
      compressed,
      Buffer.from("\nendstream\nendobj\n%%EOF", "latin1"),
    ]);
    assert.ok(bombPdf.byteLength < 64 * 1024, "Compressed bomb PDF should be tiny");

    assert.throws(
      () => extractTextFromPdfBuffer(bombPdf),
      /exceeds|limit|too large|decompressed/i
    );
  });

  it("X11: Next.js route.ts and page.tsx enforce AUTH_MODE=supabase_jwt, authProvider propagation, AuthError handling, 1MB body cap, and PDF binary upload", async () => {
    const prevMode = process.env.AUTH_MODE;
    const prevSecret = process.env.SUPABASE_JWT_SECRET;
    try {
      process.env.AUTH_MODE = "supabase_jwt";
      process.env.SUPABASE_JWT_SECRET = "test-x11-secret";

      // 1. resolveWorkspacePage (used by page.tsx) rejects unauthenticated access under supabase_jwt
      await assert.rejects(
        () => resolveWorkspacePage({ params: { goalId: "GOAL-GIT-PR-01" } }),
        /authentication required/i
      );

      // 2. route.ts GET returns HTTP 401 JSON (not uncaught AuthError) when unauthenticated
      const unauthRes = await nextApiGet(
        new Request("http://127.0.0.1/api/workspace/state"),
        { params: { action: "state" } }
      );
      assert.equal(unauthRes.status, 401);

      // 3. route.ts GET with valid JWT persists auth_provider='supabase_jwt' (not 'local_uat')
      const jwt = signHs256Jwt(
        { sub: "JWT-X11-USER", exp: Math.floor(Date.now() / 1000) + 3600 },
        "test-x11-secret"
      );
      const authRes = await nextApiGet(
        new Request("http://127.0.0.1/api/workspace/state", {
          headers: { Authorization: `Bearer ${jwt}` },
        }),
        { params: { action: "state" } }
      );
      assert.equal(authRes.status, 200);
      const userRow = getSharedWorkspaceService().store.db
        .prepare(`SELECT auth_provider FROM users WHERE id = ?`)
        .get("JWT-X11-USER") as { auth_provider: string } | undefined;
      assert.equal(userRow?.auth_provider, "supabase_jwt");

      // 4. route.ts POST enforces 1 MB JSON ceiling (HTTP 413)
      const hugeJsonRes = await nextApiPost(
        new Request("http://127.0.0.1/api/workspace/upload-source", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${jwt}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ title: "Big", rawText: "x".repeat(1_100_000) }),
        }),
        { params: { action: "upload-source" } }
      );
      assert.equal(hugeJsonRes.status, 413);

      // 5. route.ts POST supports raw binary application/pdf uploads
      const samplePdf = Buffer.from(
        "%PDF-1.4\n1 0 obj\n<<>>\nstream\nBT (Section 1: Next.js PDF Upload Works) Tj ET\nendstream\nendobj\n%%EOF",
        "latin1"
      );
      const pdfRes = await nextApiPost(
        new Request("http://127.0.0.1/api/workspace/upload-source", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${jwt}`,
            "Content-Type": "application/pdf",
            "x-upload-title": "NextJS PDF Test",
          },
          body: samplePdf,
        }),
        { params: { action: "upload-source" } }
      );
      assert.equal(pdfRes.status, 200);
    } finally {
      if (prevMode === undefined) delete process.env.AUTH_MODE;
      else process.env.AUTH_MODE = prevMode;
      if (prevSecret === undefined) delete process.env.SUPABASE_JWT_SECRET;
      else process.env.SUPABASE_JWT_SECRET = prevSecret;
    }
  });

  it("X12: Supabase migration secures record_turn_and_recompute_route against RLS bypass and enables RLS on all tenant-linked tables", () => {
    const schemaSql = fs.readFileSync(path.resolve("src/db/schema.sql"), "utf8");
    const sql = buildSupabaseMigrationSql(schemaSql);

    assert.match(sql, /auth\.uid\(\)::text\s*<>\s*p_user_id/i);
    assert.match(sql, /SET\s+search_path\s*=\s*public,\s*pg_temp/i);
    assert.match(sql, /REVOKE\s+ALL\s+ON\s+FUNCTION\s+record_turn_and_recompute_route/i);
    assert.match(sql, /GRANT\s+EXECUTE\s+ON\s+FUNCTION\s+record_turn_and_recompute_route/i);

    for (const table of [
      "source_sets",
      "source_set_members",
      "goal_concepts",
      "demonstration_criteria",
      "capability_dependencies",
      "capability_concepts",
    ]) {
      assert.match(
        sql,
        new RegExp(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY;`, "i"),
        `Missing RLS on ${table}`
      );
    }
  });

  it("C13: multiple users can upload identical content and discover domain sources without sources.id PK collisions", () => {
    const svc = new WorkspaceService(":memory:");
    const users = ["USR-UAT-01", "USR-UAT-02", "USR-UAT-03"];
    for (const u of users) svc.ensureUserWorkspace(u, "local_uat");

    const sharedDoc = "# Shared Manual\nIdentical bytes uploaded by three separate learners.";
    const uploadedIds = new Set<string>();
    for (const u of users) {
      const res = svc.uploadWorkspaceSource({
        userId: u,
        title: "Shared Manual",
        publisher: "Docs",
        trustTier: 4,
        rawText: sharedDoc,
      });
      uploadedIds.add(res.ingestedSource.sourceId);

      // Re-upload by same user still deduplicates
      const dup = svc.uploadWorkspaceSource({
        userId: u,
        title: "Shared Manual",
        publisher: "Docs",
        trustTier: 4,
        rawText: sharedDoc,
      });
      assert.equal(dup.ingestedSource.deduplicatedExisting, true);
      assert.equal(dup.ingestedSource.sourceId, res.ingestedSource.sourceId);

      // All 3 users can also discover Python fixtures without User 3 colliding
      const disc = svc.discoverWorkspaceSources({ userId: u, domainQuery: "python" });
      assert.ok(disc.discoveredSources.length > 0);
    }
    assert.equal(uploadedIds.size, 3);
  });

  it("C14: multi-user related goals, template defaults, and pre-claimed starter IDs avoid learning_goals.id PK collisions", async () => {
    const svc = new WorkspaceService(":memory:");
    svc.ensureUserWorkspace("USR-UAT-01", "local_uat");
    svc.ensureUserWorkspace("USR-UAT-02", "local_uat");

    // 1. Both users create default related goal without collision
    const rel1 = svc.createWorkspaceRelatedGoal({ userId: "USR-UAT-01" });
    const rel2 = svc.createWorkspaceRelatedGoal({ userId: "USR-UAT-02" });
    assert.notEqual(rel1.workspace.activeGoal.id, rel2.workspace.activeGoal.id);

    // 2. Both users provision default GOAL-PYTHON-CLI-01 without collision
    const tpl1 = await svc.createGoalWithSynthesis({
      userId: "USR-UAT-01",
      goalId: "GOAL-PYTHON-CLI-01",
      templateId: "TEMPLATE-PYTHON-CLI",
    });
    const tpl2 = await svc.createGoalWithSynthesis({
      userId: "USR-UAT-02",
      goalId: "GOAL-PYTHON-CLI-01",
      templateId: "TEMPLATE-PYTHON-CLI",
    });
    assert.notEqual(tpl1.creationResult.goalId, tpl2.creationResult.goalId);

    // 3. Pre-claiming GOAL-GIT-USR-UAT-99 does not DoS USR-UAT-99 provisioning
    await svc.createGoalWithSynthesis({
      userId: "USR-UAT-01",
      goalId: "GOAL-GIT-USR-UAT-99",
      topic: "Preclaimed Goal",
    });
    const provisioned = svc.ensureUserWorkspace("USR-UAT-99", "local_uat");
    assert.equal(provisioned, "USR-UAT-99");
    const u99Vm = svc.getWorkspaceState(undefined, "USR-UAT-99");
    assert.equal(u99Vm.user.id, "USR-UAT-99");
  });

  it("C15: ensureUserRecord handles case-variant userIds without crashing on users.email UNIQUE constraint", () => {
    const svc = new WorkspaceService(":memory:");
    svc.ensureUserWorkspace("USR-UAT-02", "local_uat");
    assert.doesNotThrow(() => svc.ensureUserWorkspace("usr-uat-02", "local_uat"));
    const rows = svc.store.db
      .prepare(`SELECT id, email FROM users WHERE id IN ('USR-UAT-02', 'usr-uat-02') ORDER BY id ASC`)
      .all() as Array<{ id: string; email: string }>;
    assert.equal(rows.length, 2);
    assert.notEqual(rows[0].email, rows[1].email);
  });

  it("C16: malformed cookies, malformed URL percent-encoding, and JSON null JWT segments return clean 200/400/401 instead of 500", async () => {
    const svc = new WorkspaceService(":memory:");

    // 1. Unrelated cookie with literal % must not break routes with URIError
    const cookieRes = await handleWorkspaceHttpRequest(
      new Request("http://127.0.0.1/api/workspace/state", {
        headers: { Cookie: "other=%E0%A4%A; lt_user=USR-UAT-01" },
      }),
      svc,
      { authMode: "local_uat" }
    );
    assert.equal(cookieRes.status, 200);

    // 2. Malformed URL path percent-encoding returns 400 (not 500)
    const badPathRes = await handleWorkspaceHttpRequest(
      new Request("http://127.0.0.1/api/workspace/%ZZ"),
      svc,
      { authMode: "local_uat" }
    );
    assert.equal(badPathRes.status, 400);

    // 3. JWT with base64url("null") header/payload returns 401 AuthError (not 500 TypeError)
    const nullJwtRes = await handleWorkspaceHttpRequest(
      new Request("http://127.0.0.1/api/workspace/state", {
        headers: { Authorization: "Bearer bnVsbA.bnVsbA.sig" },
      }),
      svc,
      { authMode: "supabase_jwt", jwtSecret: "test-c16-secret" }
    );
    assert.equal(nullJwtRes.status, 401);
  });

  it("C17: malformed (missing blockingConceptIds) or 2-node cyclic Gemini synthesis output does not crash GoalOrchestrator", async () => {
    // 1. Missing blockingConceptIds in capability
    const malformedProvider = new GeminiLLMProvider({
      apiKey: "fake-key",
      fallbackToDeterministic: true,
      fetchFn: async () =>
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        title: "Malformed Synthesis",
                        outcomeStatement: "Test resilience",
                        domain: "test",
                        concepts: [
                          {
                            id: "CON-MAL-1",
                            slug: "mal-1",
                            title: "Concept 1",
                            description: "Desc 1",
                            domain: "test",
                            targetLevel: "working_knowledge",
                            criterionId: "CRIT-MAL-1",
                            observableRubric: "Rubric 1",
                            binarySubchecks: ["check_1"],
                          },
                        ],
                        conceptEdges: [],
                        capabilities: [
                          {
                            id: "CAP-MAL-1",
                            title: "Cap 1",
                            actionDescription: "Do 1",
                            sequenceOrder: 1,
                            criterionId: "CRIT-CAP-MAL-1",
                            observableRubric: "Cap Rubric",
                            binarySubchecks: ["cap_1"],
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
          { status: 200, headers: { "Content-Type": "application/json" } }
        ),
    });

    const svc1 = new WorkspaceService(":memory:", malformedProvider);
    const res1 = await svc1.createGoalWithSynthesis({
      goalId: "GOAL-C17-MAL",
      topic: "Malformed Synthesis Test",
    });
    assert.equal(res1.creationResult.goalId, "GOAL-C17-MAL");

    // 2. 2-node concept cycle from Gemini
    const cyclicProvider = new GeminiLLMProvider({
      apiKey: "fake-key",
      fallbackToDeterministic: true,
      fetchFn: async () =>
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        title: "Cyclic Synthesis",
                        outcomeStatement: "Test cycle breaking",
                        domain: "test",
                        concepts: [
                          {
                            id: "CON-CYC-A",
                            slug: "cyc-a",
                            title: "Cycle A",
                            description: "Desc A",
                            domain: "test",
                            targetLevel: "working_knowledge",
                            criterionId: "CRIT-CYC-A",
                            observableRubric: "Rubric A",
                            binarySubchecks: ["check_a"],
                          },
                          {
                            id: "CON-CYC-B",
                            slug: "cyc-b",
                            title: "Cycle B",
                            description: "Desc B",
                            domain: "test",
                            targetLevel: "working_knowledge",
                            criterionId: "CRIT-CYC-B",
                            observableRubric: "Rubric B",
                            binarySubchecks: ["check_b"],
                          },
                        ],
                        conceptEdges: [
                          {
                            parentId: "CON-CYC-A",
                            prerequisiteId: "CON-CYC-B",
                            isBlocking: true,
                            requiredLevel: "working_knowledge",
                          },
                          {
                            parentId: "CON-CYC-B",
                            prerequisiteId: "CON-CYC-A",
                            isBlocking: true,
                            requiredLevel: "working_knowledge",
                          },
                        ],
                        capabilities: [
                          {
                            id: "CAP-CYC-1",
                            title: "Cycle Cap",
                            actionDescription: "Do cycle",
                            sequenceOrder: 1,
                            blockingConceptIds: ["CON-CYC-A"],
                            criterionId: "CRIT-CAP-CYC-1",
                            observableRubric: "Cap Rubric",
                            binarySubchecks: ["cap_cyc"],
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
          { status: 200, headers: { "Content-Type": "application/json" } }
        ),
    });

    const svc2 = new WorkspaceService(":memory:", cyclicProvider);
    const res2 = await svc2.createGoalWithSynthesis({
      goalId: "GOAL-C17-CYC",
      topic: "Cyclic Synthesis Test",
    });
    assert.equal(res2.creationResult.goalId, "GOAL-C17-CYC");
    assert.ok(res2.creationResult.sanitizedDroppedEdgesCount >= 1);
  });

  it("P9: binary PDF upload avoids full-buffer latin1 string/Uint8Array copies and uses async bounded inflation", async () => {
    const sourcePipelineCode = fs.readFileSync(
      path.resolve("src/engine/source-pipeline.ts"),
      "utf8"
    );
    const appServerCode = fs.readFileSync(
      path.resolve("src/server/app-server.ts"),
      "utf8"
    );

    // Must not perform full-buffer `pdfBuffer.toString("latin1")` or `new Uint8Array(rawBodyBuf)` copy
    assert.equal(
      sourcePipelineCode.includes('pdfBuffer.toString("latin1")'),
      false,
      "extractTextFromPdfBuffer must scan pdfBuffer directly via Buffer.indexOf instead of copying entire PDF to latin1 string"
    );
    assert.equal(
      appServerCode.includes("new Uint8Array(rawBodyBuf)"),
      false,
      "createWorkspaceHttpServer must not copy rawBodyBuf via new Uint8Array(rawBodyBuf)"
    );

    // Functional check: compressed multi-stream PDF still extracts cleanly via binary upload
    const s1 = zlib.deflateSync(
      Buffer.from("BT (Section 1: Zero Copy Stream One) Tj (Body content for stream one.) Tj ET", "utf8")
    );
    const s2 = zlib.deflateSync(
      Buffer.from("BT (Section 2: Zero Copy Stream Two) Tj (Body content for stream two.) Tj ET", "utf8")
    );
    const pdfBuf = Buffer.concat([
      Buffer.from("%PDF-1.4\n1 0 obj\nstream\n", "latin1"),
      s1,
      Buffer.from("\nendstream\n2 0 obj\nstream\n", "latin1"),
      s2,
      Buffer.from("\nendstream\n%%EOF", "latin1"),
    ]);

    const svc = new WorkspaceService(":memory:");
    const res = await handleWorkspaceHttpRequest(
      new Request("http://127.0.0.1/api/workspace/upload-source", {
        method: "POST",
        headers: {
          "Content-Type": "application/pdf",
          "x-upload-title": "Zero Copy PDF",
        },
        body: pdfBuf,
      }),
      svc,
      { authMode: "local_uat" }
    );
    assert.equal(res.status, 200);
    const json = (await res.json()) as { ingestedSource: { title: string; chunks: unknown[] } };
    assert.equal(json.ingestedSource.title, "Zero Copy PDF");
    assert.ok(json.ingestedSource.chunks.length >= 2);
  });

  it("C18: uploadWorkspacePdfBinary does not attach unapproved Tier 3 PDFs to source_set_members or orphan PDFs in the prior goal when synthesizeGoal=true", async () => {
    const svc = new WorkspaceService(":memory:");
    const pdfBuf = Buffer.from(
      "%PDF-1.4\n1 0 obj\n<<>>\nstream\nBT (Section 1: Tier 3 Unapproved PDF) Tj (Draft blog notes needing learner review.) Tj ET\nendstream\nendobj\n%%EOF",
      "latin1"
    );

    const res = await svc.uploadWorkspacePdfBinary({
      title: "Unapproved Tier 3 Blog PDF",
      publisher: "Random Blog",
      trustTier: 3,
      pdfBuffer: pdfBuf,
      synthesizeGoal: true,
    });

    assert.equal(res.ingestedSource.approvalStatus, "pending_learner");
    assert.ok(res.creationResult?.goalId);

    // Must NOT be in source_set_members of either the newly created goal OR the old seeded Git goal
    const memberRows = svc.store.db
      .prepare(`SELECT source_set_id FROM source_set_members WHERE source_id = ?`)
      .all(res.ingestedSource.sourceId) as Array<{ source_set_id: string }>;
    assert.equal(memberRows.length, 0);

    // Tier 4 PDF with synthesizeGoal=true should be attached ONLY to the new goal's Source Set (not old Git goal)
    const pdfT4 = Buffer.from(
      "%PDF-1.4\n1 0 obj\n<<>>\nstream\nBT (Section 1: Tier 4 Manual) Tj (Direct learner manual for new goal.) Tj ET\nendstream\nendobj\n%%EOF",
      "latin1"
    );
    const resT4 = await svc.uploadWorkspacePdfBinary({
      title: "Learner Tier 4 Manual",
      publisher: "Learner",
      trustTier: 4,
      pdfBuffer: pdfT4,
      synthesizeGoal: true,
    });
    const t4Members = svc.store.db
      .prepare(`SELECT source_set_id FROM source_set_members WHERE source_id = ?`)
      .all(resT4.ingestedSource.sourceId) as Array<{ source_set_id: string }>;
    assert.deepEqual(
      t4Members.map((r) => r.source_set_id),
      [resT4.creationResult!.sourceSetId]
    );
  });

  it("C19: deterministic synthesis hashes topic into idPrefix so topics sharing an 18-char prefix do not collide", async () => {
    const svc = new WorkspaceService(":memory:");
    const g1 = await svc.createGoalWithSynthesis({
      goalId: "GOAL-K8S-SEC",
      topic: "Enterprise Kubernetes Security",
    });
    const g2 = await svc.createGoalWithSynthesis({
      goalId: "GOAL-K8S-NET",
      topic: "Enterprise Kubernetes Networking",
    });
    const networkingConcepts = g2.workspace.concepts.filter((c) =>
      c.canonicalName.includes("Networking")
    );
    assert.equal(
      networkingConcepts.length,
      4,
      "Goal 2 must preserve all 4 of its own Networking concepts instead of colliding on idPrefix with Goal 1 Security concepts"
    );
  });

  it("C20: reviewCandidateSource rejects unknown sourceId loudly and createRelatedGoalWithKnowledgeReuse rejects empty sharedConceptIds", () => {
    const svc = new WorkspaceService(":memory:");
    assert.throws(
      () => svc.reviewWorkspaceSource({ sourceId: "", decision: "approved" }),
      /source not found/i
    );
    assert.throws(
      () =>
        svc.createWorkspaceRelatedGoal({
          newGoalId: "GOAL-EMPTY-SHARED",
          sharedConceptIds: [],
        }),
      /at least one shared concept/i
    );
  });

  it("C21: discoverPrimarySourcesWithTavily skips non-http(s) URLs per item without aborting valid results in the same batch", async () => {
    const svc = new WorkspaceService(":memory:");
    const res = await svc.sourcePipeline.discoverPrimarySourcesWithTavily(
      {
        userId: svc.seeded.userId,
        goalId: svc.seeded.goalId,
        sourceSetId: svc.seeded.sourceSetId,
        domainQuery: "rust ownership",
        nowIso: "2026-11-30T00:00:00Z",
      },
      {
        tavilyApiKey: "fake-tavily-key",
        fetchFn: async () =>
          new Response(
            JSON.stringify({
              results: [
                {
                  title: "Rust Book Ownership",
                  url: "https://doc.rust-lang.org/book/ch04-01-what-is-ownership.html",
                  content: "# Ownership\nEach value in Rust has a single owner at any time.",
                },
                {
                  title: "Bad FTP Result",
                  url: "ftp://files.example.org/rust.txt",
                  content: "Unsupported protocol should be skipped cleanly.",
                },
              ],
            }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          ),
      }
    );

    assert.equal(res.discoveryProvider, "tavily_live");
    assert.equal(res.sources.length, 1);
    assert.equal(res.sources[0].title, "Rust Book Ownership");
  });

  it("P10: SSR HTML does not duplicate sourceChunks into initial-workspace-state JSON and turn responses omit unused sourceChunks", async () => {
    const svc = new WorkspaceService(":memory:");
    const marker = "UNIQUE_P10_CORPUS_MARKER_XYZ";
    svc.uploadWorkspaceSource({
      title: "Large Manual P10",
      publisher: "Docs",
      trustTier: 4,
      rawText: `# Section 1\n${marker} body paragraph.`,
    });

    const htmlRes = await handleWorkspaceHttpRequest(
      new Request("http://127.0.0.1/workspace/GOAL-GIT-PR-01"),
      svc,
      { authMode: "local_uat" }
    );
    const html = await htmlRes.text();
    const stateMatch = html.match(
      /<script id="initial-workspace-state" type="application\/json">([\s\S]*?)<\/script>/
    );
    assert.ok(stateMatch, "SSR HTML must contain initial-workspace-state script");
    assert.equal(
      stateMatch[1].includes(marker),
      false,
      "initial-workspace-state JSON must not duplicate sourceChunks corpus text"
    );

    const turnRes = await svc.submitWorkspaceTurn({
      conceptId: "CON-BRANCH-ISOLATION",
      criterionId: "CRIT-BRANCH-ISOLATION",
      learnerUtterance: "Feature branches isolate commits from main.",
    });
    assert.equal(turnRes.workspace.sourceChunks.length, 0);
  });

  it("P11: seeded Git chunks include embeddings and submitLearnerTurn runs evaluateCriterionAttempt and embedTexts concurrently", async () => {
    const events: string[] = [];
    let releaseEval!: () => void;
    const evalGate = new Promise<void>((resolve) => {
      releaseEval = resolve;
    });

    const concurrentProvider = {
      async evaluateCriterionAttempt(input: { criterionId: string; requiredSubchecks: string[] }) {
        events.push("eval:start");
        await evalGate;
        events.push("eval:end");
        const subcheckResults: Record<string, boolean> = {};
        for (const k of input.requiredSubchecks) subcheckResults[k] = true;
        return {
          criterionId: input.criterionId,
          subcheckResults,
          observationStatus: "demonstrated" as const,
          misconceptionTag: "",
          blockingPrerequisiteConceptId: null,
          rationale: "ok",
        };
      },
      async embedTexts(texts: string[]) {
        events.push("embed:start");
        releaseEval();
        return texts.map(() => new Array(64).fill(0.1));
      },
      async generateSocraticTurn() {
        events.push("socratic:start");
        return {
          tutorMessage: "Good explanation.",
          revealedFullSolution: false,
          citations: [],
        };
      },
    };

    const svc = new WorkspaceService(":memory:", concurrentProvider);
    const nullEmbCount = (
      svc.store.db
        .prepare(`SELECT COUNT(*) AS cnt FROM source_chunks WHERE embedding_json IS NULL`)
        .get() as { cnt: number }
    ).cnt;
    assert.equal(nullEmbCount, 0, "Seeded source_chunks must not have NULL embedding_json");

    // Trigger turn on seeded goal (10 chunks > 6 so embedTexts runs); timeout would hang if sequential!
    const turnPromise = svc.submitWorkspaceTurn({
      conceptId: "CON-BRANCH-ISOLATION",
      criterionId: "CRIT-BRANCH-ISOLATION",
      learnerUtterance: "Branches isolate feature commits from main.",
    });
    const timer = setTimeout(() => releaseEval(), 250);
    await turnPromise;
    clearTimeout(timer);

    assert.ok(
      events.indexOf("embed:start") !== -1 &&
        events.indexOf("embed:start") < events.indexOf("eval:end"),
      `Expected embedTexts to start concurrently before evaluateCriterionAttempt ended; order was ${JSON.stringify(events)}`
    );
  });

  it("P12: discoverPrimarySourcesWithTavily batches embeddings for all new sources in a single embedTexts call", async () => {
    const svc = new WorkspaceService(":memory:");
    let embedCallCount = 0;
    const trackingLlm = {
      async evaluateCriterionAttempt() {
        throw new Error("unused");
      },
      async generateSocraticTurn() {
        throw new Error("unused");
      },
      async embedTexts(texts: string[]) {
        embedCallCount++;
        return texts.map(() => new Array(64).fill(0.25));
      },
    };

    const res = await svc.sourcePipeline.discoverPrimarySourcesWithTavily(
      {
        userId: svc.seeded.userId,
        goalId: svc.seeded.goalId,
        sourceSetId: svc.seeded.sourceSetId,
        domainQuery: "sqlite wal",
        nowIso: "2026-11-30T00:00:00Z",
      },
      {
        tavilyApiKey: "fake-tavily-key",
        llm: trackingLlm,
        fetchFn: async () =>
          new Response(
            JSON.stringify({
              results: [
                { title: "SQLite WAL 1", url: "https://sqlite.org/wal.html", content: "# WAL\nDetails 1" },
                { title: "SQLite WAL 2", url: "https://sqlite.org/pragma.html", content: "# Pragma\nDetails 2" },
                { title: "SQLite WAL 3", url: "https://sqlite.org/lockingv3.html", content: "# Locking\nDetails 3" },
              ],
            }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          ),
      }
    );

    assert.equal(res.sources.length, 3);
    assert.equal(
      embedCallCount,
      1,
      `Expected 1 batched embedTexts call for 3 Tavily sources, got ${embedCallCount}`
    );
  });

  it("P13: schema.sql defines secondary indexes on hot multi-user/goal lookup columns (no full-table SCAN)", () => {
    const svc = new WorkspaceService(":memory:");
    const queries = [
      `SELECT id FROM learning_goals WHERE user_id = 'USR-PRIMARY-01'`,
      `SELECT id FROM sources WHERE user_id = 'USR-PRIMARY-01' AND content_hash = 'H'`,
      `SELECT id FROM source_sets WHERE goal_id = 'GOAL-GIT-PR-01'`,
      `SELECT id FROM learner_highlights_notes WHERE user_id = 'USR-PRIMARY-01'`,
      `SELECT id FROM demonstration_criteria WHERE goal_id = 'GOAL-GIT-PR-01'`,
      `SELECT id FROM capabilities WHERE goal_id = 'GOAL-GIT-PR-01'`,
      `SELECT id FROM learner_state_snapshots WHERE user_id = 'USR-PRIMARY-01' AND goal_id = 'GOAL-GIT-PR-01'`,
    ];
    for (const q of queries) {
      const plan = svc.store.db
        .prepare(`EXPLAIN QUERY PLAN ${q}`)
        .all() as Array<{ detail: string }>;
      const detail = plan.map((p) => p.detail).join(" | ");
      assert.match(detail, /USING.*INDEX/i, `Expected index lookup for [${q}], got: ${detail}`);
    }
  });

  it("X13: verifyHs256Jwt rejects signed JWT tokens missing a numeric exp claim", async () => {
    const svc = new WorkspaceService(":memory:");
    const noExpToken = signHs256Jwt({ sub: "JWT-NO-EXP" }, "test-x13-secret");
    const res = await handleWorkspaceHttpRequest(
      new Request("http://127.0.0.1/api/workspace/state", {
        headers: { Authorization: `Bearer ${noExpToken}` },
      }),
      svc,
      { authMode: "supabase_jwt", jwtSecret: "test-x13-secret" }
    );
    assert.equal(res.status, 401);
  });

  it("X14: getActiveAuthMode fails closed loudly on unrecognized AUTH_MODE values instead of silently falling back to local_uat", () => {
    const prev = process.env.AUTH_MODE;
    try {
      process.env.AUTH_MODE = "supabase-jwt";
      assert.throws(() => getActiveAuthMode(), /invalid AUTH_MODE/i);
    } finally {
      if (prev === undefined) delete process.env.AUTH_MODE;
      else process.env.AUTH_MODE = prev;
    }
  });

  it("X15: classifyUrlTrustTier does not auto-trust arbitrary docs.* subdomains as Tier 1", () => {
    assert.equal(classifyUrlTrustTier("https://docs.evil-spam.example/guide"), 3);
    assert.equal(classifyUrlTrustTier("https://docs.python.org/3/library/venv.html"), 1);
    assert.equal(classifyUrlTrustTier("https://kubernetes.io/docs/concepts/"), 1);
  });

  it("X16: GoalOrchestrator scopes existingConceptCatalog and default Tier 1/2 source auto-linking strictly to the requesting user", async () => {
    let capturedCatalog: Array<{ id: string; title: string }> = [];
    const spyingLlm = {
      async evaluateCriterionAttempt() {
        throw new Error("unused");
      },
      async generateSocraticTurn() {
        throw new Error("unused");
      },
      async synthesizeGoalCurriculum(input: {
        topic: string;
        existingConceptCatalog?: Array<{ id: string; title: string }>;
      }) {
        capturedCatalog = input.existingConceptCatalog ?? [];
        return {
          title: input.topic,
          outcomeStatement: "Mastery",
          domain: "custom",
          synthesisSource: "deterministic_fallback" as const,
          concepts: [
            {
              id: `CON-${input.topic.replace(/[^A-Z0-9]/gi, "").slice(0, 12).toUpperCase()}`,
              slug: `slug_${input.topic.replace(/[^a-z0-9]/gi, "").slice(0, 12).toLowerCase()}`,
              title: input.topic,
              description: "Desc",
              domain: "custom",
              targetLevel: "working_knowledge" as const,
              criterionId: `CRIT-${input.topic.replace(/[^A-Z0-9]/gi, "").slice(0, 12).toUpperCase()}`,
              observableRubric: "Rubric",
              binarySubchecks: ["check_1"],
            },
          ],
          conceptEdges: [],
          capabilities: [],
          capabilityEdges: [],
        };
      },
    };

    const svc = new WorkspaceService(":memory:", spyingLlm);
    svc.ensureUserWorkspace("USR-UAT-01", "local_uat");
    svc.ensureUserWorkspace("USR-UAT-02", "local_uat");

    await svc.createGoalWithSynthesis({
      userId: "USR-UAT-01",
      goalId: "GOAL-X16-SECRET-A",
      topic: "Secret Project X16 Quantum",
    });
    const secretSource = svc.uploadWorkspaceSource({
      userId: "USR-UAT-01",
      goalId: "GOAL-X16-SECRET-A",
      title: "User A Tier 1 Secret Spec",
      publisher: "Internal",
      trustTier: 1,
      rawText: "# Internal\nConfidential User A Tier 1 doc.",
    });

    capturedCatalog = [];
    const userBGoal = await svc.createGoalWithSynthesis({
      userId: "USR-UAT-02",
      goalId: "GOAL-X16-USER-B",
      topic: "Public Topic B",
    });

    assert.equal(
      capturedCatalog.some((c) => c.title.includes("Secret Project X16 Quantum")),
      false,
      "User B synthesis catalog must not include User A's private concepts"
    );

    const linkedForeignSources = svc.store.db
      .prepare(
        `SELECT s.id FROM source_set_members ssm
           JOIN sources s ON s.id = ssm.source_id
          WHERE ssm.source_set_id = ? AND s.user_id != ?`
      )
      .all(userBGoal.creationResult.sourceSetId, "USR-UAT-02") as Array<{ id: string }>;
    assert.equal(
      linkedForeignSources.length,
      0,
      `User B's Source Set must not auto-link foreign sources (got ${JSON.stringify(linkedForeignSources)} vs ${secretSource.ingestedSource.sourceId})`
    );
  });

  it("X17: Gemini prompt builders bound utterance/chunk sizes and SocraticTutorEngine ignores hallucinated blockingPrerequisiteConceptId", async () => {
    const provider = new GeminiLLMProvider({ apiKey: "fake-key" });
    const rubricPayload = provider.buildRubricEvaluationPayload({
      criterionId: "CRIT-BRANCH-ISOLATION",
      requiredSubchecks: ["check_1"],
      learnerUtterance: "x".repeat(20_000),
      userDomainBackground: "y".repeat(10_000),
    });
    const serialized = JSON.stringify(rubricPayload);
    assert.ok(
      serialized.length < 10_000,
      `Expected bounded rubric payload (<10KB), got ${serialized.length} bytes`
    );

    // Hallucinated blockingPrerequisiteConceptId must not create a broken remediation detour
    const hallucinatingProvider = {
      async evaluateCriterionAttempt(input: { criterionId: string; requiredSubchecks: string[] }) {
        return {
          criterionId: input.criterionId,
          subcheckResults: Object.fromEntries(input.requiredSubchecks.map((k) => [k, false])),
          observationStatus: "partial" as const,
          misconceptionTag: "gap",
          blockingPrerequisiteConceptId: "CON-NONEXISTENT-HALLUCINATED",
          rationale: "missing prereq",
        };
      },
      async generateSocraticTurn() {
        return { tutorMessage: "Let's review.", revealedFullSolution: false, citations: [] };
      },
    };
    const svc = new WorkspaceService(":memory:", hallucinatingProvider);
    const turn = await svc.submitWorkspaceTurn({
      conceptId: "CON-PULL-REQUESTS",
      capabilityId: "CAP-REMOTE-PR",
      criterionId: "CRIT-CAP-REMOTE-PR",
      learnerUtterance: "I push directly.",
    });
    assert.equal(turn.turnResult.syllabusRoute.activeRemediationDetour, null);
  });

  it("X18: lt_user cookie includes HttpOnly and HTTP responses include core security headers", async () => {
    const svc = new WorkspaceService(":memory:");
    const res = await handleWorkspaceHttpRequest(
      new Request("http://127.0.0.1/workspace/GOAL-GIT-PR-01?user=USR-UAT-02"),
      svc,
      { authMode: "local_uat" }
    );
    assert.equal(res.status, 200);
    assert.match(res.headers.get("set-cookie") ?? "", /HttpOnly/i);
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
    assert.equal(res.headers.get("x-frame-options"), "DENY");
    assert.equal(res.headers.get("referrer-policy"), "no-referrer");
  });

  it("S10: GeminiLLMProvider logs a structured warning when a live API call fails and falls back to deterministic mode", async () => {
    const warnings: string[] = [];
    const origWarn = console.warn;
    console.warn = (...args: unknown[]) => {
      warnings.push(args.map(String).join(" "));
    };
    try {
      const provider = new GeminiLLMProvider({
        apiKey: "fake-key",
        fallbackToDeterministic: true,
        fetchFn: async () => new Response("Internal Error", { status: 503 }),
      });
      await provider.evaluateCriterionAttempt({
        criterionId: "CRIT-BRANCH-ISOLATION",
        requiredSubchecks: ["states_branch_isolates_from_main"],
        learnerUtterance: "Branches isolate commits from main.",
        userDomainBackground: "general",
      });
    } finally {
      console.warn = origWarn;
    }
    assert.ok(
      warnings.some((w) => w.includes("GeminiLLMProvider") && w.includes("503")),
      `Expected structured fallback warning via console.warn, got ${JSON.stringify(warnings)}`
    );
  });

  it("S12: submitWorkspaceTurn and addWorkspaceNote reuse open unaided activities consistently via shared helper", async () => {
    const svc = new WorkspaceService(":memory:");
    const started = svc.startWorkspaceActivity({
      activityScope: "concept_exercise",
      targetCriterionIds: ["CRIT-BRANCH-ISOLATION"],
    });
    const openActId = started.activity.activityEventId;
    const firstChunkId = svc.getWorkspaceState().sourceChunks[0].chunkId;

    const noteRes = svc.addWorkspaceNote({
      sourceChunkId: firstChunkId,
      selectionText: "branch isolation",
      noteType: "highlight",
      learnerComment: "pinned characterization",
    });
    const noteRow = svc.store.db
      .prepare(`SELECT activity_event_id FROM learner_highlights_notes WHERE id = ?`)
      .get(noteRes.savedNote.noteId) as { activity_event_id: string };
    assert.equal(noteRow.activity_event_id, openActId);
  });

  it("S13: GeminiLLMProvider uses a single shared generateContent helper and GoalOrchestrator instantiates DeterministicRubricProvider once", () => {
    const geminiCode = fs.readFileSync(path.resolve("src/lib/llm/gemini-provider.ts"), "utf8");
    const orchCode = fs.readFileSync(path.resolve("src/engine/goal-orchestrator.ts"), "utf8");
    assert.equal(
      (geminiCode.match(/:generateContent/g) ?? []).length,
      1,
      "Expected single shared :generateContent helper in GeminiLLMProvider"
    );
    assert.equal(
      orchCode.includes("new DeterministicRubricProvider().synthesizeGoalCurriculum.bind(\n"),
      false
    );
  });

  it("C22: workspace renderer initializes composer hidden concept/criterion IDs from active custom goal instead of hardcoding Git IDs", async () => {
    const svc = new WorkspaceService(":memory:");
    const created = await svc.createGoalWithSynthesis({
      goalId: "GOAL-CUSTOM-C22",
      topic: "PostgreSQL MVCC Internals",
    });
    const htmlRes = await handleWorkspaceHttpRequest(
      new Request(`http://127.0.0.1/workspace/${created.creationResult.goalId}`),
      svc,
      { authMode: "local_uat" }
    );
    const html = await htmlRes.text();
    const firstConcept = created.workspace.concepts[0];
    assert.ok(
      html.includes(`id="input-concept-id" value="${firstConcept.id}"`),
      `Expected #input-concept-id to initialize to custom goal concept ${firstConcept.id}`
    );
    assert.ok(
      html.includes(`id="input-criterion-id" value="${firstConcept.criterion.id}"`),
      `Expected #input-criterion-id to initialize to custom goal criterion ${firstConcept.criterion.id}`
    );
    assert.ok(html.includes('window.addEventListener("unhandledrejection"'));
  });

  it("P14: file-backed LearningStore configures PRAGMA synchronous = NORMAL alongside WAL mode", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "lt-p14-"));
    const dbFile = path.join(tmpDir, "test.db");
    let store: LearningStore | null = null;
    try {
      store = new LearningStore(dbFile);
      const syncRow = store.db.prepare("PRAGMA synchronous;").get() as { synchronous: number };
      assert.equal(syncRow.synchronous, 1, "Expected PRAGMA synchronous = NORMAL (1) under WAL");
    } finally {
      store?.db.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("P15: pendingConflictNotes only retains pending_learner Tier 3 notes and evicts entries after review", () => {
    const svc = new WorkspaceService(":memory:");
    const pendingMap = (
      svc.sourcePipeline as unknown as { pendingConflictNotes: Map<string, string> }
    ).pendingConflictNotes;

    // Auto-approved Tier 4 upload with conflictNote should not linger in pendingConflictNotes
    svc.uploadWorkspaceSource({
      title: "Tier 4 Conflict Doc",
      publisher: "Learner",
      trustTier: 4,
      conflictNote: "Minor style nuance",
      rawText: "# Style\nDetails here.",
    });
    assert.equal(pendingMap.size, 0, "Auto-approved uploads must not leak into pendingConflictNotes");

    // Tier 3 pending_learner upload should retain note until reviewed, then evict
    const t3 = svc.uploadWorkspaceSource({
      title: "Tier 3 Pending Conflict Doc",
      publisher: "Blog",
      trustTier: 3,
      conflictNote: "Disagrees with official spec",
      rawText: "# Blog\nAlternative practice.",
    });
    assert.equal(pendingMap.size, 1);

    svc.reviewWorkspaceSource({
      sourceId: t3.ingestedSource.sourceId,
      decision: "approved",
    });
    assert.equal(pendingMap.size, 0, "reviewCandidateSource must evict reviewed entry from pendingConflictNotes");
  });

  it("S14: #uat-user-selector includes seeded USR-PRIMARY-01 option so learners can switch back to the primary workspace", async () => {
    const svc = new WorkspaceService(":memory:");
    const res = await handleWorkspaceHttpRequest(
      new Request("http://127.0.0.1/workspace/GOAL-GIT-PR-01"),
      svc,
      { authMode: "local_uat" }
    );
    const html = await res.text();
    assert.ok(html.includes('value="USR-PRIMARY-01"'));
  });

  it("S15: dead PDF regex declarations (tjArrayRegex/tjSingleRegex) are removed while Tj/TJ extraction remains intact", () => {
    const code = fs.readFileSync(path.resolve("src/engine/source-pipeline.ts"), "utf8");
    assert.equal(code.includes("tjArrayRegex"), false);
    assert.equal(code.includes("tjSingleRegex"), false);

    const sample = Buffer.from(
      "%PDF-1.4\nstream\nBT [(Hello ) -10 (World)] TJ (Second Line) Tj ET\nendstream\n%%EOF",
      "latin1"
    );
    const extracted = extractTextFromPdfBuffer(sample);
    assert.ok(extracted.includes("Hello World"));
    assert.ok(extracted.includes("Second Line"));
  });
});
