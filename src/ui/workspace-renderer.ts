/**
 * Responsive 3-Pane Workspace SSR + Interactive Client Renderer (src/ui/workspace-renderer.ts)
 * Renders the complete 3-Pane Git/GitHub Learning Workspace (`Slice 1A.2`):
 * - Left Pane: Living Syllabus, Top 3 Priorities, Remediation Detour Banner, Capability Path,
 *   Concept Graph Cards (with 0.18 Anomaly & Awareness Cap badges), and Epistemic Audit Logs.
 * - Center Pane: Learning View, Borrowed 8-Step Interactive PR Diagram (0.30), Two-Stage
 *   Integration Challenge (0.47), Docked Socratic Tutor, and the §3.2
 *   "Switch to Direct Explanation (Marks Attempt Assisted)" button (Pass 5 Rank 3).
 * - Right Pane: Grounded Source Reader across Tiers 1-4 with direct `#anchor` deep links
 *   (never Google Search URLs, 0.37-0.38), §21 Conflict Callouts, and persistent Highlights/Notes (0.42).
 */

import type { WorkspaceViewModel } from "../server/workspace-service.ts";

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const TIER_LABELS: Record<number, string> = {
  1: "Tier 1 · Primary Official",
  2: "Tier 2 · Maintainer Practice",
  3: "Tier 3 · Vetted Teaching",
  4: "Tier 4 · Supplemental",
};

