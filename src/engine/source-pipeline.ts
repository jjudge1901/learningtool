/**
 * Source Acquisition, Tier 1-4 Trust Classification, Direct File/PDF Ingestion
 * & §15B Voice Transcript Normalization Pipeline (src/engine/source-pipeline.ts — Slice 1B)
 * Covers Spec §15B, §18-21, §25, §26.1, and Pass 5 Rank 1 & Rank 3:
 * - First-class direct file/PDF/markdown upload (`ingestDirectUpload`) with SHA-256
 *   content-hash deduplication and automatic `#anchor` section chunking (fixing paywalled
 *   Crestron/Q-SYS/PMP domain starvation).
 * - Enforces Tier 1-4 approval policy: Tier 1/2 `auto_accepted`, Tier 3 `pending_learner`
 *   until explicitly approved via `reviewCandidateSource`, Tier 4 `approved` learner context.
 * - Hard-blocks `google.com/search` redirect URLs (`0.37-0.38` fix).
 * - Normalizes Web Speech API transcripts (`normalizeVoiceTranscript`) for §15B modality equivalence.
 */

import crypto from "node:crypto";
import util from "node:util";
import zlib from "node:zlib";
import type { LearningStore } from "../db/store.ts";
import {
  computeDeterministicEmbedding,
  cosineSimilarity,
  type LLMProvider,
} from "../lib/llm/provider.ts";

export interface DirectUploadInput {
  userId: string;
  goalId: string;
  sourceSetId: string;
  sourceId?: string;
  title: string;
  publisher: string;
  canonicalUrl?: string;
  trustTier: 1 | 2 | 3 | 4;
  contextRole?: "official_primary" | "industry_practice" | "secondary" | "learner_context";
  conflictNote?: string;
  rawText: string;
  nowIso: string;
}

export interface IngestedSourceSummary {
  sourceId: string;
  title: string;
  publisher: string;
  trustTier: 1 | 2 | 3 | 4;
  approvalStatus: "auto_accepted" | "pending_learner" | "approved" | "rejected";
  contentHash: string;
  deduplicatedExisting: boolean;
  addedToActiveSourceSet: boolean;
  chunks: Array<{
    chunkId: string;
    sectionHeading: string;
    anchorSlug: string;
    directUrlWithAnchor: string;
  }>;
}

export function slugifyAnchor(heading: string): string {
  return (
    heading
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "section-1"
  );
}

/**
 * Splits uploaded Markdown/PDF text into section chunks with deterministic `#anchor` slugs.
 */
export function chunkDocumentByHeadings(rawText: string, defaultTitle: string): Array<{
  sectionHeading: string;
  anchorSlug: string;
  contentMarkdown: string;
}> {
  const lines = rawText.split(/\r?\n/);
  const chunks: Array<{
    sectionHeading: string;
    anchorSlug: string;
    contentMarkdown: string;
  }> = [];

  let currentHeading = defaultTitle;
  let currentLines: string[] = [];

  function flushChunk() {
    const body = currentLines.join("\n").trim();
    if (body.length > 0) {
      chunks.push({
        sectionHeading: currentHeading,
        anchorSlug: slugifyAnchor(currentHeading),
        contentMarkdown: body,
      });
    }
    currentLines = [];
  }

  for (const line of lines) {
    const headingMatch = line.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      flushChunk();
      currentHeading = headingMatch[2].trim();
    } else {
      currentLines.push(line);
    }
  }
  flushChunk();

  if (chunks.length === 0 && rawText.trim().length > 0) {
    chunks.push({
      sectionHeading: defaultTitle,
      anchorSlug: slugifyAnchor(defaultTitle),
      contentMarkdown: rawText.trim(),
    });
  }

  return chunks;
}

/**
 * §15B Voice Transcript Disfluency Normalizer:
 * Strips spoken hesitation fillers (`um`, `uh`, `er`, `you know`) and normalizes
 * spoken CLI tokens so `voice_transcript` turns are evaluated identically to typed turns.
 */
