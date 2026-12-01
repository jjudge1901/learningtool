-- =============================================================================
-- Adaptive Learning Platform (learningtool) — Relational Schema (v2.3 Spec)
-- Covers §5A-5B.3, §16.1, §18-21, §23.4-23.5, §27.1-27.2, §29, §38.1-38.2, §39
-- Compatible with PostgreSQL (Supabase) and SQLite 3 (node:sqlite test engine)
-- =============================================================================

-- 1. Account & User Layer (§32, §33, Phase 0 0.15 prior-domain context)
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  passkey_credential_id TEXT,
  domain_background_notes TEXT NOT NULL DEFAULT '',
  auth_provider TEXT NOT NULL DEFAULT 'local_uat',
  created_at TEXT NOT NULL
);

-- 2. Shared Account-Wide Concept Graph (§5A, §5A.1)
CREATE TABLE IF NOT EXISTS concepts (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  canonical_domain TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS concept_dependencies (
  parent_concept_id TEXT NOT NULL REFERENCES concepts(id),
  prerequisite_concept_id TEXT NOT NULL REFERENCES concepts(id),
  is_blocking INTEGER NOT NULL DEFAULT 1,
  default_required_level TEXT NOT NULL CHECK (
    default_required_level IN ('awareness', 'working_knowledge', 'proficiency', 'mastery')
  ),
  PRIMARY KEY (parent_concept_id, prerequisite_concept_id)
);

-- 3. Shared Content Library, Source Trust Hierarchy & Chunks (§18-21, §25, §26.1)
CREATE TABLE IF NOT EXISTS sources (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  canonical_url TEXT NOT NULL,
  title TEXT NOT NULL,
  publisher TEXT NOT NULL,
  trust_tier INTEGER NOT NULL CHECK (trust_tier BETWEEN 1 AND 4),
  approval_status TEXT NOT NULL CHECK (
    approval_status IN ('auto_accepted', 'pending_learner', 'approved', 'rejected')
  ),
  content_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS source_chunks (
  id TEXT PRIMARY KEY,
  source_id TEXT NOT NULL REFERENCES sources(id),
  section_heading TEXT NOT NULL,
  anchor_slug TEXT NOT NULL,
  content_markdown TEXT NOT NULL,
  embedding_json TEXT
);

CREATE TABLE IF NOT EXISTS learner_highlights_notes (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  source_chunk_id TEXT NOT NULL REFERENCES source_chunks(id),
  activity_event_id TEXT,
  selection_text TEXT NOT NULL,
  note_type TEXT NOT NULL CHECK (note_type IN ('highlight', 'tutor_note')),
  learner_comment TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

-- 4. Learning Goals, Capabilities & Dependencies (§4-4.4, §5A.1, §33 UAT Templates)
CREATE TABLE IF NOT EXISTS learning_goals (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  title TEXT NOT NULL,
  outcome_statement TEXT NOT NULL,
  target_date TEXT,
  status TEXT NOT NULL CHECK (status IN ('active', 'paused', 'completed')),
  template_source_goal_id TEXT,
  synthesis_source TEXT NOT NULL DEFAULT 'template',
  planned_session_minutes INTEGER NOT NULL DEFAULT 25,
  recommended_weekly_sessions INTEGER NOT NULL DEFAULT 3,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS capabilities (
  id TEXT PRIMARY KEY,
  goal_id TEXT NOT NULL REFERENCES learning_goals(id),
  title TEXT NOT NULL,
  action_description TEXT NOT NULL,
  sequence_order INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS capability_dependencies (
  capability_id TEXT NOT NULL REFERENCES capabilities(id),
  prerequisite_capability_id TEXT NOT NULL REFERENCES capabilities(id),
  is_blocking INTEGER NOT NULL DEFAULT 1,
  required_level TEXT NOT NULL CHECK (
    required_level IN ('awareness', 'working_knowledge', 'proficiency', 'mastery')
  ),
  PRIMARY KEY (capability_id, prerequisite_capability_id)
);

CREATE TABLE IF NOT EXISTS capability_concepts (
  capability_id TEXT NOT NULL REFERENCES capabilities(id),
  concept_id TEXT NOT NULL REFERENCES concepts(id),
  is_blocking INTEGER NOT NULL DEFAULT 1,
  required_concept_level TEXT NOT NULL CHECK (
    required_concept_level IN ('awareness', 'working_knowledge', 'proficiency', 'mastery')
  ),
  PRIMARY KEY (capability_id, concept_id)
);

CREATE TABLE IF NOT EXISTS goal_concepts (
  goal_id TEXT NOT NULL REFERENCES learning_goals(id),
  concept_id TEXT NOT NULL REFERENCES concepts(id),
  target_competency_level TEXT NOT NULL CHECK (
    target_competency_level IN ('awareness', 'working_knowledge', 'proficiency', 'mastery')
  ),
  PRIMARY KEY (goal_id, concept_id)
);

-- 5. Versioned Demonstration Criteria & Scoped Source Sets (§5B.1-5B.2, §20B, §21)
CREATE TABLE IF NOT EXISTS demonstration_criteria (
  id TEXT PRIMARY KEY,
  version INTEGER NOT NULL DEFAULT 1,
  target_type TEXT NOT NULL CHECK (target_type IN ('concept', 'capability')),
  target_id TEXT NOT NULL,
  goal_id TEXT NOT NULL REFERENCES learning_goals(id),
  required_level TEXT NOT NULL CHECK (
    required_level IN ('awareness', 'working_knowledge', 'proficiency', 'mastery')
  ),
  observable_behavior_rubric TEXT NOT NULL,
  binary_subchecks_json TEXT NOT NULL,
  requires_unaided INTEGER NOT NULL DEFAULT 1,
  requires_execution_or_description TEXT NOT NULL CHECK (
    requires_execution_or_description IN ('description', 'command_or_artifact')
  ),
  source_chunk_ids_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS source_sets (
  id TEXT PRIMARY KEY,
  goal_id TEXT NOT NULL REFERENCES learning_goals(id),
  name TEXT NOT NULL,
  policy_notes TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS source_set_members (
  source_set_id TEXT NOT NULL REFERENCES source_sets(id),
  source_id TEXT NOT NULL REFERENCES sources(id),
  context_role TEXT NOT NULL CHECK (
    context_role IN ('official_primary', 'industry_practice', 'secondary', 'learner_context')
  ),
  conflict_note TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (source_set_id, source_id)
);

-- 6. Record 1: Activity History (§27.1 — What the learner did or attempted)
CREATE TABLE IF NOT EXISTS activity_events (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  goal_id TEXT NOT NULL REFERENCES learning_goals(id),
  session_id TEXT NOT NULL,
  activity_scope TEXT NOT NULL CHECK (
    activity_scope IN (
      'diagnostic',
      'concept_exercise',
      'capability_challenge',
      'integration_challenge',
      'reading',
      'interactive_diagram',
      'deep_dive'
    )
  ),
  capability_id TEXT,
  target_criterion_ids_json TEXT NOT NULL,
  source_set_id TEXT NOT NULL REFERENCES source_sets(id),
  status TEXT NOT NULL CHECK (status IN ('started', 'completed', 'interrupted', 'deferred')),
  current_assistance_level TEXT NOT NULL DEFAULT 'unaided' CHECK (
    current_assistance_level IN (
      'unaided',
      'cued_recognition',
      'light_hint',
      'heavy_hint',
      'post_explanation_scaffolded',
      'solution_revealed'
    )
  ),
  planned_minutes INTEGER NOT NULL DEFAULT 15,
  actual_minutes INTEGER NOT NULL DEFAULT 0,
  is_deep_dive INTEGER NOT NULL DEFAULT 0,
  deep_dive_topic TEXT NOT NULL DEFAULT '',
  transcript_json TEXT NOT NULL DEFAULT '[]',
  started_at TEXT NOT NULL,
  ended_at TEXT
);

-- 7. Record 2: Evidence History (§5B, §5B.3, §27.1 — What an activity demonstrated)
CREATE TABLE IF NOT EXISTS evidence_observations (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  activity_event_id TEXT NOT NULL REFERENCES activity_events(id),
  shared_observation_group_id TEXT,
  concept_id TEXT NOT NULL REFERENCES concepts(id),
  capability_id TEXT,
  criterion_id TEXT NOT NULL REFERENCES demonstration_criteria(id),
  criterion_version INTEGER NOT NULL,
  observation_status TEXT NOT NULL CHECK (
    observation_status IN ('demonstrated', 'partial', 'contradicted', 'untested')
  ),
  subcheck_results_json TEXT NOT NULL DEFAULT '{}',
  evidence_dimension TEXT NOT NULL CHECK (
    evidence_dimension IN (
      'recognition',
      'unaided_recall',
      'own_words_explanation',
      'novel_application',
      'scenario_selection',
      'delayed_recall',
      'teach_back'
    )
  ),
  assistance_level TEXT NOT NULL CHECK (
    assistance_level IN (
      'unaided',
      'cued_recognition',
      'light_hint',
      'heavy_hint',
      'post_explanation_scaffolded',
      'solution_revealed'
    )
  ),
  learner_confidence TEXT NOT NULL CHECK (
    learner_confidence IN ('low', 'medium', 'high', 'unknown')
  ),
  misconception_tag TEXT NOT NULL DEFAULT '',
  grounding_source_chunk_ids_json TEXT NOT NULL DEFAULT '[]',
  evaluator_rationale TEXT NOT NULL,
  observed_at TEXT NOT NULL
);

-- 8. Record 3: Current Learner State & Snapshots (§7, §27.1, §29 Rollback)
CREATE TABLE IF NOT EXISTS learner_competency_state (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  target_type TEXT NOT NULL CHECK (target_type IN ('concept', 'capability')),
  target_id TEXT NOT NULL,
  current_level TEXT NOT NULL CHECK (
    current_level IN ('unverified', 'awareness', 'working_knowledge', 'proficiency', 'mastery')
  ),
  uncertainty_flag INTEGER NOT NULL DEFAULT 0,
  prerequisite_anomaly_flag INTEGER NOT NULL DEFAULT 0,
  supporting_observation_ids_json TEXT NOT NULL DEFAULT '[]',
  blocking_gap_criterion_ids_json TEXT NOT NULL DEFAULT '[]',
  last_verified_at TEXT,
  retention_due_at TEXT,
  state_version INTEGER NOT NULL DEFAULT 1,
  UNIQUE (user_id, target_type, target_id)
);

CREATE TABLE IF NOT EXISTS learner_state_snapshots (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  goal_id TEXT NOT NULL REFERENCES learning_goals(id),
  snapshot_version INTEGER NOT NULL,
  state_json TEXT NOT NULL,
  reason TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- 9. Operational Learning Engagement State (§16.1 — Isolated from Competency)
CREATE TABLE IF NOT EXISTS learning_engagement_state (
  user_id TEXT NOT NULL REFERENCES users(id),
  goal_id TEXT NOT NULL REFERENCES learning_goals(id),
  plan_version INTEGER NOT NULL DEFAULT 1,
  window_days INTEGER NOT NULL DEFAULT 14,
  planned_sessions INTEGER NOT NULL DEFAULT 6,
  actual_sessions INTEGER NOT NULL DEFAULT 0,
  typical_duration_minutes INTEGER NOT NULL DEFAULT 25,
  abandoned_count INTEGER NOT NULL DEFAULT 0,
  consecutive_deferrals INTEGER NOT NULL DEFAULT 0,
  days_since_last_session INTEGER NOT NULL DEFAULT 0,
  retention_verification_due INTEGER NOT NULL DEFAULT 0,
  goal_review_recommended INTEGER NOT NULL DEFAULT 0,
  goal_review_reasons_json TEXT NOT NULL DEFAULT '[]',
  PRIMARY KEY (user_id, goal_id)
);

-- 10. Living Syllabus Route & Revisions (§23.4, §23.5, §24.1)
CREATE TABLE IF NOT EXISTS living_syllabus_routes (
  goal_id TEXT PRIMARY KEY REFERENCES learning_goals(id),
  route_version INTEGER NOT NULL DEFAULT 1,
  active_node_type TEXT NOT NULL CHECK (active_node_type IN ('concept', 'capability')),
  active_node_id TEXT NOT NULL,
  top_priorities_json TEXT NOT NULL DEFAULT '[]',
  capability_path_json TEXT NOT NULL DEFAULT '[]',
  active_remediation_detour_json TEXT,
  deep_dive_branches_json TEXT NOT NULL DEFAULT '[]',
  drift_alert_active INTEGER NOT NULL DEFAULT 0,
  drift_alert_message TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS route_revisions (
  id TEXT PRIMARY KEY,
  goal_id TEXT NOT NULL REFERENCES learning_goals(id),
  route_version INTEGER NOT NULL,
  trigger_type TEXT NOT NULL CHECK (
    trigger_type IN (
      'initial_seed',
      'diagnostic',
      'evidence_update',
      'prerequisite_gap',
      'remediation_return',
      'retention_failure',
      'deep_dive',
      'pace_change',
      'cross_goal_reuse',
      'rollback'
    )
  ),
  trigger_ref_id TEXT NOT NULL,
  human_summary TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- 11. Product Maintenance Decision Log (§39)
CREATE TABLE IF NOT EXISTS product_decision_log (
  id TEXT PRIMARY KEY,
  decided_at TEXT NOT NULL,
  decision TEXT NOT NULL,
  reason TEXT NOT NULL,
  alternatives_considered TEXT NOT NULL,
  implications TEXT NOT NULL
);

-- 12. Secondary Foreign-Key & Lookup Indexes (P1 & P13 Audit Fixes)
CREATE INDEX IF NOT EXISTS idx_source_chunks_source_id ON source_chunks(source_id);
CREATE INDEX IF NOT EXISTS idx_activity_events_user_goal ON activity_events(user_id, goal_id);
CREATE INDEX IF NOT EXISTS idx_evidence_obs_user_concept ON evidence_observations(user_id, concept_id);
CREATE INDEX IF NOT EXISTS idx_evidence_obs_user_cap ON evidence_observations(user_id, capability_id);
CREATE INDEX IF NOT EXISTS idx_route_revisions_goal_ver ON route_revisions(goal_id, route_version);
CREATE INDEX IF NOT EXISTS idx_learning_goals_user_id ON learning_goals(user_id);
CREATE INDEX IF NOT EXISTS idx_sources_user_hash ON sources(user_id, content_hash);
CREATE INDEX IF NOT EXISTS idx_source_sets_goal_id ON source_sets(goal_id);
CREATE INDEX IF NOT EXISTS idx_highlights_notes_user_id ON learner_highlights_notes(user_id);
CREATE INDEX IF NOT EXISTS idx_demo_criteria_goal_id ON demonstration_criteria(goal_id);
CREATE INDEX IF NOT EXISTS idx_capabilities_goal_id ON capabilities(goal_id);
CREATE INDEX IF NOT EXISTS idx_state_snapshots_user_goal ON learner_state_snapshots(user_id, goal_id);