export function renderWorkspaceHtml(vm: WorkspaceViewModel): string {
  const initialJson = JSON.stringify(vm).replace(/</g, "\\u003c");

  const goalOptionsHtml = vm.goals
    .map(
      (g) =>
        `<option value="${escapeHtml(g.id)}" ${
          g.id === vm.activeGoal.id ? "selected" : ""
        }>${escapeHtml(g.id)} — ${escapeHtml(g.title)}</option>`
    )
    .join("");

  const detour = vm.syllabusRoute.activeRemediationDetour;
  const detourHtml = detour
    ? `<div id="remediation-detour-banner" class="alert-banner detour-banner" data-testid="remediation-detour-banner">
         <strong>Active Prerequisite Remediation Detour (§6.1 / 0.48):</strong>
         Paused <code>${escapeHtml(detour.pausedCapabilityId)}</code> to remediate blocking prerequisite
         <code>${escapeHtml(detour.blockingConceptId)}</code> (target: <code>${escapeHtml(detour.requiredLevel)}</code>).
         <div>${escapeHtml(detour.returnReason)}</div>
       </div>`
    : `<div id="remediation-detour-banner" class="alert-banner detour-banner hidden" data-testid="remediation-detour-banner"></div>`;

  const driftHtml = vm.syllabusRoute.driftAlertActive
    ? `<div id="drift-alert-banner" class="alert-banner drift-banner" data-testid="drift-alert-banner">
         <strong>Deep-Dive Drift Alert (§17 / 0.43):</strong> ${escapeHtml(
           vm.syllabusRoute.driftAlertMessage
         )}
       </div>`
    : `<div id="drift-alert-banner" class="alert-banner drift-banner hidden" data-testid="drift-alert-banner"></div>`;

  const topPrioritiesHtml = vm.syllabusRoute.topPriorities
    .map(
      (cid, idx) =>
        `<li class="priority-item" data-concept-id="${escapeHtml(cid)}">
           <span class="priority-rank">#${idx + 1}</span>
           <code>${escapeHtml(cid)}</code>
         </li>`
    )
    .join("");

  const capabilitiesHtml = vm.capabilities
    .map(
      (cap) =>
        `<div class="node-card capability-card" data-capability-id="${escapeHtml(cap.id)}">
           <div class="node-header">
             <strong>${escapeHtml(cap.sequenceOrder.toString())}. ${escapeHtml(cap.title)}</strong>
             <span class="level-badge level-${escapeHtml(cap.competencyState.currentLevel)}">${escapeHtml(
               cap.competencyState.currentLevel
             )}</span>
           </div>
           <div class="node-meta">
             <span>ID: <code>${escapeHtml(cap.id)}</code></span>
             <span class="prereq-chip ${cap.prerequisiteReady ? "ready" : "blocked"}">
               ${cap.prerequisiteReady ? "Prerequisites Ready" : "Prerequisites Unmet"}
             </span>
           </div>
           <p class="node-desc">${escapeHtml(cap.description)}</p>
           ${
             cap.criterion
               ? `<button type="button" class="btn-secondary btn-small btn-select-target"
                    data-concept-id="${escapeHtml(cap.blockingConcepts[0]?.conceptId ?? "CON-REMOTE-FORK")}"
                    data-capability-id="${escapeHtml(cap.id)}"
                    data-criterion-id="${escapeHtml(cap.criterion.id)}"
                    data-scope="integration_challenge">
                    Launch Capability Challenge (${escapeHtml(cap.criterion.id)})
                  </button>`
               : ""
           }
         </div>`
    )
    .join("");

  const conceptsHtml = vm.concepts
    .map((con) => {
      const st = con.competencyState;
      const anomalyBadge = st.prerequisiteAnomalyFlag
        ? `<span class="flag-badge anomaly-badge" data-testid="anomaly-${escapeHtml(
            con.id
          )}">Prerequisite Anomaly (0.18)</span>`
        : "";
      const uncertaintyBadge = st.uncertaintyFlag
        ? `<span class="flag-badge uncertainty-badge">Uncertainty Flag</span>`
        : "";
      const retentionInfo = st.retentionDueAt
        ? `<span class="retention-chip">Retention Due: ${escapeHtml(
            st.retentionDueAt.slice(0, 10)
          )}</span>`
        : "";

      return `<div class="node-card concept-card" id="concept-card-${escapeHtml(
        con.id
      )}" data-concept-id="${escapeHtml(con.id)}">
        <div class="node-header">
          <strong>${escapeHtml(con.canonicalName)}</strong>
          <span class="level-badge level-${escapeHtml(
            st.currentLevel
          )}" data-testid="level-${escapeHtml(con.id)}">${escapeHtml(st.currentLevel)}</span>
        </div>
        <div class="node-meta">
          <code>${escapeHtml(con.id)}</code>
          <span>Target: <code>${escapeHtml(con.targetCompetencyLevel)}</code></span>
          ${anomalyBadge}
          ${uncertaintyBadge}
          ${retentionInfo}
        </div>
        <p class="node-desc">${escapeHtml(con.description)}</p>
        ${
          con.prerequisites.length > 0
            ? `<div class="prereq-list">Requires: ${con.prerequisites
                .map((p) => `<code>${escapeHtml(p.prerequisiteId)}</code> (${escapeHtml(p.requiredLevel)})`)
                .join(", ")}</div>`
            : ""
        }
        ${
          con.criterion
            ? `<div class="criterion-box">
                 <div class="criterion-stmt"><strong>${escapeHtml(
                   con.criterion.id
                 )}:</strong> ${escapeHtml(con.criterion.criterionStatement)}</div>
                 <div class="subchecks-list">Sub-checks: ${con.criterion.binarySubchecks
                   .map((sc) => `<code>${escapeHtml(sc)}</code>`)
                   .join(" · ")}</div>
                 <button type="button" class="btn-secondary btn-small btn-select-target"
                   data-concept-id="${escapeHtml(con.id)}"
                   data-capability-id=""
                   data-criterion-id="${escapeHtml(con.criterion.id)}"
                   data-scope="concept_exercise">
                   Practice / Verify ${escapeHtml(con.id)}
                 </button>
               </div>`
            : ""
        }
      </div>`;
    })
    .join("");

  const sourceChunksHtml = vm.sourceChunks
    .map(
      (ch) =>
        `<article class="source-chunk-card" id="chunk-${escapeHtml(
          ch.chunkId
        )}" data-chunk-id="${escapeHtml(ch.chunkId)}" data-anchor="${escapeHtml(ch.anchorSlug)}">
           <div class="chunk-header">
             <span class="tier-badge tier-${ch.trustTier}">${escapeHtml(
               TIER_LABELS[ch.trustTier] ?? `Tier ${ch.trustTier}`
             )}</span>
             <strong>${escapeHtml(ch.sourceTitle)}</strong>
             <span class="publisher-label">(${escapeHtml(ch.publisher)})</span>
           </div>
           <div class="chunk-section-title">
             <span>Section: <strong>${escapeHtml(ch.sectionHeading)}</strong></span>
             <a class="direct-anchor-link" href="${escapeHtml(
               ch.directUrlWithAnchor
             )}" target="_blank" rel="noopener noreferrer" data-testid="source-link-${escapeHtml(
               ch.chunkId
             )}">
               ${escapeHtml(ch.directUrlWithAnchor)}
             </a>
           </div>
           <div class="chunk-authority">${escapeHtml(ch.authorityJustification)}</div>
           <div class="chunk-content">${escapeHtml(ch.contentMarkdown)}</div>
           ${
             ch.conflictNote
               ? `<div class="conflict-callout" data-testid="conflict-${escapeHtml(ch.chunkId)}">
                    <strong>§21 Conflict Note (Official Docs vs Engineering Practice):</strong>
                    ${escapeHtml(ch.conflictNote)}
                  </div>`
               : ""
           }
           <div class="chunk-note-action">
             <button type="button" class="btn-secondary btn-small btn-prefill-note"
               data-chunk-id="${escapeHtml(ch.chunkId)}"
               data-selection="${escapeHtml(ch.contentMarkdown.slice(0, 90))}">
               + Highlight / Add Tutor Note on ${escapeHtml(ch.chunkId)}
             </button>
           </div>
         </article>`
    )
    .join("");

  const savedNotesHtml =
    vm.highlightsAndNotes.length === 0
      ? `<li class="empty-note">No reading highlights or tutor notes saved yet.</li>`
      : vm.highlightsAndNotes
          .map(
            (n) =>
              `<li class="saved-note-item" data-note-id="${escapeHtml(n.id)}">
                 <div><strong>[${escapeHtml(n.noteType)}]</strong> on <code>${escapeHtml(
                   n.sourceChunkId
                 )}</code> — <a href="${escapeHtml(n.directUrlWithAnchor)}" target="_blank" rel="noopener noreferrer">${escapeHtml(
                   n.directUrlWithAnchor
                 )}</a></div>
                 <blockquote>"${escapeHtml(n.selectionText)}"</blockquote>
                 <div>Learner comment: ${escapeHtml(n.learnerComment)}</div>
               </li>`
          )
          .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Adaptive Mastery Learning Platform — ${escapeHtml(vm.activeGoal.title)}</title>
  <style>
    :root {
      --bg-app: #0f172a;
      --bg-pane: #1e293b;
      --bg-card: #0f172a;
      --border: #334155;
      --text-main: #f8fafc;
      --text-muted: #94a3b8;
      --accent: #38bdf8;
      --accent-strong: #0284c7;
      --warn: #f59e0b;
      --danger: #ef4444;
      --success: #10b981;
      --purple: #a855f7;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: var(--bg-app);
      color: var(--text-main);
      line-height: 1.45;
    }
    code {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 0.85em;
      background: rgba(255,255,255,0.08);
      padding: 0.1rem 0.35rem;
      border-radius: 4px;
    }
    .workspace-header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      padding: 0.75rem 1.25rem;
      background: #020617;
      border-bottom: 1px solid var(--border);
    }
    .header-left, .header-right {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.6rem;
    }
    .brand-title {
      font-weight: 700;
      font-size: 1rem;
      color: var(--accent);
      margin-right: 0.5rem;
    }
    select, input[type="text"], textarea {
      background: var(--bg-pane);
      color: var(--text-main);
      border: 1px solid var(--border);
      border-radius: 6px;
      padding: 0.45rem 0.65rem;
      font-size: 0.875rem;
    }
    button {
      cursor: pointer;
      border: 1px solid var(--border);
      border-radius: 6px;
      padding: 0.45rem 0.75rem;
      font-size: 0.82rem;
      font-weight: 600;
      color: var(--text-main);
      background: var(--bg-pane);
      transition: background 0.15s ease;
    }
    button:hover { background: #334155; }
    .btn-primary {
      background: var(--accent-strong);
      border-color: var(--accent);
    }
    .btn-primary:hover { background: #0369a1; }
    .btn-warning {
      background: #78350f;
      border-color: var(--warn);
      color: #fef3c7;
    }
    .btn-warning:hover { background: #92400e; }
    .btn-small {
      padding: 0.28rem 0.55rem;
      font-size: 0.76rem;
    }
    .status-pill {
      font-size: 0.75rem;
      padding: 0.22rem 0.55rem;
      border-radius: 999px;
      background: var(--bg-pane);
      border: 1px solid var(--border);
    }
    .status-pill.due {
      background: rgba(245, 158, 11, 0.18);
      border-color: var(--warn);
      color: #fde68a;
    }
    .alert-banner {
      margin: 0.5rem 1.25rem;
      padding: 0.65rem 1rem;
      border-radius: 8px;
      font-size: 0.85rem;
    }
    .detour-banner {
      background: rgba(245, 158, 11, 0.15);
      border: 1px solid var(--warn);
      color: #fef3c7;
    }
    .drift-banner {
      background: rgba(239, 68, 68, 0.16);
      border: 1px solid var(--danger);
      color: #fecaca;
    }
    .resume-banner {
      background: rgba(56, 189, 248, 0.12);
      border: 1px solid var(--accent);
      color: #e0f2fe;
    }
    .hidden { display: none !important; }
    .three-pane-grid {
      display: grid;
      grid-template-columns: 340px minmax(480px, 1fr) 420px;
      gap: 0.85rem;
      padding: 0.85rem 1.25rem 1.5rem;
      align-items: start;
    }
    @media (max-width: 1280px) {
      .three-pane-grid {
        grid-template-columns: 1fr;
      }
    }
    .pane {
      background: var(--bg-pane);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 0.9rem;
      max-height: calc(100vh - 110px);
      overflow-y: auto;
    }
    .pane h2 {
      margin: 0 0 0.65rem;
      font-size: 1rem;
      border-bottom: 1px solid var(--border);
      padding-bottom: 0.45rem;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .pane h3 {
      margin: 0.9rem 0 0.45rem;
      font-size: 0.88rem;
      color: var(--accent);
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .priority-list {
      list-style: none;
      padding: 0;
      margin: 0 0 0.75rem;
      display: flex;
      gap: 0.45rem;
      flex-wrap: wrap;
    }
    .priority-item {
      background: var(--bg-card);
      border: 1px solid var(--accent);
      border-radius: 6px;
      padding: 0.25rem 0.5rem;
      font-size: 0.78rem;
      display: flex;
      align-items: center;
      gap: 0.35rem;
    }
    .priority-rank {
      font-weight: 700;
      color: var(--accent);
    }
    .node-card {
      background: var(--bg-card);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 0.65rem;
      margin-bottom: 0.6rem;
    }
    .node-card.highlight-flash {
      border-color: var(--accent);
      box-shadow: 0 0 0 2px rgba(56, 189, 248, 0.35);
    }
    .node-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.5rem;
      margin-bottom: 0.35rem;
      font-size: 0.88rem;
    }
    .node-meta {
      display: flex;
      flex-wrap: wrap;
      gap: 0.35rem;
      align-items: center;
      font-size: 0.75rem;
      color: var(--text-muted);
      margin-bottom: 0.35rem;
    }
    .node-desc {
      margin: 0.25rem 0 0.45rem;
      font-size: 0.8rem;
      color: #cbd5e1;
    }
    .level-badge {
      font-size: 0.72rem;
      font-weight: 700;
      text-transform: uppercase;
      padding: 0.15rem 0.45rem;
      border-radius: 4px;
    }
    .level-unverified { background: #334155; color: #cbd5e1; }
    .level-awareness { background: #1e3a8a; color: #93c5fd; }
    .level-working_knowledge { background: #065f46; color: #6ee7b7; }
    .level-proficiency { background: #5b21b6; color: #ddd6fe; }
    .level-mastery { background: #854d0e; color: #fef08a; }
    .flag-badge {
      font-size: 0.7rem;
      padding: 0.12rem 0.4rem;
      border-radius: 4px;
      font-weight: 600;
    }
    .anomaly-badge {
      background: rgba(239, 68, 68, 0.22);
      border: 1px solid var(--danger);
      color: #fca5a5;
    }
    .uncertainty-badge {
      background: rgba(245, 158, 11, 0.2);
      border: 1px solid var(--warn);
      color: #fde68a;
    }
    .criterion-box {
      border-top: 1px dashed var(--border);
      padding-top: 0.4rem;
      margin-top: 0.4rem;
      font-size: 0.76rem;
    }
    .subchecks-list {
      color: var(--text-muted);
      margin: 0.25rem 0 0.45rem;
    }
    .diagram-box {
      background: var(--bg-card);
      border: 1px solid var(--purple);
      border-radius: 8px;
      padding: 0.75rem;
      margin-bottom: 0.85rem;
    }
    .diagram-steps {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
      gap: 0.45rem;
      margin-top: 0.5rem;
    }
    .diagram-step-card {
      background: rgba(168, 85, 247, 0.1);
      border: 1px solid rgba(168, 85, 247, 0.4);
      border-radius: 6px;
      padding: 0.45rem;
      font-size: 0.76rem;
    }
    .dialogue-stream {
      background: var(--bg-card);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 0.75rem;
      min-height: 240px;
      max-height: 390px;
      overflow-y: auto;
      margin-bottom: 0.75rem;
      display: flex;
      flex-direction: column;
      gap: 0.65rem;
    }
    .turn-bubble {
      padding: 0.6rem 0.75rem;
      border-radius: 8px;
      font-size: 0.84rem;
    }
    .turn-learner {
      background: #1e3a8a;
      align-self: flex-end;
      max-width: 90%;
    }
    .turn-tutor {
      background: #0f172a;
      border: 1px solid var(--accent);
      align-self: flex-start;
      max-width: 95%;
    }
    .citation-pill {
      display: inline-block;
      margin: 0.25rem 0.25rem 0 0;
      padding: 0.18rem 0.48rem;
      font-size: 0.74rem;
      border-radius: 4px;
      background: rgba(56, 189, 248, 0.16);
      border: 1px solid var(--accent);
      color: var(--accent);
      text-decoration: none;
    }
    .composer-box {
      background: var(--bg-card);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 0.75rem;
    }
    .composer-box textarea {
      width: 100%;
      min-height: 74px;
      margin: 0.45rem 0;
    }
    .preset-bar, .composer-actions, .mode-toolbar {
      display: flex;
      flex-wrap: wrap;
      gap: 0.4rem;
      margin-bottom: 0.5rem;
    }
    .source-chunk-card {
      background: var(--bg-card);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 0.7rem;
      margin-bottom: 0.65rem;
    }
    .source-chunk-card.active-anchor-highlight {
      border-color: var(--accent);
      box-shadow: 0 0 0 2px rgba(56, 189, 248, 0.45);
    }
    .tier-badge {
      font-size: 0.7rem;
      font-weight: 700;
      padding: 0.14rem 0.42rem;
      border-radius: 4px;
      margin-right: 0.35rem;
    }
    .tier-1 { background: #065f46; color: #6ee7b7; }
    .tier-2 { background: #1e3a8a; color: #93c5fd; }
    .tier-3 { background: #5b21b6; color: #ddd6fe; }
    .tier-4 { background: #78350f; color: #fde68a; }
    .chunk-section-title {
      font-size: 0.78rem;
      margin: 0.3rem 0;
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 0.35rem;
    }
    .direct-anchor-link {
      color: var(--accent);
      font-size: 0.74rem;
      word-break: break-all;
    }
    .chunk-authority {
      font-size: 0.72rem;
      color: var(--text-muted);
      margin-bottom: 0.35rem;
    }
    .chunk-content {
      font-size: 0.82rem;
      background: rgba(255,255,255,0.03);
      padding: 0.5rem;
      border-radius: 6px;
      margin-bottom: 0.4rem;
    }
    .conflict-callout {
      background: rgba(245, 158, 11, 0.14);
      border-left: 3px solid var(--warn);
      padding: 0.45rem 0.6rem;
      font-size: 0.76rem;
      color: #fde68a;
      margin-bottom: 0.4rem;
    }
    .audit-list, .saved-notes-list {
      list-style: none;
      padding: 0;
      margin: 0;
      font-size: 0.76rem;
    }
    .audit-list li, .saved-note-item {
      background: var(--bg-card);
      border: 1px solid var(--border);
      border-radius: 6px;
      padding: 0.45rem;
      margin-bottom: 0.4rem;
    }
    blockquote {
      margin: 0.25rem 0;
      padding-left: 0.5rem;
      border-left: 2px solid var(--accent);
      color: var(--text-muted);
    }
  </style>
</head>
<body>
  <!-- TOP WORKSPACE HEADER -->
  <header id="workspace-header" class="workspace-header" data-testid="workspace-header">
    <div class="header-left">
      <span class="brand-title">Adaptive Mastery Platform (Slice 1A)</span>
      <label for="goal-selector" style="font-size:0.8rem;">Goal:</label>
      <select id="goal-selector" data-testid="goal-selector">
        ${goalOptionsHtml}
      </select>
      <button type="button" id="btn-create-related-goal" class="btn-small" data-testid="btn-create-related-goal">
        + Create Related Goal (A16/B9 Reuse)
      </button>
    </div>
    <div class="header-right">
      <span id="pill-session-budget" class="status-pill" data-testid="pill-session-budget">
        Session Budget: ${vm.activeGoal.plannedSessionMinutes}m
      </span>
      <span id="pill-retention-due" class="status-pill ${
        vm.engagementState.retentionVerificationDue ? "due" : ""
      }" data-testid="pill-retention-due">
        Retention Due: ${vm.engagementState.retentionVerificationDue ? "YES" : "No"}
      </span>
      <button type="button" id="btn-simulate-pace-absence" class="btn-small" data-testid="btn-simulate-pace-absence">
        Simulate 10m Pace + 10d Gap (B6/B7)
      </button>
      <button type="button" id="btn-record-deep-dive" class="btn-small" data-testid="btn-record-deep-dive">
        +10m Deep Dive (A17/0.43)
      </button>
      <button type="button" id="btn-create-snapshot" class="btn-small" data-testid="btn-create-snapshot">
        Create §29 Checkpoint
      </button>
      <button type="button" id="btn-rollback-snapshot" class="btn-small" data-testid="btn-rollback-snapshot">
        §29 Rollback
      </button>
    </div>
  </header>

  <!-- DYNAMIC BANNERS (Remediation Detour, Deep-Dive Drift, Session Resume Briefing) -->
  ${detourHtml}
  ${driftHtml}
  <div id="resume-briefing-banner" class="alert-banner resume-banner" data-testid="resume-briefing-banner">
    <strong>Session Resume Briefing (§28 / B8 / 0.44 Anti-Hallucination):</strong>
    <span id="resume-briefing-text">${escapeHtml(vm.sessionResumeBriefing.summaryText)}</span>
  </div>

  <!-- 3-PANE WORKSPACE GRID -->
  <main class="three-pane-grid" data-testid="three-pane-grid">
    <!-- LEFT PANE: LIVING SYLLABUS, CAPABILITY PATH, CONCEPT GRAPH & EVIDENCE VIEW -->
    <section id="pane-left-syllabus" class="pane" data-testid="pane-left-syllabus">
      <h2>
        <span>1. Living Syllabus &amp; Graph</span>
        <code id="route-version-badge">v${vm.syllabusRoute.routeVersion}</code>
      </h2>

      <h3>Top 3 Priorities (Dynamic Route)</h3>
      <ul id="top-priorities-list" class="priority-list" data-testid="top-priorities-list">
        ${topPrioritiesHtml}
      </ul>

      <h3>Capability Path (4 Capabilities)</h3>
      <div id="capability-path-list" data-testid="capability-path-list">
        ${capabilitiesHtml}
      </div>

      <h3>Concept Graph &amp; 4-Level Competency State</h3>
      <div id="concept-graph-list" data-testid="concept-graph-list">
        ${conceptsHtml}
      </div>

      <h3>Evidence History ≠ Activity History (§27.1)</h3>
      <ul id="evidence-audit-list" class="audit-list" data-testid="evidence-audit-list">
        ${
          vm.recentObservations.length === 0
            ? `<li>No Evidence Observations recorded yet.</li>`
            : vm.recentObservations
                .map(
                  (obs) =>
                    `<li>
                       <strong>${escapeHtml(obs.id)}</strong> · <code>${escapeHtml(
                         obs.conceptId
                       )}</code> → <code>${escapeHtml(obs.observationStatus)}</code>
                       (${escapeHtml(obs.assistanceLevel)})
                       <div>${escapeHtml(obs.evaluatorRationale)}</div>
                     </li>`
                )
                .join("")
        }
      </ul>

      <h3>Dynamic Goal Creation Interview (§4 / §33 Templates — Slice 1B)</h3>
      <form id="goal-interview-form" class="composer-box" data-testid="goal-interview-form">
        <select id="interview-template-id" data-testid="interview-template-id" style="width:100%; margin-bottom:0.4rem;">
          <option value="TEMPLATE-PYTHON-CLI">§33 UAT Template: Python CLI &amp; Automation Scripting</option>
          <option value="TEMPLATE-AV-DSP-QSYS">§33 UAT Template: AVIXA CTS-D &amp; Q-SYS / Crestron Audio-DSP</option>
          <option value="TEMPLATE-PMI-PMP">§33 UAT Template: PMI PMP Project Governance &amp; Critical Path</option>
        </select>
        <input type="text" id="interview-goal-id" data-testid="interview-goal-id"
          style="width:100%; margin-bottom:0.4rem;" value="GOAL-PYTHON-CLI-01" />
        <button type="submit" id="btn-provision-goal" class="btn-primary btn-small" data-testid="btn-provision-goal">
          Provision Goal, Validate DAG &amp; Reuse Shared Concepts
        </button>
      </form>
    </section>

    <!-- CENTER PANE: LEARNING VIEW, INTERACTIVE 8-STEP PR DIAGRAM & SOCRATIC TUTOR -->
    <section id="pane-center-tutor" class="pane" data-testid="pane-center-tutor">
      <h2>
        <span>2. Learning View &amp; Docked Socratic Tutor</span>
        <span id="active-scope-badge" class="status-pill" data-testid="active-scope-badge">
          Scope: concept_exercise (Feedback ON)
        </span>
      </h2>

      <!-- ACTIVITY MODE TOOLBAR -->
      <div class="mode-toolbar">
        <button type="button" id="btn-start-diagnostic" class="btn-small" data-testid="btn-start-diagnostic">
          Start Baseline Diagnostic (Suppress Feedback — A5/0.10)
        </button>
        <button type="button" id="btn-start-integration" class="btn-small" data-testid="btn-start-integration">
          Start Two-Stage Integration Challenge (Anti-Cueing — C4/0.47)
        </button>
        <button type="button" id="btn-launch-diagram" class="btn-small" data-testid="btn-launch-diagram">
          Launch 8-Step Interactive PR Diagram (A14/0.30 BORROW)
        </button>
      </div>

      <!-- BORROWED 8-STEP INTERACTIVE PULL REQUEST LIFECYCLE DIAGRAM (A14 / 0.30) -->
      <div id="interactive-pr-diagram" class="diagram-box" data-testid="interactive-pr-diagram">
        <div class="node-header">
          <strong>Pull Request Lifecycle — 8-Step Interactive Walkthrough (A14 / 0.30 BORROW)</strong>
          <span class="flag-badge uncertainty-badge" data-testid="diagram-epistemic-badge">
            Activity Only · Never Counts as Competency Evidence (B2/C3)
          </span>
        </div>
        <div class="diagram-steps">
          <div class="diagram-step-card"><strong>1. Fork &amp; Clone</strong><br/>Create personal remote copy (origin) &amp; local clone.</div>
          <div class="diagram-step-card"><strong>2. Create Branch</strong><br/>Switch to an isolated feature branch off main.</div>
          <div class="diagram-step-card"><strong>3. Edit &amp; Stage</strong><br/>Modify files locally and stage with <code>git add</code>.</div>
          <div class="diagram-step-card"><strong>4. Commit Snapshot</strong><br/>Record atomic commit snapshot on the feature branch.</div>
          <div class="diagram-step-card"><strong>5. Push to Origin</strong><br/>Push feature branch to personal remote fork.</div>
          <div class="diagram-step-card"><strong>6. Open Draft / Ready PR</strong><br/>Draft PRs block merge &amp; suppress code-owner alerts.</div>
          <div class="diagram-step-card"><strong>7. Review &amp; Iterate</strong><br/>Address review feedback with follow-up commits.</div>
          <div class="diagram-step-card"><strong>8. Merge &amp; Close</strong><br/>Maintainer merges verified branch into upstream main.</div>
        </div>
      </div>

      <!-- ACTIVE TARGET CRITERION HEADER -->
      <div id="active-criterion-card" class="node-card" data-testid="active-criterion-card">
        <div class="node-header">
          <span>Active Target: <code id="target-concept-display">CON-BRANCH-ISOLATION</code> / <code id="target-criterion-display">CRIT-BRANCH-ISOLATION</code></span>
          <span id="target-capability-display" class="status-pill">Capability: None (Concept Exercise)</span>
        </div>
        <div id="integration-stage1-prompt" class="node-desc">
          Select a Concept or Capability on the left, or use a Phase 0 stimulus preset below to test the Socratic Tutor and Evidence Evaluator.
        </div>
      </div>

      <!-- SOCRATIC DIALOGUE STREAM -->
      <div id="socratic-dialogue-stream" class="dialogue-stream" data-testid="socratic-dialogue-stream">
        <div class="turn-bubble turn-tutor">
          <strong>Socratic Tutor Ready:</strong> All responses are scoped strictly to active Source Set <code>${escapeHtml(
            vm.sourceSetId
          )}</code> across Tiers 1–4. Direct-anchor citations link straight to the Source Reader on the right.
        </div>
      </div>

      <!-- LEARNER COMPOSER & ESCAPE HATCH -->
      <form id="tutor-composer" class="composer-box" data-testid="tutor-composer">
        <div style="font-size:0.78rem; font-weight:600; margin-bottom:0.35rem;">
          Phase 0 Empirical Stimulus Quick-Fill Presets:
        </div>
        <div class="preset-bar">
          <button type="button" class="btn-small btn-preset"
            data-concept="CON-REBASE" data-criterion="CRIT-REBASE" data-capability="" data-mcq="true" data-confidence="low"
            data-utterance="Rebasing replays commits onto a new base creating new SHA hashes and is dangerous on shared public history.">
            0.16 Rebasing MCQ (Caps at Awareness + Flags Anomaly)
          </button>
          <button type="button" class="btn-small btn-preset"
            data-concept="CON-PULL-REQUESTS" data-criterion="CRIT-PULL-REQUESTS" data-capability="" data-mcq="false" data-confidence="medium"
            data-utterance="My initial thought is to pull the current state of the repo or instantly deploy to prod.">
            0.15 Audio-DSP PR Misconception
          </button>
          <button type="button" class="btn-small btn-preset"
            data-concept="CON-BRANCH-ISOLATION" data-criterion="CRIT-BRANCH-ISOLATION" data-capability="" data-mcq="false" data-confidence="medium"
            data-utterance="a branch is an off shoot it chould be a feature code revision or some other fearure or version update">
            0.25 Partial Branch (Omits Mainline Isolation)
          </button>
          <button type="button" class="btn-small btn-preset"
            data-concept="CON-REMOTE-FORK" data-criterion="CRIT-CAP-REMOTE-PR" data-capability="CAP-REMOTE-PR" data-mcq="false" data-confidence="low"
            data-utterance="i have no idea">
            0.48 "i have no idea" (Socratic Detour, No Dump)
          </button>
          <button type="button" class="btn-small btn-preset"
            data-concept="CON-REMOTE-FORK" data-criterion="CRIT-CAP-REMOTE-PR" data-capability="CAP-REMOTE-PR" data-mcq="false" data-confidence="medium"
            data-utterance="I know how to create a branch, edit the README locally, and run git add and git commit, and open a PR, but I get confused between origin, upstream, and my fork.">
            C5 Mixed Integration (Credits CON-COMMITS, Flags Fork)
          </button>
          <button type="button" class="btn-small btn-preset"
            data-concept="CON-REMOTE-FORK" data-criterion="CRIT-REMOTE-FORK" data-capability="" data-mcq="false" data-confidence="high"
            data-utterance="I fork the maintainer's upstream repository to create my own personal copy on GitHub (origin), and git push sends my branch to my origin fork.">
            C2 Remediate CON-REMOTE-FORK (Pops Detour)
          </button>
        </div>

        <input type="hidden" id="input-concept-id" value="CON-BRANCH-ISOLATION" />
        <input type="hidden" id="input-capability-id" value="" />
        <input type="hidden" id="input-criterion-id" value="CRIT-BRANCH-ISOLATION" />
        <input type="hidden" id="input-activity-id" value="" />

        <textarea id="input-learner-utterance" data-testid="input-learner-utterance"
          placeholder="Type your explanation, command reasoning, or 'i have no idea'..."></textarea>

        <div class="composer-actions">
          <label style="font-size:0.78rem; display:flex; align-items:center; gap:0.25rem;">
            <input type="checkbox" id="input-is-mcq" data-testid="input-is-mcq" />
            Cued Multiple-Choice (Caps at Awareness)
          </label>
          <label style="font-size:0.78rem; display:flex; align-items:center; gap:0.25rem;">
            <input type="checkbox" id="input-is-delayed-recall" data-testid="input-is-delayed-recall" />
            Delayed Recall Check (B5)
          </label>
          <select id="input-confidence" data-testid="input-confidence">
            <option value="medium">Confidence: Medium</option>
            <option value="low">Confidence: Low</option>
            <option value="high">Confidence: High</option>
          </select>
          <select id="input-modality" data-testid="input-modality">
            <option value="typed">Modality: Typed Text</option>
            <option value="voice_transcript">Modality: Voice Transcript (§15B)</option>
          </select>
          <button type="button" id="btn-voice-dictate" class="btn-small" data-testid="btn-voice-dictate">
            🎤 Start Voice Dictation (§15B Web Speech API)
          </button>
        </div>

        <div class="composer-actions">
          <button type="submit" id="btn-submit-turn" class="btn-primary" data-testid="btn-submit-turn">
            Submit Learner Turn (Evaluate &amp; Update Route)
          </button>
          <button type="button" id="btn-direct-explanation" class="btn-warning" data-testid="btn-direct-explanation">
            Switch to Direct Explanation (Marks Attempt Assisted — §3.2)
          </button>
        </div>
      </form>
    </section>

    <!-- RIGHT PANE: GROUNDED SOURCE READER & PERSISTENT HIGHLIGHTS/NOTES -->
    <section id="pane-right-reader" class="pane" data-testid="pane-right-reader">
      <h2>
        <span>3. Grounded Source Reader</span>
        <code>${escapeHtml(vm.sourceSetId)} (Tiers 1–4)</code>
      </h2>

      <!-- INLINE READER TEXT-SELECTION HIGHLIGHT / NOTE POPOVER (§25 / Slice 1B) -->
      <div id="reader-selection-popover" class="alert-banner resume-banner hidden" data-testid="reader-selection-popover">
        <strong>Inline Passage Selection (§25 Popover):</strong>
        <span id="popover-selection-preview"></span>
        <div class="composer-actions" style="margin-top:0.35rem;">
          <button type="button" id="btn-popover-highlight" class="btn-small btn-primary" data-testid="btn-popover-highlight">
            Save Highlight on Selection
          </button>
          <button type="button" id="btn-popover-tutor-note" class="btn-small" data-testid="btn-popover-tutor-note">
            Add Tutor Note on Selection
          </button>
        </div>
      </div>

      <h3>Active Source Chunks (Direct #anchor Citations Only — 0.37 Fix)</h3>
      <div id="source-chunks-list" data-testid="source-chunks-list">
        ${sourceChunksHtml}
      </div>

      <h3>Tier 3 Candidate Sources Pending Learner Approval (§19 / A2)</h3>
      <ul id="pending-sources-list" class="audit-list" data-testid="pending-sources-list">
        ${
          vm.pendingCandidateSources.length === 0
            ? `<li>No pending Tier 3 community sources awaiting approval.</li>`
            : vm.pendingCandidateSources
                .map(
                  (ps) =>
                    `<li data-pending-source-id="${escapeHtml(ps.id)}">
                       <strong>${escapeHtml(ps.title)}</strong> (${escapeHtml(
                         ps.publisher
                       )}) · <code>Tier ${ps.trustTier}</code>
                       <div><a href="${escapeHtml(ps.canonicalUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(
                         ps.canonicalUrl
                       )}</a></div>
                       <div class="composer-actions" style="margin-top:0.3rem;">
                         <button type="button" class="btn-small btn-primary btn-approve-source" data-source-id="${escapeHtml(
                           ps.id
                         )}">Approve into Source Set</button>
                         <button type="button" class="btn-small btn-warning btn-reject-source" data-source-id="${escapeHtml(
                           ps.id
                         )}">Reject</button>
                       </div>
                     </li>`
                )
                .join("")
        }
      </ul>

      <h3>Direct PDF / Reference Upload &amp; Primary Discovery (§18–21 / Pass 5 Rank 3)</h3>
      <form id="source-upload-form" class="composer-box" data-testid="source-upload-form" style="margin-bottom:0.65rem;">
        <input type="text" id="upload-source-title" data-testid="upload-source-title"
          style="width:100%; margin-bottom:0.35rem;" value="Q-SYS / Crestron Field Commissioning Notes" />
        <div class="composer-actions">
          <input type="text" id="upload-source-publisher" data-testid="upload-source-publisher"
            value="Learner Direct Upload" />
          <select id="upload-source-tier" data-testid="upload-source-tier">
            <option value="4">Tier 4 · Learner Upload / Reference</option>
            <option value="1">Tier 1 · Official Manual PDF</option>
            <option value="2">Tier 2 · Maintainer Reference</option>
            <option value="3">Tier 3 · Community Blog (Requires Approval)</option>
          </select>
        </div>
        <textarea id="upload-source-text" data-testid="upload-source-text"># Section 1: AEC Reference Rules\nNever route local voice-lift microphones into their own AEC Reference.\n\n## Section 2: Gain Staging\nSet analog mic preamp gain before digital trim.</textarea>
        <div class="composer-actions">
          <button type="submit" id="btn-upload-source" class="btn-primary btn-small" data-testid="btn-upload-source">
            Ingest Direct Upload (SHA-256 Dedupe + #anchor Chunking)
          </button>
          <button type="button" id="btn-discover-sources" class="btn-small" data-testid="btn-discover-sources">
            Discover Primary Sources (Python / DSP / PMP)
          </button>
        </div>
      </form>

      <h3>Save Reading Highlight or Contextual Tutor Note (§25 / A8 / 0.42)</h3>
      <form id="reader-note-form" class="composer-box" data-testid="reader-note-form">
        <div class="composer-actions">
          <select id="note-chunk-id" data-testid="note-chunk-id">
            ${vm.sourceChunks
              .map(
                (ch) =>
                  `<option value="${escapeHtml(ch.chunkId)}">${escapeHtml(
                    ch.chunkId
                  )} — ${escapeHtml(ch.sectionHeading)}</option>`
              )
              .join("")}
          </select>
          <select id="note-type" data-testid="note-type">
            <option value="tutor_note">Tutor Note</option>
            <option value="highlight">Highlight</option>
          </select>
        </div>
        <input type="text" id="note-selection-text" data-testid="note-selection-text"
          style="width:100%; margin-bottom:0.4rem;"
          value="Draft pull requests cannot be merged until marked ready for review." />
        <input type="text" id="note-learner-comment" data-testid="note-learner-comment"
          style="width:100%; margin-bottom:0.4rem;"
          placeholder="Add your question or note on this passage..."
          value="How does this interact with CODEOWNERS?" />
        <button type="submit" id="btn-save-note" class="btn-primary btn-small" data-testid="btn-save-note">
          Persist Reading Highlight / Note
        </button>
      </form>

      <h3>Persisted Highlights &amp; Notes (<span id="saved-notes-count">${
        vm.highlightsAndNotes.length
      }</span>)</h3>
      <ul id="saved-notes-list" class="saved-notes-list" data-testid="saved-notes-list">
        ${savedNotesHtml}
      </ul>
    </section>
  </main>

  <script id="initial-workspace-state" type="application/json">${initialJson}</script>
  <script>
    (function () {
      const stateEl = document.getElementById("initial-workspace-state");
      let currentVm = stateEl ? JSON.parse(stateEl.textContent) : null;

      function esc(str) {
        return String(str ?? "")
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;")
          .replace(/'/g, "&#39;");
      }

      async function postJson(url, payload) {
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          throw new Error("HTTP " + res.status);
        }
        return res.json();
      }

      function scrollToSourceChunk(chunkId) {
        document.querySelectorAll(".source-chunk-card").forEach((el) => {
          el.classList.remove("active-anchor-highlight");
        });
        const target = document.getElementById("chunk-" + chunkId);
        if (target) {
          target.classList.add("active-anchor-highlight");
          target.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }

      function renderFromWorkspace(vm) {
        currentVm = vm;
        document.getElementById("route-version-badge").textContent = "v" + vm.syllabusRoute.routeVersion;
        document.getElementById("pill-session-budget").textContent =
          "Session Budget: " + vm.activeGoal.plannedSessionMinutes + "m";
        const retPill = document.getElementById("pill-retention-due");
        retPill.textContent = "Retention Due: " + (vm.engagementState.retentionVerificationDue ? "YES" : "No");
        retPill.className = "status-pill" + (vm.engagementState.retentionVerificationDue ? " due" : "");

        document.getElementById("resume-briefing-text").textContent = vm.sessionResumeBriefing.summaryText;

        const detourEl = document.getElementById("remediation-detour-banner");
        const d = vm.syllabusRoute.activeRemediationDetour;
        if (d) {
          detourEl.classList.remove("hidden");
          detourEl.innerHTML =
            "<strong>Active Prerequisite Remediation Detour (§6.1 / 0.48):</strong> Paused <code>" +
            esc(d.pausedCapabilityId) +
            "</code> to remediate blocking prerequisite <code>" +
            esc(d.blockingConceptId) +
            "</code> (target: <code>" +
            esc(d.requiredLevel) +
            "</code>). <div>" +
            esc(d.returnReason) +
            "</div>";
        } else {
          detourEl.classList.add("hidden");
          detourEl.innerHTML = "";
        }

        const driftEl = document.getElementById("drift-alert-banner");
        if (vm.syllabusRoute.driftAlertActive) {
          driftEl.classList.remove("hidden");
          driftEl.innerHTML =
            "<strong>Deep-Dive Drift Alert (§17 / 0.43):</strong> " + esc(vm.syllabusRoute.driftAlertMessage);
        } else {
          driftEl.classList.add("hidden");
        }

        const prioList = document.getElementById("top-priorities-list");
        prioList.innerHTML = vm.syllabusRoute.topPriorities
          .map(
            (cid, idx) =>
              '<li class="priority-item" data-concept-id="' +
              esc(cid) +
              '"><span class="priority-rank">#' +
              (idx + 1) +
              "</span><code>" +
              esc(cid) +
              "</code></li>"
          )
          .join("");

        vm.concepts.forEach((con) => {
          const badge = document.querySelector('[data-testid="level-' + con.id + '"]');
          if (badge) {
            badge.textContent = con.competencyState.currentLevel;
            badge.className = "level-badge level-" + con.competencyState.currentLevel;
          }
          const card = document.getElementById("concept-card-" + con.id);
          if (card) {
            const existingAnomaly = card.querySelector(".anomaly-badge");
            if (con.competencyState.prerequisiteAnomalyFlag) {
              if (!existingAnomaly) {
                const meta = card.querySelector(".node-meta");
                const span = document.createElement("span");
                span.className = "flag-badge anomaly-badge";
                span.setAttribute("data-testid", "anomaly-" + con.id);
                span.textContent = "Prerequisite Anomaly (0.18)";
                meta.appendChild(span);
              }
            } else if (existingAnomaly) {
              existingAnomaly.remove();
            }
          }
        });

        const obsList = document.getElementById("evidence-audit-list");
        obsList.innerHTML = vm.recentObservations
          .map(
            (obs) =>
              "<li><strong>" +
              esc(obs.id) +
              "</strong> · <code>" +
              esc(obs.conceptId) +
              "</code> → <code>" +
              esc(obs.observationStatus) +
              "</code> (" +
              esc(obs.assistanceLevel) +
              ")<div>" +
              esc(obs.evaluatorRationale) +
              "</div></li>"
          )
          .join("");

        document.getElementById("saved-notes-count").textContent = String(vm.highlightsAndNotes.length);
        const notesList = document.getElementById("saved-notes-list");
        notesList.innerHTML = vm.highlightsAndNotes
          .map(
            (n) =>
              '<li class="saved-note-item"><div><strong>[' +
              esc(n.noteType) +
              "]</strong> on <code>" +
              esc(n.sourceChunkId) +
              '</code> — <a href="' +
              esc(n.directUrlWithAnchor) +
              '" target="_blank" rel="noopener noreferrer">' +
              esc(n.directUrlWithAnchor) +
              "</a></div><blockquote>" +
              esc(n.selectionText) +
              "</blockquote><div>Learner comment: " +
              esc(n.learnerComment) +
              "</div></li>"
          )
          .join("");
      }

      function appendTurnToDialogue(utterance, turnResult) {
        const stream = document.getElementById("socratic-dialogue-stream");
        const learnerDiv = document.createElement("div");
        learnerDiv.className = "turn-bubble turn-learner";
        learnerDiv.innerHTML = "<strong>Learner:</strong> " + esc(utterance);
        stream.appendChild(learnerDiv);

        const tutorDiv = document.createElement("div");
        tutorDiv.className = "turn-bubble turn-tutor";
        const citationsHtml = (turnResult.tutorTurn.citations || [])
          .map(
            (c) =>
              '<a href="' +
              esc(c.directUrlWithAnchor) +
              '" class="citation-pill" data-chunk-id="' +
              esc(c.chunkId) +
              '">[' +
              esc(c.sourceTitle) +
              " — " +
              esc(c.sectionHeading) +
              "]</a>"
          )
          .join("");
        const conflictHtml = turnResult.tutorTurn.surfacedConflictNote
          ? '<div class="conflict-callout">' + esc(turnResult.tutorTurn.surfacedConflictNote) + "</div>"
          : "";

        tutorDiv.innerHTML =
          "<div><strong>Socratic Tutor (" +
          esc(turnResult.tutorTurn.socraticStage) +
          " · status=" +
          esc(turnResult.evaluation.observationStatus) +
          " · assistance=" +
          esc(turnResult.effectiveAssistanceLevel) +
          " · newLevel=" +
          esc(turnResult.competencyState.currentLevel) +
          "):</strong></div>" +
          "<p>" +
          esc(turnResult.tutorTurn.tutorMessage) +
          "</p>" +
          conflictHtml +
          "<div>" +
          citationsHtml +
          "</div>";
        stream.appendChild(tutorDiv);
        stream.scrollTop = stream.scrollHeight;

        tutorDiv.querySelectorAll(".citation-pill").forEach((pill) => {
          pill.addEventListener("click", (ev) => {
            ev.preventDefault();
            scrollToSourceChunk(pill.getAttribute("data-chunk-id"));
          });
        });
      }

      document.querySelectorAll(".btn-select-target").forEach((btn) => {
        btn.addEventListener("click", () => {
          const cid = btn.getAttribute("data-concept-id") || "CON-BRANCH-ISOLATION";
          const capId = btn.getAttribute("data-capability-id") || "";
          const critId = btn.getAttribute("data-criterion-id") || "CRIT-BRANCH-ISOLATION";
          document.getElementById("input-concept-id").value = cid;
          document.getElementById("input-capability-id").value = capId;
          document.getElementById("input-criterion-id").value = critId;
          document.getElementById("target-concept-display").textContent = cid;
          document.getElementById("target-criterion-display").textContent = critId;
          document.getElementById("target-capability-display").textContent = capId
            ? "Capability: " + capId
            : "Capability: None (Concept Exercise)";
        });
      });

      document.querySelectorAll(".btn-preset").forEach((btn) => {
        btn.addEventListener("click", () => {
          const cid = btn.getAttribute("data-concept");
          const critId = btn.getAttribute("data-criterion");
          const capId = btn.getAttribute("data-capability") || "";
          document.getElementById("input-concept-id").value = cid;
          document.getElementById("input-criterion-id").value = critId;
          document.getElementById("input-capability-id").value = capId;
          document.getElementById("input-learner-utterance").value = btn.getAttribute("data-utterance");
          document.getElementById("input-is-mcq").checked = btn.getAttribute("data-mcq") === "true";
          document.getElementById("input-confidence").value = btn.getAttribute("data-confidence") || "medium";
          document.getElementById("target-concept-display").textContent = cid;
          document.getElementById("target-criterion-display").textContent = critId;
          document.getElementById("target-capability-display").textContent = capId
            ? "Capability: " + capId
            : "Capability: None (Concept Exercise)";
        });
      });

      document.getElementById("tutor-composer").addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const utterance = document.getElementById("input-learner-utterance").value;
        const data = await postJson("/api/workspace/turn", {
          goalId: currentVm.activeGoal.id,
          activityEventId: document.getElementById("input-activity-id").value || undefined,
          conceptId: document.getElementById("input-concept-id").value,
          capabilityId: document.getElementById("input-capability-id").value || null,
          criterionId: document.getElementById("input-criterion-id").value,
          learnerUtterance: utterance,
          isCuedMultipleChoice: document.getElementById("input-is-mcq").checked,
          isDelayedRecallCheck: document.getElementById("input-is-delayed-recall").checked,
          learnerConfidence: document.getElementById("input-confidence").value,
          modality: document.getElementById("input-modality").value,
          requestDirectExplanationEscalation: false,
        });
        appendTurnToDialogue(utterance, data.turnResult);
        renderFromWorkspace(data.workspace);
      });

      document.getElementById("btn-direct-explanation").addEventListener("click", async () => {
        const utterance =
          document.getElementById("input-learner-utterance").value ||
          "Please switch to a direct explanation.";
        const data = await postJson("/api/workspace/turn", {
          goalId: currentVm.activeGoal.id,
          activityEventId: document.getElementById("input-activity-id").value || undefined,
          conceptId: document.getElementById("input-concept-id").value,
          capabilityId: document.getElementById("input-capability-id").value || null,
          criterionId: document.getElementById("input-criterion-id").value,
          learnerUtterance: utterance,
          requestDirectExplanationEscalation: true,
        });
        appendTurnToDialogue("[§3.2 Direct Explanation Requested] " + utterance, data.turnResult);
        renderFromWorkspace(data.workspace);
      });

      document.getElementById("btn-start-diagnostic").addEventListener("click", async () => {
        const data = await postJson("/api/workspace/start-activity", {
          goalId: currentVm.activeGoal.id,
          activityScope: "diagnostic",
          targetCriterionIds: ["CRIT-REBASE", "CRIT-PULL-REQUESTS", "CRIT-BRANCH-ISOLATION"],
        });
        document.getElementById("input-activity-id").value = data.activity.activityEventId;
        document.getElementById("active-scope-badge").textContent =
          "Scope: diagnostic (Instant Feedback SUPPRESSED — A5/0.10)";
        renderFromWorkspace(data.workspace);
      });

      document.getElementById("btn-start-integration").addEventListener("click", async () => {
        const data = await postJson("/api/workspace/start-activity", {
          goalId: currentVm.activeGoal.id,
          activityScope: "integration_challenge",
          capabilityId: "CAP-REMOTE-PR",
          targetCriterionIds: ["CRIT-CAP-REMOTE-PR"],
        });
        document.getElementById("input-activity-id").value = data.activity.activityEventId;
        document.getElementById("input-concept-id").value = "CON-REMOTE-FORK";
        document.getElementById("input-capability-id").value = "CAP-REMOTE-PR";
        document.getElementById("input-criterion-id").value = "CRIT-CAP-REMOTE-PR";
        document.getElementById("active-scope-badge").textContent =
          "Scope: integration_challenge (Stage 1 Anti-Cueing — C4/0.47)";
        if (data.integrationChallenge) {
          document.getElementById("integration-stage1-prompt").textContent =
            data.integrationChallenge.scenarioPrompt;
        }
        renderFromWorkspace(data.workspace);
      });

      document.getElementById("btn-launch-diagram").addEventListener("click", async () => {
        const data = await postJson("/api/workspace/start-activity", {
          goalId: currentVm.activeGoal.id,
          activityScope: "interactive_diagram",
          targetCriterionIds: ["CRIT-PULL-REQUESTS"],
        });
        document.getElementById("active-scope-badge").textContent =
          "Scope: interactive_diagram (Activity Only — A14/0.30)";
        renderFromWorkspace(data.workspace);
      });

      document.getElementById("reader-note-form").addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const data = await postJson("/api/workspace/note", {
          goalId: currentVm.activeGoal.id,
          sourceChunkId: document.getElementById("note-chunk-id").value,
          noteType: document.getElementById("note-type").value,
          selectionText: document.getElementById("note-selection-text").value,
          learnerComment: document.getElementById("note-learner-comment").value,
        });
        renderFromWorkspace(data.workspace);
      });

      document.querySelectorAll(".btn-prefill-note").forEach((btn) => {
        btn.addEventListener("click", () => {
          document.getElementById("note-chunk-id").value = btn.getAttribute("data-chunk-id");
          document.getElementById("note-selection-text").value = btn.getAttribute("data-selection");
          document.getElementById("note-learner-comment").focus();
        });
      });

      document.getElementById("btn-record-deep-dive").addEventListener("click", async () => {
        const data = await postJson("/api/workspace/deep-dive", {
          goalId: currentVm.activeGoal.id,
          topic: "Git .git/objects packfile delta compression internals",
          minutesSpent: 10,
        });
        renderFromWorkspace(data.workspace);
      });

      document.getElementById("btn-simulate-pace-absence").addEventListener("click", async () => {
        const data = await postJson("/api/workspace/pace", {
          goalId: currentVm.activeGoal.id,
          newPlannedSessionMinutes: 10,
          daysSinceLastSession: 10,
        });
        renderFromWorkspace(data.workspace);
      });

      document.getElementById("btn-create-related-goal").addEventListener("click", async () => {
        const data = await postJson("/api/workspace/related-goal", {});
        window.location.href = "/workspace/" + data.workspace.activeGoal.id;
      });

      document.getElementById("goal-selector").addEventListener("change", (ev) => {
        window.location.href = "/workspace/" + ev.target.value;
      });

      document.getElementById("btn-create-snapshot").addEventListener("click", async () => {
        const data = await postJson("/api/workspace/snapshot", {
          goalId: currentVm.activeGoal.id,
          reason: "Manual §29 UI checkpoint",
        });
        renderFromWorkspace(data.workspace);
      });

      document.getElementById("btn-rollback-snapshot").addEventListener("click", async () => {
        if (!currentVm.snapshots || currentVm.snapshots.length === 0) {
          return;
        }
        const latestVer = currentVm.snapshots[0].snapshotVersion;
        const data = await postJson("/api/workspace/rollback", {
          goalId: currentVm.activeGoal.id,
          snapshotVersion: latestVer,
        });
        renderFromWorkspace(data.workspace);
      });

      // Slice 1B: Inline Reader Text-Selection Popover (§25)
      let activePopoverChunkId = "CHK-SRC-T1-GH-PR-1";
      let activePopoverSelection = "";
      document.getElementById("source-chunks-list").addEventListener("mouseup", (ev) => {
        const sel = window.getSelection ? String(window.getSelection()).trim() : "";
        const card = ev.target.closest ? ev.target.closest(".source-chunk-card") : null;
        const popover = document.getElementById("reader-selection-popover");
        if (sel && card) {
          activePopoverChunkId = card.getAttribute("data-chunk-id");
          activePopoverSelection = sel;
          document.getElementById("popover-selection-preview").textContent =
            ' "' + sel.slice(0, 80) + '" (' + activePopoverChunkId + ")";
          popover.classList.remove("hidden");
        }
      });

      document.getElementById("btn-popover-highlight").addEventListener("click", async () => {
        const data = await postJson("/api/workspace/note", {
          goalId: currentVm.activeGoal.id,
          sourceChunkId: activePopoverChunkId,
          noteType: "highlight",
          selectionText: activePopoverSelection || "Selected passage",
          learnerComment: "Saved via inline §25 reader popover",
        });
        document.getElementById("reader-selection-popover").classList.add("hidden");
        renderFromWorkspace(data.workspace);
      });

      document.getElementById("btn-popover-tutor-note").addEventListener("click", () => {
        document.getElementById("note-chunk-id").value = activePopoverChunkId;
        document.getElementById("note-selection-text").value = activePopoverSelection;
        document.getElementById("note-type").value = "tutor_note";
        document.getElementById("note-learner-comment").focus();
      });

      // Slice 1B: Web Speech API Voice Dictation (§15B / A10)
      document.getElementById("btn-voice-dictate").addEventListener("click", () => {
        document.getElementById("input-modality").value = "voice_transcript";
        const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (SpeechRec) {
          const rec = new SpeechRec();
          rec.lang = "en-US";
          rec.onresult = (e) => {
            const transcript = e.results[0][0].transcript;
            document.getElementById("input-learner-utterance").value = transcript;
          };
          rec.start();
        } else {
          document.getElementById("input-learner-utterance").placeholder =
            "Voice Transcript Mode (§15B active): speak or paste transcribed utterance...";
        }
      });

      // Slice 1B: Dynamic Goal Creation Interview (§4 / §33)
      document.getElementById("interview-template-id").addEventListener("change", (ev) => {
        const tpl = ev.target.value;
        const map = {
          "TEMPLATE-PYTHON-CLI": "GOAL-PYTHON-CLI-01",
          "TEMPLATE-AV-DSP-QSYS": "GOAL-AV-DSP-01",
          "TEMPLATE-PMI-PMP": "GOAL-PMI-PMP-01",
        };
        if (map[tpl]) {
          document.getElementById("interview-goal-id").value = map[tpl];
        }
      });

      document.getElementById("goal-interview-form").addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const data = await postJson("/api/workspace/create-goal", {
          goalId: document.getElementById("interview-goal-id").value,
          templateId: document.getElementById("interview-template-id").value,
        });
        window.location.href = "/workspace/" + data.workspace.activeGoal.id;
      });

      // Slice 1B: Direct PDF / Reference Upload & Primary Discovery (§18-21)
      document.getElementById("source-upload-form").addEventListener("submit", async (ev) => {
        ev.preventDefault();
        await postJson("/api/workspace/upload-source", {
          goalId: currentVm.activeGoal.id,
          title: document.getElementById("upload-source-title").value,
          publisher: document.getElementById("upload-source-publisher").value,
          trustTier: Number(document.getElementById("upload-source-tier").value),
          rawText: document.getElementById("upload-source-text").value,
        });
        window.location.reload();
      });

      document.getElementById("btn-discover-sources").addEventListener("click", async () => {
        await postJson("/api/workspace/discover-sources", {
          goalId: currentVm.activeGoal.id,
          domainQuery: currentVm.activeGoal.title,
        });
        window.location.reload();
      });

      document.querySelectorAll(".btn-approve-source").forEach((btn) => {
        btn.addEventListener("click", async () => {
          await postJson("/api/workspace/review-source", {
            goalId: currentVm.activeGoal.id,
            sourceId: btn.getAttribute("data-source-id"),
            decision: "approved",
          });
          window.location.reload();
        });
      });

      document.querySelectorAll(".btn-reject-source").forEach((btn) => {
        btn.addEventListener("click", async () => {
          await postJson("/api/workspace/review-source", {
            goalId: currentVm.activeGoal.id,
            sourceId: btn.getAttribute("data-source-id"),
            decision: "rejected",
          });
          window.location.reload();
        });
      });
    })();
  </script>
</body>
</html>`;
}