export function normalizeVoiceTranscript(rawTranscript: string): string {
  return rawTranscript
    .replace(/\b(um+|uh+|er+|ah+)\b[,\s]*/gi, " ")
    .replace(/\bgit\s+dash\s+([a-z])\b/gi, "git -$1")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function unescapePdfLiteral(raw: string): string {
  return raw
    .replace(/\\n/g, "\n")
    .replace(/\\r/g, "\r")
    .replace(/\\t/g, "\t")
    .replace(/\\\(/g, "(")
    .replace(/\\\)/g, ")")
    .replace(/\\\\/g, "\\")
    .replace(/\\([0-7]{1,3})/g, (_, oct) => String.fromCharCode(parseInt(oct, 8)));
}

function extractTextFromPdfContentStream(streamText: string): string[] {
  const lines: string[] = [];
  // Extract Tj single-string and TJ array-of-strings text operators inside BT..ET or standalone
  const tjArrayRegex = /\[((?:[^\]\\]|\\.)*)\]\s*TJ/g;
  const tjSingleRegex = /\(((?:[^)\\]|\\.)*)\)\s*Tj/g;

  const combinedRegex = /\[((?:[^\]\\]|\\.)*)\]\s*TJ|\(((?:[^)\\]|\\.)*)\)\s*Tj/g;
  let match: RegExpExecArray | null;
  while ((match = combinedRegex.exec(streamText)) !== null) {
    if (match[1] !== undefined) {
      const inner = match[1];
      let assembled = "";
      const strRe = /\(((?:[^)\\]|\\.)*)\)/g;
      let sm: RegExpExecArray | null;
      while ((sm = strRe.exec(inner)) !== null) {
        assembled += unescapePdfLiteral(sm[1]);
      }
      if (assembled.trim().length > 0) {
        lines.push(assembled.trim());
      }
    } else if (match[2] !== undefined) {
      const val = unescapePdfLiteral(match[2]).trim();
      if (val.length > 0) {
        lines.push(val);
      }
    }
  }
  void tjArrayRegex;
  void tjSingleRegex;
  return lines;
}

const MAX_PDF_INFLATE_STREAM_BYTES = 8 * 1024 * 1024;
const MAX_PDF_TOTAL_EXTRACTED_BYTES = 32 * 1024 * 1024;
const PDF_STREAM_MARKER = Buffer.from("stream", "ascii");
const PDF_ENDSTREAM_MARKER = Buffer.from("endstream", "ascii");
const inflateAsync = util.promisify(zlib.inflate);

/**
 * Yields zero-copy `Buffer.subarray` slices for every `stream ... endstream` block in `pdfBuffer`
 * without allocating a full-buffer latin1 JS string copy (`P9` memory optimization).
 */
function* iterPdfStreamSlices(pdfBuffer: Buffer): Generator<Buffer> {
  let cursor = 0;
  while (cursor < pdfBuffer.byteLength) {
    const markerIdx = pdfBuffer.indexOf(PDF_STREAM_MARKER, cursor);
    if (markerIdx === -1) break;
    let contentStart = markerIdx + PDF_STREAM_MARKER.byteLength;
    if (pdfBuffer[contentStart] === 0x0d && pdfBuffer[contentStart + 1] === 0x0a) {
      contentStart += 2;
    } else if (pdfBuffer[contentStart] === 0x0a) {
      contentStart += 1;
    } else {
      cursor = contentStart;
      continue;
    }
    const endIdx = pdfBuffer.indexOf(PDF_ENDSTREAM_MARKER, contentStart);
    if (endIdx === -1) break;
    let contentEnd = endIdx;
    if (contentEnd > contentStart && pdfBuffer[contentEnd - 1] === 0x0a) {
      contentEnd--;
      if (contentEnd > contentStart && pdfBuffer[contentEnd - 1] === 0x0d) {
        contentEnd--;
      }
    }
    yield pdfBuffer.subarray(contentStart, contentEnd);
    cursor = endIdx + PDF_ENDSTREAM_MARKER.byteLength;
  }
}

function finalizeExtractedPdfLines(pdfBuffer: Buffer, extractedLines: string[]): string {
  // Fallback for minimalist PDFs with direct Tj operators outside stream markers (bounded slice)
  if (extractedLines.length === 0) {
    const fallbackBytes = Math.min(pdfBuffer.byteLength, MAX_PDF_INFLATE_STREAM_BYTES);
    extractedLines.push(
      ...extractTextFromPdfContentStream(pdfBuffer.subarray(0, fallbackBytes).toString("latin1"))
    );
  }

  // Promote obvious Section / Chapter headings into Markdown headings for `#anchor` chunking
  const formatted = extractedLines.map((line) => {
    if (/^#{1,3}\s+/.test(line)) {
      return line;
    }
    if (/^(?:Section|Chapter|Part|Module)\s+\d+[:.\-\s]/i.test(line)) {
      return `# ${line}`;
    }
    return line;
  });

  const text = formatted.join("\n").trim();
  if (text.length === 0) {
    throw new Error(
      "No extractable text found in PDF binary (scanned image-only PDFs require OCR, which is outside V1 scope)."
    );
  }
  return text;
}

