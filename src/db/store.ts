/**
 * Relational Database Store & DAG Validator (src/db/store.ts)
 * Wraps Node 24's built-in `node:sqlite` DatabaseSync with ACID transactions
 * and enforces topological cycle detection on Concept & Capability graphs.
 */

import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";

export type CompetencyLevel =
  | "unverified"
  | "awareness"
  | "working_knowledge"
  | "proficiency"
  | "mastery";

export const LEVEL_ORDER: Record<CompetencyLevel, number> = {
  unverified: 0,
  awareness: 1,
  working_knowledge: 2,
  proficiency: 3,
  mastery: 4,
};

export type AssistanceLevel =
  | "unaided"
  | "cued_recognition"
  | "light_hint"
  | "heavy_hint"
  | "post_explanation_scaffolded"
  | "solution_revealed";

export type EvidenceDimension =
  | "recognition"
  | "unaided_recall"
  | "own_words_explanation"
  | "novel_application"
  | "scenario_selection"
  | "delayed_recall"
  | "teach_back";

export interface DependencyEdge {
  parentId: string;
  prerequisiteId: string;
  isBlocking: boolean;
  requiredLevel: Exclude<CompetencyLevel, "unverified">;
}

/**
 * Deterministic DAG edge sanitizer (`Slice 2A` Pass 5 mitigation).
 * Strips self-loops (`parentId === prerequisiteId`), removes dangling node IDs
 * not present in `validNodeIds`, and deduplicates `(parentId, prerequisiteId)` edges
 * before topological cycle validation (`detectCycles`).
 */
export function sanitizeDependencyEdges(
  edges: DependencyEdge[],
  validNodeIds: ReadonlySet<string>,
  existingEdges: DependencyEdge[] = []
): { sanitized: DependencyEdge[]; droppedCount: number } {
  const seen = new Set<string>();
  const sanitized: DependencyEdge[] = [];
  let droppedCount = 0;

  // Build adjacency map from existing edges + accepted edges so back-edges are dropped deterministically
  const adj = new Map<string, Set<string>>();
  for (const e of existingEdges) {
    const set = adj.get(e.parentId) ?? new Set<string>();
    set.add(e.prerequisiteId);
    adj.set(e.parentId, set);
  }

  const canReach = (start: string, target: string): boolean => {
    const visited = new Set<string>();
    const stack = [start];
    while (stack.length > 0) {
      const cur = stack.pop()!;
      if (cur === target) return true;
      if (visited.has(cur)) continue;
      visited.add(cur);
      const next = adj.get(cur);
      if (next) {
        for (const n of next) {
          if (!visited.has(n)) stack.push(n);
        }
      }
    }
    return false;
  };

  for (const edge of edges) {
    if (
      !edge ||
      !edge.parentId ||
      !edge.prerequisiteId ||
      edge.parentId === edge.prerequisiteId ||
      !validNodeIds.has(edge.parentId) ||
      !validNodeIds.has(edge.prerequisiteId)
    ) {
      droppedCount++;
      continue;
    }
    const key = `${edge.parentId}=>${edge.prerequisiteId}`;
    if (seen.has(key) || canReach(edge.prerequisiteId, edge.parentId)) {
      droppedCount++;
      continue;
    }
    seen.add(key);
    const set = adj.get(edge.parentId) ?? new Set<string>();
    set.add(edge.prerequisiteId);
    adj.set(edge.parentId, set);
    sanitized.push(edge);
  }

  return { sanitized, droppedCount };
}

/**
 * Deterministic topological cycle check (`Pass 5` Rank 2 mitigation).
 * Throws an error if adding or validating dependency edges creates a cycle.
 */
export function detectCycles(edges: DependencyEdge[]): void {
  const adj = new Map<string, string[]>();
  const nodes = new Set<string>();

  for (const edge of edges) {
    nodes.add(edge.parentId);
    nodes.add(edge.prerequisiteId);
    const list = adj.get(edge.parentId) ?? [];
    list.push(edge.prerequisiteId);
    adj.set(edge.parentId, list);
  }

  const state = new Map<string, "visiting" | "visited">();

  function dfs(node: string, trail: string[]): void {
    const cur = state.get(node);
    if (cur === "visiting") {
      throw new Error(
        `Cyclic dependency detected in graph: ${[...trail, node].join(" -> ")}`
      );
    }
    if (cur === "visited") {
      return;
    }
    state.set(node, "visiting");
    trail.push(node);
    for (const next of adj.get(node) ?? []) {
      dfs(next, trail);
    }
    trail.pop();
    state.set(node, "visited");
  }

  for (const node of nodes) {
    if (!state.has(node)) {
      dfs(node, []);
    }
  }
}

