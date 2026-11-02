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
    if (cachedSchemaSql === null) {
      const __dirname = path.dirname(fileURLToPath(import.meta.url));
      cachedSchemaSql = fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8");
    }
    this.db.exec(cachedSchemaSql);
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