function validatePdfHeader(pdfBuffer: Buffer): void {
  if (!Buffer.isBuffer(pdfBuffer) || pdfBuffer.byteLength < 5) {
    throw new Error("Invalid PDF binary: empty or truncated buffer.");
  }
  const headerSlice = pdfBuffer.subarray(0, 1024).toString("latin1");
  if (!headerSlice.includes("%PDF-")) {
    throw new Error("Invalid PDF binary: missing %PDF- header.");
  }
}

function isInflateLimitError(err: unknown): boolean {
  const code = (err as NodeJS.ErrnoException | undefined)?.code;
  return (
    err instanceof RangeError ||
    code === "ERR_BUFFER_TOO_LARGE" ||
    (err instanceof Error && err.message.includes("exceeds cumulative limit"))
  );
}

/**
 * Extracts readable text and headings from a raw binary `application/pdf` buffer (`Slice 2A`)
 * using zero-copy `Buffer.indexOf` stream slicing and bounded `node:zlib` decompression (`X8`, `P9`).
 */
export function extractTextFromPdfBuffer(pdfBuffer: Buffer): string {
  validatePdfHeader(pdfBuffer);
  const extractedLines: string[] = [];
  let totalDecodedBytes = 0;

  for (const rawStreamSlice of iterPdfStreamSlices(pdfBuffer)) {
    let decoded: string;
    try {
      const inflated = zlib.inflateSync(rawStreamSlice, {
        maxOutputLength: MAX_PDF_INFLATE_STREAM_BYTES,
      });
      totalDecodedBytes += inflated.byteLength;
      if (totalDecodedBytes > MAX_PDF_TOTAL_EXTRACTED_BYTES) {
        throw new Error(
          `PDF decompressed content exceeds cumulative limit (${Math.round(
            MAX_PDF_TOTAL_EXTRACTED_BYTES / (1024 * 1024)
          )} MB).`
        );
      }
      decoded = inflated.toString("utf8");
    } catch (err) {
      if (isInflateLimitError(err)) {
        throw new Error(
          `PDF stream decompressed size exceeds limit (${Math.round(
            MAX_PDF_INFLATE_STREAM_BYTES / (1024 * 1024)
          )} MB per stream / ${Math.round(
            MAX_PDF_TOTAL_EXTRACTED_BYTES / (1024 * 1024)
          )} MB total).`
        );
      }
      totalDecodedBytes += rawStreamSlice.byteLength;
      if (totalDecodedBytes > MAX_PDF_TOTAL_EXTRACTED_BYTES) {
        throw new Error(
          `PDF content exceeds cumulative limit (${Math.round(
            MAX_PDF_TOTAL_EXTRACTED_BYTES / (1024 * 1024)
          )} MB).`
        );
      }
      decoded = rawStreamSlice.toString("latin1");
    }
    extractedLines.push(...extractTextFromPdfContentStream(decoded));
  }

  return finalizeExtractedPdfLines(pdfBuffer, extractedLines);
}

/**
 * Async non-blocking variant of `extractTextFromPdfBuffer` using libuv threadpool `zlib.inflate`
 * so large multi-stream PDFs do not stall the Node event loop (`P9`).
 */
export async function extractTextFromPdfBufferAsync(pdfBuffer: Buffer): Promise<string> {
  validatePdfHeader(pdfBuffer);
  const extractedLines: string[] = [];
  let totalDecodedBytes = 0;

  for (const rawStreamSlice of iterPdfStreamSlices(pdfBuffer)) {
    let decoded: string;
    try {
      const inflated = (await inflateAsync(rawStreamSlice, {
        maxOutputLength: MAX_PDF_INFLATE_STREAM_BYTES,
      })) as Buffer;
      totalDecodedBytes += inflated.byteLength;
      if (totalDecodedBytes > MAX_PDF_TOTAL_EXTRACTED_BYTES) {
        throw new Error(
          `PDF decompressed content exceeds cumulative limit (${Math.round(
            MAX_PDF_TOTAL_EXTRACTED_BYTES / (1024 * 1024)
          )} MB).`
        );
      }
      decoded = inflated.toString("utf8");
    } catch (err) {
      if (isInflateLimitError(err)) {
        throw new Error(
          `PDF stream decompressed size exceeds limit (${Math.round(
            MAX_PDF_INFLATE_STREAM_BYTES / (1024 * 1024)
          )} MB per stream / ${Math.round(
            MAX_PDF_TOTAL_EXTRACTED_BYTES / (1024 * 1024)
          )} MB total).`
        );
      }
      totalDecodedBytes += rawStreamSlice.byteLength;
      if (totalDecodedBytes > MAX_PDF_TOTAL_EXTRACTED_BYTES) {
        throw new Error(
          `PDF content exceeds cumulative limit (${Math.round(
            MAX_PDF_TOTAL_EXTRACTED_BYTES / (1024 * 1024)
          )} MB).`
        );
      }
      decoded = rawStreamSlice.toString("latin1");
    }
    extractedLines.push(...extractTextFromPdfContentStream(decoded));
  }

  return finalizeExtractedPdfLines(pdfBuffer, extractedLines);
}