let cachedSchemaSql: string | null = null;

export class LearningStore {
  public readonly db: DatabaseSync;
  private transactionDepth = 0;

  constructor(dbPath = ":memory:") {
    this.db = new DatabaseSync(dbPath);
    this.db.exec("PRAGMA foreign_keys = ON;");
    this.db.exec("PRAGMA busy_timeout = 5000;");
    if (dbPath !== ":memory:") {
      this.db.exec("PRAGMA journal_mode = WAL;");
      this.db.exec("PRAGMA synchronous = NORMAL;");
    }
    if (cachedSchemaSql === null) {
      const __dirname = path.dirname(fileURLToPath(import.meta.url));
      cachedSchemaSql = fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8");
    }
    this.db.exec(cachedSchemaSql);
    this.ensureSlice2Columns();
  }

  /**
   * Idempotently migrates pre-Slice-2A SQLite files on disk by adding missing Slice 2A columns.
   */
  private ensureSlice2Columns(): void {
    const migrations: Array<{ table: string; column: string; ddl: string }> = [
      {
        table: "users",
        column: "auth_provider",
        ddl: "ALTER TABLE users ADD COLUMN auth_provider TEXT NOT NULL DEFAULT 'local_uat'",
      },
      {
        table: "learning_goals",
        column: "synthesis_source",
        ddl: "ALTER TABLE learning_goals ADD COLUMN synthesis_source TEXT NOT NULL DEFAULT 'template'",
      },
      {
        table: "source_chunks",
        column: "embedding_json",
        ddl: "ALTER TABLE source_chunks ADD COLUMN embedding_json TEXT",
      },
    ];
    for (const m of migrations) {
      const cols = this.db
        .prepare(`PRAGMA table_info(${m.table})`)
        .all() as Array<{ name: string }>;
      if (!cols.some((c) => c.name === m.column)) {
        this.db.exec(m.ddl);
      }
    }
  }

  /**
   * Executes a callback inside an atomic SQL transaction (`BEGIN IMMEDIATE ... COMMIT`,
   * or `SAVEPOINT` when nested).
   * Ensures `Activity History`, `Evidence History`, `Current Learner State`, and
   * `Living Syllabus Route` never diverge (fixing Phase 0 `0.21-0.23`).
   */
  public transaction<T>(fn: () => T): T {
    const isOuter = this.transactionDepth === 0;
    const savepointName = `sp_${this.transactionDepth}`;
    this.db.exec(isOuter ? "BEGIN IMMEDIATE;" : `SAVEPOINT ${savepointName};`);
    this.transactionDepth++;
    try {
      const result = fn();
      this.db.exec(isOuter ? "COMMIT;" : `RELEASE SAVEPOINT ${savepointName};`);
      return result;
    } catch (err) {
      this.db.exec(
        isOuter
          ? "ROLLBACK;"
          : `ROLLBACK TO SAVEPOINT ${savepointName}; RELEASE SAVEPOINT ${savepointName};`
      );
      throw err;
    } finally {
      this.transactionDepth--;
    }
  }

  public addConceptDependency(edge: DependencyEdge): void {
    const existing = this.db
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
    }>;

    const allEdges: DependencyEdge[] = [
      ...existing.map((e) => ({
        parentId: e.parentId,
        prerequisiteId: e.prerequisiteId,
        isBlocking: Boolean(e.isBlocking),
        requiredLevel: e.requiredLevel,
      })),
      edge,
    ];

    detectCycles(allEdges);

    this.db
      .prepare(
        `INSERT OR REPLACE INTO concept_dependencies
          (parent_concept_id, prerequisite_concept_id, is_blocking, default_required_level)
         VALUES (?, ?, ?, ?)`
      )
      .run(
        edge.parentId,
        edge.prerequisiteId,
        edge.isBlocking ? 1 : 0,
        edge.requiredLevel
      );
  }
}