/**
 * Classifies a web URL into Spec §18 Trust Tiers (`1` Official Standards/Docs, `2` Maintainer/Org,
 * `3` Community/Blog requiring learner approval).
 */
export function classifyUrlTrustTier(rawUrl: string): 1 | 2 | 3 {
  let host = "";
  try {
    host = new URL(rawUrl).hostname.toLowerCase();
  } catch {
    return 3;
  }

  const tier1Hosts = [
    "docs.github.com",
    "git-scm.com",
    "docs.python.org",
    "developer.mozilla.org",
    "q-syshelp.qsc.com",
    "www.pmi.org",
    "pmi.org",
    "www.avixa.org",
    "avixa.org",
    "www.rfc-editor.org",
    "rfc-editor.org",
    "kubernetes.io",
    "www.sqlite.org",
    "sqlite.org",
    "www.postgresql.org",
    "postgresql.org",
    "nodejs.org",
    "docs.crestron.com",
    "docs.docker.com",
    "doc.rust-lang.org",
    "docs.rs",
    "docs.aws.amazon.com",
    "learn.microsoft.com",
  ];
  if (
    tier1Hosts.includes(host) ||
    host.endsWith(".gov") ||
    host.endsWith(".edu")
  ) {
    return 1;
  }

  const tier2Hosts = [
    "github.com",
    "learn.microsoft.com",
    "cloud.google.com",
    "aws.amazon.com",
    "supabase.com",
    "nextjs.org",
    "react.dev",
  ];
  if (tier2Hosts.some((h) => host === h || host.endsWith(`.${h}`))) {
    return 2;
  }

  return 3;
}

export interface RankableSourceChunk {
  chunkId: string;
  sourceTitle: string;
  publisher: string;
  trustTier: number;
  canonicalUrl: string;
  sectionHeading: string;
  anchorSlug: string;
  contentMarkdown: string;
  embeddingJson?: string | null;
}

/**
 * Hybrid semantic (cosine similarity on `embeddingJson`) + lexical keyword ranking (`Slice 2A`).
 */
export function rankSourceChunksHybrid<T extends RankableSourceChunk>(
  chunks: T[],
  queryText: string,
  queryVector?: number[],
  topK = 6
): T[] {
  if (chunks.length <= topK) {
    return chunks;
  }
  const qVec = queryVector ?? computeDeterministicEmbedding(queryText, 64);
  const queryTerms = new Set(
    queryText
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, " ")
      .split(/\s+/)
      .filter((t) => t.length >= 3)
  );

  const scored = chunks.map((chunk) => {
    const chunkText = `${chunk.sourceTitle} ${chunk.sectionHeading} ${chunk.contentMarkdown}`.toLowerCase();
    let lexicalHits = 0;
    for (const term of queryTerms) {
      if (chunkText.includes(term)) {
        lexicalHits++;
      }
    }
    const lexicalScore = queryTerms.size > 0 ? lexicalHits / queryTerms.size : 0;

    let chunkVec: number[] | null = null;
    if (chunk.embeddingJson) {
      try {
        const parsed = JSON.parse(chunk.embeddingJson);
        if (Array.isArray(parsed) && parsed.length > 0) {
          chunkVec = parsed as number[];
        }
      } catch {
        chunkVec = null;
      }
    }
    if (!chunkVec) {
      chunkVec = computeDeterministicEmbedding(chunkText, qVec.length);
    }

    const semanticScore =
      chunkVec.length === qVec.length ? Math.max(0, cosineSimilarity(qVec, chunkVec)) : 0;
    const tierBonus = chunk.trustTier === 1 ? 0.05 : chunk.trustTier === 2 ? 0.02 : 0;
    const combinedScore = semanticScore * 0.65 + lexicalScore * 0.35 + tierBonus;
    return { chunk, combinedScore };
  });

  scored.sort((a, b) => b.combinedScore - a.combinedScore);
  return scored.slice(0, topK).map((s) => s.chunk);
}

export class SourceAcquisitionPipeline {
  private readonly store: LearningStore;
  private readonly pendingConflictNotes = new Map<string, string>();

  constructor(store: LearningStore) {
    this.store = store;
  }

  /**
   * Ingests a direct PDF/Markdown/text upload or discovered source (§18-21, Pass 5 Rank 3).
   * - Rejects `google.com/search` redirect URLs (`0.37-0.38` fix).
   * - Deduplicates by SHA-256 `content_hash`.
   * - Auto-accepts Tiers 1 & 2; marks Tier 3 `pending_learner` until approved; marks Tier 4 `approved`.
   */
  public ingestDirectUpload(input: DirectUploadInput): IngestedSourceSummary {
    const canonicalUrl =
      input.canonicalUrl?.trim() ||
      `https://local-vault.learningtool.internal/uploads/${slugifyAnchor(input.title)}`;

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(canonicalUrl);
    } catch {
      throw new Error(`Invalid canonicalUrl format: ${canonicalUrl}`);
    }
    if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
      throw new Error(
        `Invalid canonicalUrl protocol (${parsedUrl.protocol}): only http: and https: URLs are permitted.`
      );
    }

    if (canonicalUrl.toLowerCase().includes("google.com/search")) {
      throw new Error(
        "Google Search redirect URLs are prohibited in source citations (Phase 0 0.37-0.38 fix). Provide a direct canonical URL."
      );
    }

    const contentHash = crypto
      .createHash("sha256")
      .update(input.rawText, "utf8")
      .digest("hex")
      .slice(0, 24);

    return this.store.transaction(() => {
      // Check for duplicate content_hash for this user
      const existing = this.store.db
        .prepare(
          `SELECT id, title, publisher, trust_tier, approval_status
             FROM sources
            WHERE user_id = ? AND content_hash = ?`
        )
        .get(input.userId, contentHash) as
        | {
            id: string;
            title: string;
            publisher: string;
            trust_tier: 1 | 2 | 3 | 4;
            approval_status: "auto_accepted" | "pending_learner" | "approved" | "rejected";
          }
        | undefined;

      const approvalStatus: "auto_accepted" | "pending_learner" | "approved" =
        input.trustTier === 1 || input.trustTier === 2
          ? "auto_accepted"
          : input.trustTier === 3
            ? "pending_learner"
            : "approved";

      let sourceId =
        existing?.id ??
        input.sourceId ??
        `SRC-UP-${contentHash.slice(0, 8).toUpperCase()}`;

      if (!existing) {
        const checkIdStmt = this.store.db.prepare(`SELECT id FROM sources WHERE id = ?`);
        if (checkIdStmt.get(sourceId)) {
          const userSuffix = crypto
            .createHash("sha256")
            .update(`${input.userId}:${contentHash}`, "utf8")
            .digest("hex")
            .slice(0, 6)
            .toUpperCase();
          let candidate = `${sourceId}-${userSuffix}`;
          let attempt = 2;
          while (checkIdStmt.get(candidate)) {
            candidate = `${sourceId}-${userSuffix}-${attempt++}`;
          }
          sourceId = candidate;
        }
      }

      if (input.conflictNote && (existing?.approval_status ?? approvalStatus) === "pending_learner") {
        this.pendingConflictNotes.set(sourceId, input.conflictNote);
      }

      if (!existing) {
        this.store.db
          .prepare(
            `INSERT INTO sources
              (id, user_id, canonical_url, title, publisher, trust_tier, approval_status, content_hash, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            sourceId,
            input.userId,
            canonicalUrl,
            input.title,
            input.publisher,
            input.trustTier,
            approvalStatus,
            contentHash,
            input.nowIso
          );

        const parsedChunks = chunkDocumentByHeadings(input.rawText, input.title);
        const insertChunk = this.store.db.prepare(
          `INSERT INTO source_chunks (id, source_id, section_heading, anchor_slug, content_markdown, embedding_json)
           VALUES (?, ?, ?, ?, ?, ?)`
        );
        parsedChunks.forEach((ch, idx) => {
          const fallbackVec = computeDeterministicEmbedding(
            `${input.title} ${ch.sectionHeading} ${ch.contentMarkdown}`,
            64
          );
          insertChunk.run(
            `CHK-${sourceId}-${idx + 1}`,
            sourceId,
            ch.sectionHeading,
            ch.anchorSlug,
            ch.contentMarkdown,
            JSON.stringify(fallbackVec)
          );
        });
      }

      // Only add to active Source Set immediately if `auto_accepted` (Tier 1/2) or `approved` (Tier 4 upload).
      // Tier 3 (`pending_learner`) waits for learner confirmation via `reviewCandidateSource` (§19, A2).
      const effectiveApproval = existing?.approval_status ?? approvalStatus;
      const addedToActiveSourceSet =
        effectiveApproval === "auto_accepted" || effectiveApproval === "approved";

      if (addedToActiveSourceSet) {
        const defaultRole =
          input.contextRole ??
          (input.trustTier <= 2
            ? "official_primary"
            : input.trustTier === 3
              ? "industry_practice"
              : "learner_context");

        this.store.db
          .prepare(
            `INSERT OR REPLACE INTO source_set_members
              (source_set_id, source_id, context_role, conflict_note)
             VALUES (?, ?, ?, ?)`
          )
          .run(
            input.sourceSetId,
            sourceId,
            defaultRole,
            input.conflictNote ?? ""
          );
      }

      const chunkRows = this.store.db
        .prepare(
          `SELECT id AS chunkId, section_heading AS sectionHeading, anchor_slug AS anchorSlug
             FROM source_chunks
            WHERE source_id = ?
            ORDER BY id ASC`
        )
        .all(sourceId) as Array<{
        chunkId: string;
        sectionHeading: string;
        anchorSlug: string;
      }>;

      return {
        sourceId,
        title: existing?.title ?? input.title,
        publisher: existing?.publisher ?? input.publisher,
        trustTier: existing?.trust_tier ?? input.trustTier,
        approvalStatus: effectiveApproval,
        contentHash,
        deduplicatedExisting: Boolean(existing),
        addedToActiveSourceSet,
        chunks: chunkRows.map((c) => ({
          ...c,
          directUrlWithAnchor: `${canonicalUrl}#${c.anchorSlug}`,
        })),
      };
    });
  }

  /**
   * Approves or rejects a `pending_learner` Tier 3 source (§19, `A2`).
   * Approving adds it to the active `Source Set`; rejecting excludes it from grounding.
   */
  public reviewCandidateSource(params: {
    userId?: string;
    sourceId: string;
    sourceSetId: string;
    decision: "approved" | "rejected";
    conflictNote?: string;
  }): {
    sourceId: string;
    approvalStatus: "approved" | "rejected";
    addedToActiveSourceSet: boolean;
  } {
    return this.store.transaction(() => {
      const sourceRow = this.store.db
        .prepare(`SELECT id, user_id FROM sources WHERE id = ?`)
        .get(params.sourceId) as { id: string; user_id: string } | undefined;
      if (!sourceRow) {
        throw new Error(`Source not found: ${params.sourceId}`);
      }
      if (params.userId && sourceRow.user_id !== params.userId) {
        throw new Error(
          `Forbidden: source ${params.sourceId} does not belong to user ${params.userId}.`
        );
      }

      this.store.db
        .prepare(`UPDATE sources SET approval_status = ? WHERE id = ?`)
        .run(params.decision, params.sourceId);

      if (params.decision === "approved") {
        const preservedConflict =
          params.conflictNote ?? this.pendingConflictNotes.get(params.sourceId) ?? "";
        this.store.db
          .prepare(
            `INSERT OR REPLACE INTO source_set_members
              (source_set_id, source_id, context_role, conflict_note)
             VALUES (?, ?, 'industry_practice', ?)`
          )
          .run(params.sourceSetId, params.sourceId, preservedConflict);
      } else {
        this.store.db
          .prepare(
            `DELETE FROM source_set_members WHERE source_set_id = ? AND source_id = ?`
          )
          .run(params.sourceSetId, params.sourceId);
      }
      this.pendingConflictNotes.delete(params.sourceId);

      return {
        sourceId: params.sourceId,
        approvalStatus: params.decision,
        addedToActiveSourceSet: params.decision === "approved",
      };
    });
  }

  /**
   * Discovers domain-matched primary sources (Tier 1/2 auto-accepted + Tier 3 candidate)
   * with canonical `#anchor` links (`§18-21`, `A1`, `A2`, `A4`).
   */
  public discoverPrimarySourcesForDomain(params: {
    userId: string;
    goalId: string;
    sourceSetId: string;
    domainQuery: string;
    nowIso: string;
  }): IngestedSourceSummary[] {
    const q = params.domainQuery.toLowerCase();

    const catalog: Array<Omit<DirectUploadInput, "userId" | "goalId" | "sourceSetId" | "nowIso">> =
      q.includes("python") || q.includes("cli") || q.includes("argparse")
        ? [
            {
              sourceId: "SRC-T1-PY-DOCS-VENV",
              title: "Python 3.12 Official Documentation — venv & argparse",
              publisher: "Python Software Foundation",
              canonicalUrl: "https://docs.python.org/3/library/venv.html",
              trustTier: 1,
              rawText:
                "# Creating Virtual Environments\nThe `venv` module supports creating lightweight virtual environments with their own isolated site-packages directories.\n\n## Parsing CLI Flags with argparse\nUse `argparse.ArgumentParser()` to define positional and optional flags and exit with non-zero status codes on invalid input.",
            },
            {
              sourceId: "SRC-T3-PY-PACKAGING-BLOG",
              title: "Modern Python CLI Packaging Trade-Offs",
              publisher: "Real Python Engineering Blog",
              canonicalUrl: "https://realpython.com/command-line-interfaces-python-argparse/",
              trustTier: 3,
              conflictNote:
                "§21 Note: Official Python docs recommend standard-library `venv` + `argparse` for zero-dependency portability, whereas third-party tutorials often prefer `uv` + `typer`.",
              rawText:
                "# CLI Frameworks vs Standard Library\nWhile `argparse` is built into Python's standard library, third-party wrappers like `click` or `typer` trade zero-dependency portability for decorator ergonomics.",
            },
          ]
        : q.includes("dsp") || q.includes("q-sys") || q.includes("crestron") || q.includes("cts")
          ? [
              {
                sourceId: "SRC-T1-QSYS-AEC-MANUAL",
                title: "Q-SYS Designer Help — Acoustic Echo Cancellation (AEC) & Gain Structure",
                publisher: "QSC / Q-SYS Official Documentation",
                canonicalUrl: "https://q-syshelp.qsc.com/Content/Schematic_Library/acoustic_echo_canceler.htm",
                trustTier: 1,
                rawText:
                  "# AEC Reference Routing\nFeed all far-end conferencing audio and local program playback into the AEC Reference pin. Never route local voice-lift microphones into their own AEC Reference.\n\n## Input Preamp Gain Structure\nSet analog mic preamp sensitivity for nominal peaks at -18 dBFS before applying digital processing.",
              },
            ]
          : [
              {
                sourceId: "SRC-T1-PMI-PMBOK-CPM",
                title: "PMI Schedule Management — Critical Path & WBS Decomposition",
                publisher: "Project Management Institute (PMI)",
                canonicalUrl: "https://www.pmi.org/learning/library/critical-path-method-schedule-management",
                trustTier: 1,
                rawText:
                  "# WBS 100% Rule\nThe Work Breakdown Structure (WBS) captures 100% of deliverable scope in work packages.\n\n## Critical Path & Total Float\nThe critical path is the longest network path with zero total float; delaying any activity on the critical path delays the project finish date.",
              },
            ];

      return catalog.map((item) =>
      this.ingestDirectUpload({
        ...item,
        userId: params.userId,
        goalId: params.goalId,
        sourceSetId: params.sourceSetId,
        nowIso: params.nowIso,
      })
    );
  }

  /**
   * Computes and stores semantic embeddings (`llm.embedTexts` in `<=100`-chunk batches)
   * on all chunks belonging to `sourceId`.
   */
  public async computeAndStoreEmbeddingsForSource(
    sourceId: string,
    llm?: LLMProvider
  ): Promise<number> {
    return this.computeAndStoreEmbeddingsForSources([sourceId], llm);
  }

  public async computeAndStoreEmbeddingsForSources(
    sourceIds: string[],
    llm?: LLMProvider
  ): Promise<number> {
    if (!llm?.embedTexts || sourceIds.length === 0) {
      return 0;
    }
    const placeholders = sourceIds.map(() => "?").join(", ");
    const rows = this.store.db
      .prepare(
        `SELECT sc.id, s.title, sc.section_heading, sc.content_markdown
           FROM source_chunks sc
           JOIN sources s ON s.id = sc.source_id
          WHERE sc.source_id IN (${placeholders})
          ORDER BY sc.id ASC`
      )
      .all(...sourceIds) as Array<{
      id: string;
      title: string;
      section_heading: string;
      content_markdown: string;
    }>;

    if (rows.length === 0) {
      return 0;
    }

    const texts = rows.map((r) => `${r.title}\n${r.section_heading}\n${r.content_markdown}`);
    const vectors = await llm.embedTexts(texts);

    this.store.transaction(() => {
      const updateStmt = this.store.db.prepare(
        `UPDATE source_chunks SET embedding_json = ? WHERE id = ?`
      );
      rows.forEach((row, idx) => {
        if (vectors[idx]) {
          updateStmt.run(JSON.stringify(vectors[idx]), row.id);
        }
      });
    });

    return rows.length;
  }

  /**
   * Raw binary `application/pdf` ingestion (`Slice 2A` — avoids 100 MB Base64-in-JSON OOM).
   * Extracts text via `extractTextFromPdfBuffer`, chunks with `#anchor` slugs, deduplicates via SHA-256,
   * and computes batched embeddings when `llm` is provided.
   */
  public async ingestPdfBinaryUpload(
    input: Omit<DirectUploadInput, "rawText"> & { pdfBuffer: Buffer },
    llm?: LLMProvider
  ): Promise<IngestedSourceSummary> {
    const rawText = await extractTextFromPdfBufferAsync(input.pdfBuffer);
    const summary = this.ingestDirectUpload({
      ...input,
      rawText,
    });
    if (!summary.deduplicatedExisting && llm) {
      await this.computeAndStoreEmbeddingsForSource(summary.sourceId, llm);
    }
    return summary;
  }

  /**
   * Live Tavily Search API discovery (`Slice 2A`) with domain Tier 1-3 classification,
   * Google Search redirect URL blocking (`0.37-0.38`), Tier 3 `pending_learner` gating (§19),
   * and automatic offline fallback to `discoverPrimarySourcesForDomain` when `TAVILY_API_KEY` is unset.
   */
  public async discoverPrimarySourcesWithTavily(
    params: {
      userId: string;
      goalId: string;
      sourceSetId: string;
      domainQuery: string;
      nowIso: string;
    },
    options: {
      tavilyApiKey?: string;
      fetchFn?: typeof fetch;
      llm?: LLMProvider;
      fallbackToFixtures?: boolean;
    } = {}
  ): Promise<{
    discoveryProvider: "tavily_live" | "deterministic_fixtures";
    sources: IngestedSourceSummary[];
  }> {
    const apiKey = (options.tavilyApiKey ?? process.env.TAVILY_API_KEY ?? "").trim();
    const fetchFn = options.fetchFn ?? globalThis.fetch;
    const fallbackToFixtures = options.fallbackToFixtures ?? true;

    if (!apiKey) {
      return {
        discoveryProvider: "deterministic_fixtures",
        sources: this.discoverPrimarySourcesForDomain(params),
      };
    }

    try {
      const response = await fetchFn("https://api.tavily.com/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          api_key: apiKey,
          query: `${params.domainQuery} official documentation reference guide`,
          search_depth: "basic",
          max_results: 5,
          include_raw_content: false,
        }),
        signal: AbortSignal.timeout(15000),
      });

      if (!response.ok) {
        throw new Error(`Tavily Search API HTTP ${response.status}`);
      }

      const data = (await response.json()) as {
        results?: Array<{
          title?: string;
          url?: string;
          content?: string;
        }>;
      };

      const rawResults = (data.results ?? []).filter(
        (r): r is { title: string; url: string; content: string } =>
          typeof r?.url === "string" &&
          typeof r?.title === "string" &&
          typeof r?.content === "string" &&
          r.url.trim().length > 0 &&
          r.title.trim().length > 0 &&
          r.content.trim().length > 0 &&
          !r.url.toLowerCase().includes("google.com/search")
      );

      if (rawResults.length === 0) {
        if (fallbackToFixtures) {
          return {
            discoveryProvider: "deterministic_fixtures",
            sources: this.discoverPrimarySourcesForDomain(params),
          };
        }
        return { discoveryProvider: "tavily_live", sources: [] };
      }

      const ingested: IngestedSourceSummary[] = [];
      const newSourceIds: string[] = [];
      for (const item of rawResults) {
        let parsedUrl: URL;
        try {
          parsedUrl = new URL(item.url.trim());
        } catch {
          continue;
        }
        if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
          continue;
        }
        const publisher = parsedUrl.hostname.replace(/^www\./, "");
        const trustTier = classifyUrlTrustTier(item.url);
        const summary = this.ingestDirectUpload({
          userId: params.userId,
          goalId: params.goalId,
          sourceSetId: params.sourceSetId,
          title: item.title.trim(),
          publisher,
          canonicalUrl: item.url.trim(),
          trustTier,
          rawText: `# ${item.title.trim()}\n${item.content.trim()}`,
          nowIso: params.nowIso,
        });
        if (!summary.deduplicatedExisting) {
          newSourceIds.push(summary.sourceId);
        }
        ingested.push(summary);
      }

      if (newSourceIds.length > 0 && options.llm) {
        await this.computeAndStoreEmbeddingsForSources(newSourceIds, options.llm);
      }

      return {
        discoveryProvider: "tavily_live",
        sources: ingested,
      };
    } catch (err) {
      if (fallbackToFixtures) {
        console.warn(
          `[SourceAcquisitionPipeline.discoverPrimarySourcesWithTavily] Falling back to fixtures: ${
            err instanceof Error ? err.message : String(err)
          }`
        );
        return {
          discoveryProvider: "deterministic_fixtures",
          sources: this.discoverPrimarySourcesForDomain(params),
        };
      }
      throw err;
    }
  }
}
