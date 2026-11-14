/**
 * Responsive 3-Pane Workspace SSR + Interactive Client Renderer (src/ui/workspace-renderer.ts)
 * Option A: Collapsible 2-Pane Split + Compact Scannable Topic Checklist + Plain-English Consumer Polish
 *
 * Renders the complete Git/GitHub Learning Workspace (`Slice 1A.2` + `Slice 1B`):
 * - Top Header: Visual Identity (`Layout A · Collapsible Split`), Collapse Toggles (`☰ Hide Topics`,
 *   `📖 Hide Reader`, `🎯 Rubric`), Active Goal Selector, Session Budget & Simulation Tools.
 * - Left Pane (290px collapsible): Compact Scannable Topic Checklist with status icons (`✅`, `🔵`, `⚠️`, `⚪`),
 *   human-readable level badges, progressive-disclosure `<details class="topic-card-details">` for
 *   descriptions/prerequisites/rubrics, Capability Milestones, Epistemic Evidence Audit Log, and Goal Creator.
 * - Center Pane: Clean Active Topic Card with collapsible Rubric Checklist Drawer (`#rubric-drawer`),
 *   Borrowed 8-Step Interactive PR Diagram (0.30), Plain-English Socratic Dialogue Stream, and
 *   Uncluttered Learner Composer with a progressive-disclosure drawer for Practice Modes, Confidence & Presets.
 * - Right Pane (collapsible): Grounded Reference Reader across Tiers 1-4 with comfortable 65ch reading width,
 *   direct `#anchor` deep links (never Google Search URLs, 0.37-0.38), §21 Conflict Callouts, and Notes/Highlights.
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

const LEVEL_LABELS: Record<string, string> = {
  unverified: "Unverified",
  awareness: "Awareness",
  working_knowledge: "Working Knowledge",
  proficiency: "Proficiency",
  mastery: "Mastery",
};

function formatLevelLabel(level: string): string {
  return LEVEL_LABELS[level] ?? level.replace(/_/g, " ");
}

function formatSubcheckLabel(subcheck: string): string {
  const words = subcheck.replace(/_/g, " ").trim();
  if (!words) return subcheck;
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function getTopicStatusIcon(
  currentLevel: string,
  prerequisiteAnomalyFlag: boolean,
  isPriority: boolean
): string {
  if (prerequisiteAnomalyFlag) return "⚠️";
  if (
    currentLevel === "working_knowledge" ||
    currentLevel === "proficiency" ||
    currentLevel === "mastery"
  ) {
    return "✅";
  }
  if (isPriority) return "🔵";
  return "⚪";
}

export function renderWorkspaceHtml(vm: WorkspaceViewModel): string {
  const initialJson = JSON.stringify(vm).replace(/</g, "\\u003c");

  const conceptNameMap = new Map<string, string>(
    vm.concepts.map((c) => [c.id, c.canonicalName])
  );

  const defaultConcept =
    vm.concepts.find((c) => c.id === "CON-BRANCH-ISOLATION") ?? vm.concepts[0];
  const defaultConceptName =
    defaultConcept?.canonicalName ?? "Branch Isolation & Feature Branches";
  const defaultSubchecks = defaultConcept?.criterion?.binarySubchecks ?? [
    "states_offshoot_or_feature_purpose",
    "states_mainline_isolation_non_impact",
  ];

  const goalOptionsHtml = vm.goals
    .map(
      (g) =>
        `<option value="${escapeHtml(g.id)}" ${
          g.id === vm.activeGoal.id ? "selected" : ""
        }>${escapeHtml(g.title)} (${escapeHtml(g.id)})</option>`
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
    .map((cid, idx) => {
      const friendlyName = conceptNameMap.get(cid) ?? cid;
      return `<li class="priority-item" data-concept-id="${escapeHtml(cid)}" title="Click to focus on ${escapeHtml(friendlyName)}">
           <span class="priority-rank">#${idx + 1}</span>
           <span class="priority-name">${escapeHtml(friendlyName)}</span>
           <code class="subtle-code">${escapeHtml(cid)}</code>
         </li>`;
    })
    .join("");

  const capabilitiesHtml = vm.capabilities
    .map(
      (cap) =>
        `<div class="node-card capability-card" data-capability-id="${escapeHtml(cap.id)}">
           <div class="node-header">
             <strong>${escapeHtml(cap.sequenceOrder.toString())}. ${escapeHtml(cap.title)}</strong>
             <span class="level-badge level-${escapeHtml(cap.competencyState.currentLevel)}" data-level="${escapeHtml(cap.competencyState.currentLevel)}">${escapeHtml(
               formatLevelLabel(cap.competencyState.currentLevel)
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
    .map((con, idx) => {
      const st = con.competencyState;
      const isPriority = vm.syllabusRoute.topPriorities.includes(con.id);
      const statusIcon = getTopicStatusIcon(
        st.currentLevel,
        st.prerequisiteAnomalyFlag,
        isPriority
      );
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

      const isDefaultActive = con.id === (defaultConcept?.id ?? "CON-BRANCH-ISOLATION");

      return `<div class="node-card concept-card compact-topic-card ${
        isDefaultActive ? "active-selected-card" : ""
      }" id="concept-card-${escapeHtml(con.id)}" data-concept-id="${escapeHtml(
        con.id
      )}" data-criterion-id="${escapeHtml(con.criterion?.id ?? "")}">
        <div class="topic-primary-row" data-select-concept="${escapeHtml(
          con.id
        )}" data-select-criterion="${escapeHtml(con.criterion?.id ?? "")}">
          <div class="topic-title-group">
            <span class="topic-status-icon" id="status-icon-${escapeHtml(
              con.id
            )}" aria-hidden="true">${statusIcon}</span>
            <strong class="topic-canonical-name">${idx + 1}. ${escapeHtml(
              con.canonicalName
            )}</strong>
          </div>
          <span class="level-badge level-${escapeHtml(
            st.currentLevel
          )}" data-testid="level-${escapeHtml(con.id)}" data-level="${escapeHtml(
            st.currentLevel
          )}">${escapeHtml(formatLevelLabel(st.currentLevel))}</span>
        </div>
        <div class="node-meta">${anomalyBadge}${uncertaintyBadge}${retentionInfo}</div>
        <div class="topic-card-actions">
          <details class="topic-card-details">
            <summary>Details &amp; Rubric</summary>
            <div class="topic-details-body">
              <div class="topic-tech-meta">
                <code>${escapeHtml(con.id)}</code>
                <span>Target: <code>${escapeHtml(con.targetCompetencyLevel)}</code></span>
              </div>
              <p class="node-desc">${escapeHtml(con.description)}</p>
              ${
                con.prerequisites.length > 0
                  ? `<div class="prereq-list">Requires: ${con.prerequisites
                      .map(
                        (p) =>
                          `<code>${escapeHtml(p.prerequisiteId)}</code> (${escapeHtml(
                            formatLevelLabel(p.requiredLevel)
                          )})`
                      )
                      .join(", ")}</div>`
                  : ""
              }
              ${
                con.criterion
                  ? `<div class="criterion-box">
                       <div class="criterion-stmt"><strong>${escapeHtml(
                         con.criterion.id
                       )}:</strong> ${escapeHtml(con.criterion.criterionStatement)}</div>
                       <div class="subchecks-list">Rubric checks: ${con.criterion.binarySubchecks
                         .map(
                           (sc) =>
                             `<span class="subcheck-tag">${escapeHtml(
                               formatSubcheckLabel(sc)
                             )} <code class="sr-only">${escapeHtml(sc)}</code></span>`
                         )
                         .join(" · ")}</div>
                     </div>`
                  : ""
              }
            </div>
          </details>
          ${
            con.criterion
              ? `<button type="button" class="btn-secondary btn-small btn-select-target"
                   data-concept-id="${escapeHtml(con.id)}"
                   data-capability-id=""
                   data-criterion-id="${escapeHtml(con.criterion.id)}"
                   data-scope="concept_exercise">
                   Practice Topic
                 </button>`
              : ""
          }
        </div>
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
             <span class="chunk-heading-text">${escapeHtml(ch.sectionHeading)}</span>
             <a class="direct-anchor-link" href="${escapeHtml(
               ch.directUrlWithAnchor
             )}" target="_blank" rel="noopener noreferrer" data-testid="source-link-${escapeHtml(
               ch.chunkId
             )}" title="${escapeHtml(ch.directUrlWithAnchor)}">
               Open Source #${escapeHtml(ch.anchorSlug)} ↗
               <span class="sr-only">${escapeHtml(ch.directUrlWithAnchor)}</span>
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
               + Highlight / Add Note
             </button>
           </div>
         </article>`
    )
    .join("");

  const savedNotesHtml =
    vm.highlightsAndNotes.length === 0
      ? `<li class="empty-note">No reading highlights or tutor notes saved yet. Select any passage in the reader to save one.</li>`
      : vm.highlightsAndNotes
          .map(
            (n) =>
              `<li class="saved-note-item" data-note-id="${escapeHtml(n.id)}">
                 <div><strong>${n.noteType === "highlight" ? "Highlight" : "Tutor Note"}</strong> · <a href="${escapeHtml(
                   n.directUrlWithAnchor
                 )}" target="_blank" rel="noopener noreferrer">Source Passage ↗</a> <code class="subtle-code">${escapeHtml(
                   n.sourceChunkId
                 )}</code></div>
                 <blockquote>"${escapeHtml(n.selectionText)}"</blockquote>
                 <div>Learner note: ${escapeHtml(n.learnerComment)}</div>
               </li>`
          )
          .join("");

  const sourceFilterButtonsHtml = [
    `<button type="button" class="source-filter-pill active" data-filter-source="ALL">All (${vm.sourceChunks.length})</button>`,
    ...Array.from(new Set(vm.sourceChunks.map((c) => c.sourceTitle))).map(
      (title) =>
        `<button type="button" class="source-filter-pill" data-filter-source="${escapeHtml(
          title
        )}">${escapeHtml(title)}</button>`
    ),
  ].join("");

  const defaultRubricChecklistHtml = defaultSubchecks
    .map(
      (sc) =>
        `<li class="rubric-check-item" data-subcheck="${escapeHtml(sc)}">
           <span class="rubric-check-icon">⬜</span>
           <span>${escapeHtml(formatSubcheckLabel(sc))}</span>
           <code class="sr-only">${escapeHtml(sc)}</code>
         </li>`
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="en" data-theme="light">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Adaptive Mastery Learning Platform (Option A) — ${escapeHtml(vm.activeGoal.title)}</title>
  <style>
    :root, [data-theme="light"] {
      color-scheme: light;
      --bg-app: #f1f5f9;
      --bg-pane: #ffffff;
      --bg-card: #f8fafc;
      --bg-card-hover: #f1f5f9;
      --bg-header: #ffffff;
      --border: #e2e8f0;
      --border-strong: #cbd5e1;
      --text-main: #0f172a;
      --text-secondary: #334155;
      --text-muted: #64748b;
      --accent: #0284c7;
      --accent-soft: #e0f2fe;
      --accent-strong: #0369a1;
      --warn: #d97706;
      --warn-soft: #fef3c7;
      --danger: #dc2626;
      --danger-soft: #fee2e2;
      --success: #059669;
      --success-soft: #d1fae5;
      --purple: #7c3aed;
      --purple-soft: #ede9fe;
      --shadow-sm: 0 1px 2px rgba(15, 23, 42, 0.05);
      --shadow-md: 0 4px 12px rgba(15, 23, 42, 0.08);
    }
    [data-theme="dark"] {
      color-scheme: dark;
      --bg-app: #0b1120;
      --bg-pane: #111827;
      --bg-card: #1e293b;
      --bg-card-hover: #263449;
      --bg-header: #0f172a;
      --border: #1e293b;
      --border-strong: #334155;
      --text-main: #f8fafc;
      --text-secondary: #cbd5e1;
      --text-muted: #94a3b8;
      --accent: #38bdf8;
      --accent-soft: rgba(56, 189, 248, 0.14);
      --accent-strong: #0284c7;
      --warn: #f59e0b;
      --warn-soft: rgba(245, 158, 11, 0.16);
      --danger: #ef4444;
      --danger-soft: rgba(239, 68, 68, 0.18);
      --success: #10b981;
      --success-soft: rgba(16, 185, 129, 0.16);
      --purple: #a855f7;
      --purple-soft: rgba(168, 85, 247, 0.16);
      --shadow-sm: 0 1px 3px rgba(0, 0, 0, 0.3);
      --shadow-md: 0 6px 18px rgba(0, 0, 0, 0.4);
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: "Inter", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: var(--bg-app);
      color: var(--text-main);
      font-size: 15px;
      line-height: 1.6;
      -webkit-font-smoothing: antialiased;
    }
    h1, h2, h3, strong {
      text-wrap: balance;
    }
    p, li, .chunk-content {
      text-wrap: pretty;
    }
    code {
      font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 0.82em;
      background: var(--accent-soft);
      color: var(--accent-strong);
      padding: 0.1rem 0.38rem;
      border-radius: 5px;
      font-weight: 500;
    }
    [data-theme="dark"] code {
      color: var(--accent);
    }
    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      white-space: nowrap;
      border: 0;
    }
    .subtle-code {
      font-size: 0.72rem;
      opacity: 0.75;
    }

    /* TOP NAVIGATION BAR */
    .workspace-header {
      position: sticky;
      top: 0;
      z-index: 40;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 0.65rem;
      padding: 0.6rem 1.25rem;
      background: var(--bg-header);
      border-bottom: 1px solid var(--border-strong);
      box-shadow: var(--shadow-sm);
    }
    .header-left, .header-center-toggles, .header-right {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem;
    }
    .brand-title {
      font-weight: 800;
      font-size: 1.02rem;
      letter-spacing: -0.01em;
      color: var(--text-main);
      display: flex;
      align-items: center;
      gap: 0.45rem;
    }
    .brand-dot {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: var(--accent);
      display: inline-block;
    }
    .layout-identity-pill {
      font-size: 0.74rem;
      font-weight: 700;
      padding: 0.22rem 0.6rem;
      border-radius: 999px;
      background: var(--purple-soft);
      color: var(--purple);
      border: 1px solid var(--purple);
      letter-spacing: 0.01em;
    }
    select, input[type="text"], textarea {
      background: var(--bg-pane);
      color: var(--text-main);
      border: 1px solid var(--border-strong);
      border-radius: 8px;
      padding: 0.45rem 0.7rem;
      font-size: 0.88rem;
      font-family: inherit;
      transition: border-color 0.15s ease, box-shadow 0.15s ease;
    }
    select:focus, input[type="text"]:focus, textarea:focus {
      outline: none;
      border-color: var(--accent);
      box-shadow: 0 0 0 3px var(--accent-soft);
    }
    button {
      cursor: pointer;
      border: 1px solid var(--border-strong);
      border-radius: 8px;
      padding: 0.48rem 0.85rem;
      font-size: 0.85rem;
      font-weight: 600;
      font-family: inherit;
      color: var(--text-main);
      background: var(--bg-pane);
      transition: all 0.15s ease;
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
    }
    button:hover {
      background: var(--bg-card-hover);
      border-color: var(--accent);
    }
    .btn-pane-toggle.active-pane-toggle {
      background: var(--accent-soft);
      border-color: var(--accent);
      color: var(--accent-strong);
    }
    [data-theme="dark"] .btn-pane-toggle.active-pane-toggle {
      color: var(--accent);
    }
    .btn-primary {
      background: var(--accent);
      border-color: var(--accent);
      color: #ffffff;
    }
    .btn-primary:hover {
      background: var(--accent-strong);
      border-color: var(--accent-strong);
      color: #ffffff;
    }
    .btn-warning {
      background: var(--warn-soft);
      border-color: var(--warn);
      color: var(--warn);
    }
    .btn-warning:hover {
      filter: brightness(0.96);
    }
    .btn-small {
      padding: 0.32rem 0.65rem;
      font-size: 0.79rem;
      border-radius: 6px;
    }
    .status-pill {
      font-size: 0.76rem;
      font-weight: 600;
      padding: 0.24rem 0.6rem;
      border-radius: 999px;
      background: var(--bg-card);
      color: var(--text-secondary);
      border: 1px solid var(--border-strong);
    }
    .status-pill.due {
      background: var(--warn-soft);
      border-color: var(--warn);
      color: var(--warn);
    }

    /* COMPACT DROPDOWN MENU FOR UAT / LAB CONTROLS */
    .lab-controls-dropdown {
      position: relative;
    }
    .lab-controls-dropdown summary {
      list-style: none;
      cursor: pointer;
      user-select: none;
      padding: 0.34rem 0.7rem;
      font-size: 0.79rem;
      font-weight: 600;
      border-radius: 8px;
      background: var(--bg-card);
      border: 1px solid var(--border-strong);
      color: var(--text-secondary);
    }
    .lab-controls-dropdown summary::-webkit-details-marker { display: none; }
    .lab-controls-dropdown[open] summary {
      border-color: var(--accent);
      background: var(--accent-soft);
      color: var(--accent-strong);
    }
    .lab-controls-menu {
      position: absolute;
      right: 0;
      top: calc(100% + 6px);
      width: 310px;
      background: var(--bg-pane);
      border: 1px solid var(--border-strong);
      border-radius: 12px;
      padding: 0.7rem;
      box-shadow: var(--shadow-md);
      display: flex;
      flex-direction: column;
      gap: 0.45rem;
      z-index: 60;
    }
    .lab-controls-menu button {
      width: 100%;
      justify-content: flex-start;
    }

    /* BANNERS */
    .banners-strip {
      max-width: 1760px;
      margin: 0.55rem auto 0;
      padding: 0 1.25rem;
      display: flex;
      flex-direction: column;
      gap: 0.45rem;
    }
    .alert-banner {
      padding: 0.6rem 0.95rem;
      border-radius: 10px;
      font-size: 0.88rem;
      line-height: 1.5;
    }
    .detour-banner {
      background: var(--warn-soft);
      border: 1px solid var(--warn);
      color: var(--text-main);
    }
    .drift-banner {
      background: var(--danger-soft);
      border: 1px solid var(--danger);
      color: var(--text-main);
    }
    .resume-banner {
      background: var(--accent-soft);
      border: 1px solid var(--accent);
      color: var(--text-main);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      flex-wrap: wrap;
    }
    .hidden { display: none !important; }

    /* OPTION A: COLLAPSIBLE 2-PANE / 3-PANE SPLIT WORKSPACE GRID */
    .three-pane-grid {
      max-width: 1760px;
      margin: 0 auto;
      display: grid;
      grid-template-columns: 290px minmax(520px, 1.15fr) minmax(440px, 1fr);
      gap: 1rem;
      padding: 0.75rem 1.25rem 2rem;
      align-items: start;
      transition: grid-template-columns 0.2s ease;
    }
    body.left-collapsed #pane-left-syllabus {
      display: none;
    }
    body.right-collapsed #pane-right-reader {
      display: none;
    }
    body.left-collapsed:not(.right-collapsed) .three-pane-grid {
      grid-template-columns: minmax(520px, 1.15fr) minmax(440px, 1fr);
    }
    body.right-collapsed:not(.left-collapsed) .three-pane-grid {
      grid-template-columns: 290px minmax(520px, 1fr);
    }
    body.left-collapsed.right-collapsed .three-pane-grid {
      grid-template-columns: minmax(0, 1fr);
      max-width: 960px;
      margin: 0 auto;
    }
    @media (max-width: 1280px) {
      .three-pane-grid {
        grid-template-columns: 280px 1fr;
      }
      #pane-right-reader {
        grid-column: 1 / -1;
      }
    }
    @media (max-width: 920px) {
      .three-pane-grid {
        grid-template-columns: 1fr;
      }
    }

    .pane {
      background: var(--bg-pane);
      border: 1px solid var(--border-strong);
      border-radius: 14px;
      padding: 1rem 1.1rem;
      height: calc(100vh - 130px);
      min-height: 640px;
      overflow-y: auto;
      box-shadow: var(--shadow-sm);
      scrollbar-width: thin;
    }
    .pane h2 {
      margin: 0 0 0.65rem;
      font-size: 1rem;
      font-weight: 700;
      padding-bottom: 0.55rem;
      border-bottom: 1px solid var(--border);
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.5rem;
    }
    .pane h3 {
      margin: 0.85rem 0 0.45rem;
      font-size: 0.76rem;
      font-weight: 700;
      color: var(--text-muted);
      text-transform: uppercase;
      letter-spacing: 0.06em;
    }

    /* SEGMENTED PANE TABS */
    .pane-tabs {
      display: flex;
      gap: 0.25rem;
      background: var(--bg-card);
      padding: 0.25rem;
      border-radius: 10px;
      border: 1px solid var(--border);
      margin-bottom: 0.85rem;
    }
    .pane-tab-btn {
      flex: 1;
      justify-content: center;
      border: none;
      background: transparent;
      color: var(--text-muted);
      padding: 0.36rem 0.45rem;
      font-size: 0.76rem;
      font-weight: 600;
      border-radius: 7px;
      white-space: nowrap;
    }
    .pane-tab-btn:hover {
      color: var(--text-main);
      background: var(--bg-pane);
    }
    .pane-tab-btn.active {
      background: var(--bg-pane);
      color: var(--accent);
      box-shadow: var(--shadow-sm);
    }
    .subtab-panel {
      display: block;
    }
    .subtab-panel.tab-hidden {
      display: none;
    }

    /* LEFT PANE: COMPACT SCANNABLE TOPIC CHECKLIST */
    .priority-list {
      list-style: none;
      padding: 0;
      margin: 0 0 0.75rem;
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
    }
    .priority-item {
      background: var(--accent-soft);
      border: 1px solid var(--accent);
      border-radius: 8px;
      padding: 0.32rem 0.55rem;
      font-size: 0.79rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.35rem;
      cursor: pointer;
      transition: transform 0.1s ease;
    }
    .priority-item:hover {
      filter: brightness(0.97);
    }
    .priority-rank {
      font-weight: 800;
      color: var(--accent-strong);
      margin-right: 0.2rem;
    }
    .priority-name {
      font-weight: 600;
      color: var(--text-main);
      flex: 1;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .node-card {
      background: var(--bg-card);
      border: 1px solid var(--border-strong);
      border-radius: 10px;
      padding: 0.65rem 0.75rem;
      margin-bottom: 0.55rem;
      transition: border-color 0.15s ease, box-shadow 0.15s ease;
    }
    .node-card:hover {
      border-color: var(--accent);
    }
    .node-card.active-selected-card {
      border-color: var(--accent);
      background: var(--bg-pane);
      box-shadow: 0 0 0 2px var(--accent-soft);
    }
    .topic-primary-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.45rem;
      cursor: pointer;
      user-select: none;
    }
    .topic-title-group {
      display: flex;
      align-items: center;
      gap: 0.4rem;
      min-width: 0;
    }
    .topic-status-icon {
      font-size: 0.92rem;
      line-height: 1;
      flex-shrink: 0;
    }
    .topic-canonical-name {
      font-size: 0.85rem;
      line-height: 1.3;
      color: var(--text-main);
    }
    .topic-card-actions {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.4rem;
      margin-top: 0.4rem;
      flex-wrap: wrap;
    }
    .topic-card-details {
      flex: 1;
      min-width: 120px;
    }
    .topic-card-details summary {
      font-size: 0.74rem;
      font-weight: 600;
      color: var(--text-muted);
      cursor: pointer;
      user-select: none;
    }
    .topic-card-details summary:hover {
      color: var(--accent);
    }
    .topic-details-body {
      margin-top: 0.45rem;
      padding-top: 0.45rem;
      border-top: 1px dashed var(--border-strong);
      font-size: 0.8rem;
    }
    .topic-tech-meta {
      display: flex;
      flex-wrap: wrap;
      gap: 0.35rem;
      align-items: center;
      font-size: 0.74rem;
      color: var(--text-muted);
      margin-bottom: 0.35rem;
    }
    .node-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 0.5rem;
      margin-bottom: 0.35rem;
      font-size: 0.9rem;
      line-height: 1.35;
    }
    .node-meta {
      display: flex;
      flex-wrap: wrap;
      gap: 0.35rem;
      align-items: center;
      font-size: 0.74rem;
      color: var(--text-muted);
      margin-top: 0.25rem;
    }
    .node-meta:empty {
      display: none;
    }
    .node-desc {
      margin: 0.3rem 0 0.5rem;
      font-size: 0.83rem;
      color: var(--text-secondary);
      line-height: 1.5;
    }
    .level-badge {
      font-size: 0.68rem;
      font-weight: 700;
      letter-spacing: 0.02em;
      padding: 0.16rem 0.45rem;
      border-radius: 6px;
      white-space: nowrap;
      flex-shrink: 0;
    }
    .level-unverified { background: var(--border); color: var(--text-secondary); }
    .level-awareness { background: #dbeafe; color: #1e40af; }
    .level-working_knowledge { background: #d1fae5; color: #065f46; }
    .level-proficiency { background: #ede9fe; color: #5b21b6; }
    .level-mastery { background: #fef3c7; color: #92400e; }
    [data-theme="dark"] .level-awareness { background: #1e3a8a; color: #93c5fd; }
    [data-theme="dark"] .level-working_knowledge { background: #065f46; color: #6ee7b7; }
    [data-theme="dark"] .level-proficiency { background: #5b21b6; color: #ddd6fe; }
    [data-theme="dark"] .level-mastery { background: #854d0e; color: #fef08a; }

    .flag-badge {
      font-size: 0.7rem;
      padding: 0.14rem 0.45rem;
      border-radius: 6px;
      font-weight: 600;
    }
    .anomaly-badge {
      background: var(--danger-soft);
      border: 1px solid var(--danger);
      color: var(--danger);
    }
    .uncertainty-badge {
      background: var(--warn-soft);
      border: 1px solid var(--warn);
      color: var(--warn);
    }
    .prereq-list {
      font-size: 0.76rem;
      color: var(--text-muted);
      margin-bottom: 0.4rem;
    }
    .criterion-box {
      border-top: 1px dashed var(--border-strong);
      padding-top: 0.45rem;
      margin-top: 0.45rem;
      font-size: 0.79rem;
    }
    .criterion-stmt {
      color: var(--text-secondary);
      margin-bottom: 0.3rem;
    }
    .subchecks-list {
      color: var(--text-muted);
      font-size: 0.75rem;
      margin: 0.25rem 0;
    }

    /* CENTER PANE: CLEAN ACTIVE TOPIC CARD, RUBRIC DRAWER & TUTOR */
    .active-focus-card {
      background: var(--accent-soft);
      border: 1px solid var(--accent);
      border-radius: 12px;
      padding: 0.9rem 1.05rem;
      margin-bottom: 0.8rem;
    }
    .active-focus-top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 0.6rem;
      margin-bottom: 0.35rem;
    }
    .active-topic-eyebrow {
      font-size: 0.72rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--accent-strong);
      display: block;
    }
    [data-theme="dark"] .active-topic-eyebrow {
      color: var(--accent);
    }
    .active-topic-title {
      margin: 0.1rem 0 0;
      font-size: 1.1rem;
      font-weight: 800;
      color: var(--text-main);
      text-transform: none;
      letter-spacing: -0.01em;
    }
    .focus-tech-pills {
      display: flex;
      flex-wrap: wrap;
      gap: 0.35rem;
      align-items: center;
    }
    .rubric-drawer {
      margin-top: 0.65rem;
      background: var(--bg-pane);
      border: 1px solid var(--border-strong);
      border-radius: 8px;
      padding: 0.45rem 0.75rem;
    }
    .rubric-drawer summary {
      cursor: pointer;
      font-size: 0.8rem;
      font-weight: 600;
      color: var(--text-secondary);
      display: flex;
      justify-content: space-between;
      align-items: center;
      user-select: none;
    }
    .rubric-checklist {
      list-style: none;
      padding: 0;
      margin: 0.5rem 0 0.15rem;
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
      font-size: 0.84rem;
    }
    .rubric-check-item {
      display: flex;
      align-items: center;
      gap: 0.45rem;
      color: var(--text-main);
    }

    .collapsible-drawer {
      background: var(--bg-card);
      border: 1px solid var(--border-strong);
      border-radius: 10px;
      margin-bottom: 0.75rem;
      overflow: hidden;
    }
    .collapsible-drawer summary {
      cursor: pointer;
      padding: 0.55rem 0.85rem;
      font-size: 0.84rem;
      font-weight: 600;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;
      user-select: none;
    }
    .collapsible-drawer summary:hover {
      background: var(--bg-card-hover);
    }
    .collapsible-drawer-body {
      padding: 0.7rem 0.85rem 0.85rem;
      border-top: 1px solid var(--border);
    }
    .diagram-box {
      background: var(--bg-card);
      border: 1px solid var(--purple);
      border-radius: 10px;
      padding: 0.8rem;
    }
    .diagram-steps {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
      gap: 0.5rem;
      margin-top: 0.5rem;
    }
    .diagram-step-card {
      background: var(--purple-soft);
      border: 1px solid var(--purple);
      border-radius: 8px;
      padding: 0.55rem 0.65rem;
      font-size: 0.82rem;
      line-height: 1.45;
    }

    .dialogue-stream {
      background: var(--bg-card);
      border: 1px solid var(--border-strong);
      border-radius: 12px;
      padding: 0.95rem;
      min-height: 280px;
      max-height: 430px;
      overflow-y: auto;
      margin-bottom: 0.8rem;
      display: flex;
      flex-direction: column;
      gap: 0.8rem;
    }
    .turn-bubble {
      padding: 0.8rem 0.95rem;
      border-radius: 12px;
      font-size: 0.94rem;
      line-height: 1.6;
      box-shadow: var(--shadow-sm);
    }
    .turn-bubble p {
      margin: 0.4rem 0;
    }
    .turn-learner {
      background: var(--accent);
      color: #ffffff;
      align-self: flex-end;
      max-width: 86%;
      border-bottom-right-radius: 4px;
    }
    .turn-tutor {
      background: var(--bg-pane);
      border: 1px solid var(--border-strong);
      color: var(--text-main);
      align-self: flex-start;
      max-width: 94%;
      border-bottom-left-radius: 4px;
    }
    .tutor-turn-header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 0.4rem;
      margin-bottom: 0.25rem;
    }
    .tutor-coach-badge {
      font-size: 0.78rem;
      font-weight: 700;
      color: var(--accent-strong);
    }
    [data-theme="dark"] .tutor-coach-badge {
      color: var(--accent);
    }
    .turn-meta-subtle {
      font-size: 0.74rem;
      color: var(--text-muted);
    }
    .citation-pill {
      display: inline-flex;
      align-items: center;
      margin: 0.3rem 0.35rem 0 0;
      padding: 0.22rem 0.55rem;
      font-size: 0.78rem;
      font-weight: 600;
      border-radius: 6px;
      background: var(--accent-soft);
      border: 1px solid var(--accent);
      color: var(--accent-strong);
      text-decoration: none;
    }
    [data-theme="dark"] .citation-pill {
      color: var(--accent);
    }
    .citation-pill:hover {
      filter: brightness(0.95);
    }

    .composer-box {
      background: var(--bg-card);
      border: 1px solid var(--border-strong);
      border-radius: 12px;
      padding: 0.9rem;
    }
    .composer-box textarea {
      width: 100%;
      min-height: 86px;
      margin: 0 0 0.65rem;
      font-size: 0.95rem;
      line-height: 1.5;
      resize: vertical;
    }
    .preset-bar, .composer-actions, .mode-toolbar {
      display: flex;
      flex-wrap: wrap;
      gap: 0.45rem;
      margin-bottom: 0.5rem;
      align-items: center;
    }

    /* RIGHT PANE: CLEAN GROUNDED REFERENCE READER (65ch reading width) */
    .source-filter-bar {
      display: flex;
      gap: 0.35rem;
      flex-wrap: wrap;
      margin-bottom: 0.8rem;
    }
    .source-filter-pill {
      padding: 0.28rem 0.65rem;
      font-size: 0.77rem;
      border-radius: 999px;
      background: var(--bg-card);
      color: var(--text-secondary);
      border: 1px solid var(--border-strong);
    }
    .source-filter-pill.active {
      background: var(--accent);
      border-color: var(--accent);
      color: #ffffff;
    }
    .source-chunk-card {
      background: var(--bg-card);
      border: 1px solid var(--border-strong);
      border-radius: 12px;
      padding: 0.95rem 1.05rem;
      margin-bottom: 0.85rem;
      transition: box-shadow 0.2s ease, border-color 0.2s ease;
    }
    .source-chunk-card.active-anchor-highlight {
      border-color: var(--accent);
      box-shadow: 0 0 0 3px var(--accent-soft);
    }
    .tier-badge {
      font-size: 0.7rem;
      font-weight: 700;
      padding: 0.16rem 0.48rem;
      border-radius: 6px;
      margin-right: 0.35rem;
      display: inline-block;
    }
    .tier-1 { background: #d1fae5; color: #065f46; }
    .tier-2 { background: #dbeafe; color: #1e40af; }
    .tier-3 { background: #ede9fe; color: #5b21b6; }
    .tier-4 { background: #fef3c7; color: #92400e; }
    [data-theme="dark"] .tier-1 { background: #065f46; color: #6ee7b7; }
    [data-theme="dark"] .tier-2 { background: #1e3a8a; color: #93c5fd; }
    [data-theme="dark"] .tier-3 { background: #5b21b6; color: #ddd6fe; }
    [data-theme="dark"] .tier-4 { background: #78350f; color: #fde68a; }

    .chunk-section-title {
      font-size: 0.92rem;
      font-weight: 700;
      margin: 0.4rem 0;
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      flex-wrap: wrap;
      gap: 0.4rem;
    }
    .direct-anchor-link {
      color: var(--accent);
      font-size: 0.78rem;
      font-weight: 600;
      text-decoration: none;
    }
    .direct-anchor-link:hover {
      text-decoration: underline;
    }
    .chunk-authority {
      font-size: 0.76rem;
      color: var(--text-muted);
      margin-bottom: 0.5rem;
    }
    .chunk-content {
      font-size: 0.95rem;
      line-height: 1.72;
      color: var(--text-main);
      background: var(--bg-pane);
      border: 1px solid var(--border);
      padding: 0.85rem 1rem;
      border-radius: 8px;
      margin-bottom: 0.55rem;
      max-width: 65ch;
    }
    .conflict-callout {
      background: var(--warn-soft);
      border-left: 4px solid var(--warn);
      padding: 0.6rem 0.8rem;
      border-radius: 6px;
      font-size: 0.84rem;
      color: var(--text-main);
      margin-bottom: 0.55rem;
    }
    .audit-list, .saved-notes-list {
      list-style: none;
      padding: 0;
      margin: 0;
      font-size: 0.84rem;
    }
    .audit-list li, .saved-note-item {
      background: var(--bg-card);
      border: 1px solid var(--border-strong);
      border-radius: 8px;
      padding: 0.65rem 0.8rem;
      margin-bottom: 0.5rem;
      line-height: 1.5;
    }
    blockquote {
      margin: 0.35rem 0;
      padding-left: 0.7rem;
      border-left: 3px solid var(--accent);
      color: var(--text-secondary);
      font-style: italic;
    }
  </style>
</head>
<body>
  <!-- TOP WORKSPACE HEADER (OPTION A: COLLAPSIBLE SPLIT + VIEW TOGGLES) -->
  <header id="workspace-header" class="workspace-header" data-testid="workspace-header">
    <div class="header-left">
      <span class="brand-title"><span class="brand-dot"></span> Adaptive Mastery</span>
      <span class="layout-identity-pill" data-testid="layout-option-a-pill">Layout A · Collapsible Split</span>
      <label for="goal-selector" style="font-size:0.82rem; font-weight:600; color:var(--text-secondary);">Goal:</label>
      <select id="goal-selector" data-testid="goal-selector">
        ${goalOptionsHtml}
      </select>
    </div>

    <div class="header-center-toggles">
      <button type="button" id="btn-toggle-left-sidebar" class="btn-small btn-pane-toggle" data-testid="btn-toggle-left-sidebar" title="Show or hide the left study topics checklist">
        ☰ Hide Topics
      </button>
      <button type="button" id="btn-toggle-rubric-drawer" class="btn-small btn-pane-toggle" data-testid="btn-toggle-rubric-drawer" title="Show or hide the active topic rubric checklist">
        🎯 Rubric
      </button>
      <button type="button" id="btn-toggle-right-reader" class="btn-small btn-pane-toggle" data-testid="btn-toggle-right-reader" title="Show or hide the right reference reader">
        📖 Hide Reader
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
      <button type="button" id="btn-theme-toggle" class="btn-small" title="Switch Light / Dark Reading Theme">
        🌙 Dark Mode
      </button>
      <details class="lab-controls-dropdown">
        <summary>⚙️ Simulation &amp; State Tools</summary>
        <div class="lab-controls-menu">
          <button type="button" id="btn-create-related-goal" class="btn-small" data-testid="btn-create-related-goal">
            + Create Related Goal (A16/B9 Reuse)
          </button>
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
      </details>
    </div>
  </header>

  <!-- DYNAMIC BANNERS (Remediation Detour, Deep-Dive Drift, Session Resume Briefing) -->
  <div class="banners-strip">
    ${detourHtml}
    ${driftHtml}
    <div id="resume-briefing-banner" class="alert-banner resume-banner" data-testid="resume-briefing-banner">
      <div>
        <strong>Session Briefing:</strong>
        <span id="resume-briefing-text">${escapeHtml(vm.sessionResumeBriefing.summaryText)}</span>
      </div>
      <span style="font-size:0.76rem; color:var(--text-muted);">Tip: Use <strong>☰ Hide Topics</strong> anytime for a spacious 50/50 Tutor + Reader split.</span>
    </div>
  </div>

  <!-- 3-PANE WORKSPACE GRID -->
  <main class="three-pane-grid" data-testid="three-pane-grid">
    <!-- LEFT PANE (290px): COMPACT TOPIC CHECKLIST, CAPABILITIES, EVIDENCE & GOAL CREATOR -->
    <section id="pane-left-syllabus" class="pane" data-testid="pane-left-syllabus">
      <h2>
        <span>Study Topics</span>
        <code id="route-version-badge">Route v${vm.syllabusRoute.routeVersion}</code>
      </h2>

      <nav class="pane-tabs" aria-label="Study Roadmap sections">
        <button type="button" class="pane-tab-btn active" data-pane-group="left" data-target-panel="left-panel-roadmap">
          Topics (${vm.concepts.length})
        </button>
        <button type="button" class="pane-tab-btn" data-pane-group="left" data-target-panel="left-panel-capabilities">
          Milestones (${vm.capabilities.length})
        </button>
        <button type="button" class="pane-tab-btn" data-pane-group="left" data-target-panel="left-panel-evidence">
          Log (${vm.recentObservations.length})
        </button>
        <button type="button" class="pane-tab-btn" data-pane-group="left" data-target-panel="left-panel-newgoal">
          + Goal
        </button>
      </nav>

      <div id="left-panel-roadmap" class="subtab-panel" data-pane-group="left">
        <h3>Up Next (Recommended)</h3>
        <ul id="top-priorities-list" class="priority-list" data-testid="top-priorities-list">
          ${topPrioritiesHtml}
        </ul>

        <h3>Topic Checklist (${vm.concepts.length})</h3>
        <div id="concept-graph-list" data-testid="concept-graph-list">
          ${conceptsHtml}
        </div>
      </div>

      <div id="left-panel-capabilities" class="subtab-panel tab-hidden" data-pane-group="left">
        <h3>Capability Milestones (${vm.capabilities.length})</h3>
        <div id="capability-path-list" data-testid="capability-path-list">
          ${capabilitiesHtml}
        </div>
      </div>

      <div id="left-panel-evidence" class="subtab-panel tab-hidden" data-pane-group="left">
        <h3>Verified Evidence Log</h3>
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
      </div>

      <div id="left-panel-newgoal" class="subtab-panel tab-hidden" data-pane-group="left">
        <h3>Create New Learning Goal</h3>
        <form id="goal-interview-form" class="composer-box" data-testid="goal-interview-form">
          <label for="interview-template-id" style="font-size:0.8rem; font-weight:600; display:block; margin-bottom:0.3rem;">Select Curriculum Template:</label>
          <select id="interview-template-id" data-testid="interview-template-id" style="width:100%; margin-bottom:0.55rem;">
            <option value="TEMPLATE-PYTHON-CLI">Python CLI &amp; Automation Scripting</option>
            <option value="TEMPLATE-AV-DSP-QSYS">AVIXA CTS-D &amp; Q-SYS / Crestron Audio-DSP</option>
            <option value="TEMPLATE-PMI-PMP">PMI PMP Project Governance &amp; Critical Path</option>
          </select>
          <label for="interview-goal-id" style="font-size:0.8rem; font-weight:600; display:block; margin-bottom:0.3rem;">Goal Identifier:</label>
          <input type="text" id="interview-goal-id" data-testid="interview-goal-id"
            style="width:100%; margin-bottom:0.65rem;" value="GOAL-PYTHON-CLI-01" />
          <button type="submit" id="btn-provision-goal" class="btn-primary" style="width:100%; justify-content:center;" data-testid="btn-provision-goal">
            Provision Goal &amp; Reuse Prior Knowledge
          </button>
        </form>
      </div>
    </section>

    <!-- CENTER PANE: CLEAN ACTIVE FOCUS CARD, RUBRIC DRAWER, SOCRATIC STREAM & UNCLUTTERED COMPOSER -->
    <section id="pane-center-tutor" class="pane" data-testid="pane-center-tutor">
      <h2>
        <span>Socratic Coach &amp; Practice</span>
        <span id="active-scope-badge" class="status-pill" data-testid="active-scope-badge">
          Concept Practice
        </span>
      </h2>

      <!-- CLEAN ACTIVE TOPIC CARD + COLLAPSIBLE RUBRIC CHECKLIST DRAWER -->
      <div id="active-criterion-card" class="active-focus-card" data-testid="active-criterion-card">
        <div class="active-focus-top">
          <div>
            <span class="active-topic-eyebrow">Current Focus Topic</span>
            <h3 id="active-topic-title" class="active-topic-title">${escapeHtml(defaultConceptName)}</h3>
          </div>
          <div class="focus-tech-pills">
            <span id="target-capability-display" class="status-pill">Concept Exercise</span>
            <span class="sr-only">Focus IDs: <code id="target-concept-display">CON-BRANCH-ISOLATION</code> · <code id="target-criterion-display">CRIT-BRANCH-ISOLATION</code></span>
          </div>
        </div>
        <div id="integration-stage1-prompt" class="node-desc" style="margin:0.2rem 0 0; font-size:0.92rem;">
          Explain in your own words how a feature branch isolates your work from <code>main</code>, or click any topic on the left to switch focus.
        </div>

        <details id="rubric-drawer" class="rubric-drawer" data-testid="rubric-drawer">
          <summary>
            <span>🎯 Key Points to Cover (Rubric Checklist)</span>
            <span style="font-size:0.74rem; color:var(--text-muted);">Toggle</span>
          </summary>
          <ul id="active-rubric-checklist" class="rubric-checklist">
            ${defaultRubricChecklistHtml}
          </ul>
        </details>
      </div>

      <!-- BORROWED 8-STEP INTERACTIVE PULL REQUEST LIFECYCLE DIAGRAM (A14 / 0.30) — COLLAPSIBLE -->
      <details id="diagram-drawer" class="collapsible-drawer">
        <summary>
          <span>📊 Pull Request Lifecycle — 8-Step Visual Walkthrough</span>
          <span class="flag-badge uncertainty-badge" data-testid="diagram-epistemic-badge">
            Activity Only · Never Counts as Competency Evidence (B2/C3)
          </span>
        </summary>
        <div class="collapsible-drawer-body">
          <div id="interactive-pr-diagram" class="diagram-box" data-testid="interactive-pr-diagram">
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
        </div>
      </details>

      <!-- SOCRATIC DIALOGUE STREAM -->
      <div id="socratic-dialogue-stream" class="dialogue-stream" data-testid="socratic-dialogue-stream">
        <div class="turn-bubble turn-tutor">
          <div class="tutor-turn-header">
            <span class="tutor-coach-badge">Socratic Coach · Ready</span>
            <span class="turn-meta-subtle">Grounded in ${escapeHtml(vm.sourceSetId)}</span>
          </div>
          <p style="margin:0;">Explain the active topic in your own words below. Click any citation pill in my replies to jump straight to the highlighted section in the Reference Reader.</p>
        </div>
      </div>

      <!-- UNCLUTTERED LEARNER COMPOSER -->
      <form id="tutor-composer" class="composer-box" data-testid="tutor-composer">
        <input type="hidden" id="input-concept-id" value="CON-BRANCH-ISOLATION" />
        <input type="hidden" id="input-capability-id" value="" />
        <input type="hidden" id="input-criterion-id" value="CRIT-BRANCH-ISOLATION" />
        <input type="hidden" id="input-activity-id" value="" />

        <textarea id="input-learner-utterance" data-testid="input-learner-utterance"
          placeholder="Write your explanation in your own words, or type 'i have no idea' for a guided Socratic hint..."></textarea>

        <div class="composer-actions" style="justify-content:space-between; margin-bottom:0.65rem;">
          <div style="display:flex; flex-wrap:wrap; gap:0.45rem; align-items:center;">
            <button type="submit" id="btn-submit-turn" class="btn-primary" data-testid="btn-submit-turn">
              Submit Response →
            </button>
            <button type="button" id="btn-voice-dictate" class="btn-small" data-testid="btn-voice-dictate">
              🎤 Voice Dictate
            </button>
          </div>
          <button type="button" id="btn-direct-explanation" class="btn-warning btn-small" data-testid="btn-direct-explanation">
            Switch to Direct Explanation (Marks Attempt Assisted — §3.2)
          </button>
        </div>

        <!-- PROGRESSIVE DISCLOSURE DRAWER FOR PRACTICE MODES, CONFIDENCE & TEST PRESETS -->
        <details class="collapsible-drawer" style="margin-bottom:0;">
          <summary style="padding:0.45rem 0.75rem; font-size:0.79rem;">
            <span>⚙️ Practice Mode, Confidence &amp; Test Presets</span>
            <span style="font-size:0.72rem; color:var(--text-muted);">Expand options</span>
          </summary>
          <div class="collapsible-drawer-body" style="padding:0.65rem 0.75rem;">
            <div class="mode-toolbar" style="margin-bottom:0.6rem;">
              <button type="button" id="btn-start-diagnostic" class="btn-small" data-testid="btn-start-diagnostic">
                🩺 Baseline Diagnostic (No Hints)
              </button>
              <button type="button" id="btn-start-integration" class="btn-small" data-testid="btn-start-integration">
                🧩 Integration Challenge
              </button>
              <button type="button" id="btn-launch-diagram" class="btn-small" data-testid="btn-launch-diagram">
                📊 Toggle 8-Step PR Diagram
              </button>
            </div>

            <div class="composer-actions" style="justify-content:space-between; margin-bottom:0.6rem;">
              <div style="display:flex; flex-wrap:wrap; gap:0.45rem; align-items:center;">
                <select id="input-confidence" data-testid="input-confidence" aria-label="Confidence level">
                  <option value="medium">Confidence: Medium</option>
                  <option value="low">Confidence: Low</option>
                  <option value="high">Confidence: High</option>
                </select>
                <select id="input-modality" data-testid="input-modality" aria-label="Input modality">
                  <option value="typed">Typed Text</option>
                  <option value="voice_transcript">Voice (§15B)</option>
                </select>
              </div>
              <div style="display:flex; gap:0.65rem; font-size:0.8rem; color:var(--text-secondary);">
                <label style="display:flex; align-items:center; gap:0.25rem; cursor:pointer;">
                  <input type="checkbox" id="input-is-mcq" data-testid="input-is-mcq" />
                  MCQ Mode
                </label>
                <label style="display:flex; align-items:center; gap:0.25rem; cursor:pointer;">
                  <input type="checkbox" id="input-is-delayed-recall" data-testid="input-is-delayed-recall" />
                  Delayed Recall
                </label>
              </div>
            </div>

            <div style="font-size:0.75rem; font-weight:600; color:var(--text-muted); margin-bottom:0.35rem;">
              ⚡ Quick-Fill Sample Learner Responses (6 Test Presets):
            </div>
            <div class="preset-bar" style="margin-bottom:0;">
              <button type="button" class="btn-small btn-preset"
                data-concept="CON-REBASE" data-criterion="CRIT-REBASE" data-capability="" data-mcq="true" data-confidence="low"
                data-utterance="Rebasing replays commits onto a new base creating new SHA hashes and is dangerous on shared public history.">
                0.16 Rebasing MCQ (Caps at Awareness)
              </button>
              <button type="button" class="btn-small btn-preset"
                data-concept="CON-PULL-REQUESTS" data-criterion="CRIT-PULL-REQUESTS" data-capability="" data-mcq="false" data-confidence="medium"
                data-utterance="My initial thought is to pull the current state of the repo or instantly deploy to prod.">
                0.15 Audio-DSP PR Misconception
              </button>
              <button type="button" class="btn-small btn-preset"
                data-concept="CON-BRANCH-ISOLATION" data-criterion="CRIT-BRANCH-ISOLATION" data-capability="" data-mcq="false" data-confidence="medium"
                data-utterance="a branch is an off shoot it chould be a feature code revision or some other fearure or version update">
                0.25 Partial Branch Explanation
              </button>
              <button type="button" class="btn-small btn-preset"
                data-concept="CON-REMOTE-FORK" data-criterion="CRIT-CAP-REMOTE-PR" data-capability="CAP-REMOTE-PR" data-mcq="false" data-confidence="low"
                data-utterance="i have no idea">
                0.48 "I have no idea" (Detour)
              </button>
              <button type="button" class="btn-small btn-preset"
                data-concept="CON-REMOTE-FORK" data-criterion="CRIT-CAP-REMOTE-PR" data-capability="CAP-REMOTE-PR" data-mcq="false" data-confidence="medium"
                data-utterance="I know how to create a branch, edit the README locally, and run git add and git commit, and open a PR, but I get confused between origin, upstream, and my fork.">
                C5 Mixed Integration
              </button>
              <button type="button" class="btn-small btn-preset"
                data-concept="CON-REMOTE-FORK" data-criterion="CRIT-REMOTE-FORK" data-capability="" data-mcq="false" data-confidence="high"
                data-utterance="I fork the maintainer's upstream repository to create my own personal copy on GitHub (origin), and git push sends my branch to my origin fork.">
                C2 Remediate Remote Fork
              </button>
            </div>
          </div>
        </details>
      </form>
    </section>

    <!-- RIGHT PANE: GROUNDED SOURCE READER & PERSISTENT HIGHLIGHTS/NOTES -->
    <section id="pane-right-reader" class="pane" data-testid="pane-right-reader">
      <h2>
        <span>Reference Reader</span>
        <code class="subtle-code">${escapeHtml(vm.sourceSetId)}</code>
      </h2>

      <nav class="pane-tabs" aria-label="Reference Reader sections">
        <button type="button" class="pane-tab-btn active" data-pane-group="right" data-target-panel="right-panel-sources">
          Sources (${vm.sourceChunks.length})
        </button>
        <button type="button" class="pane-tab-btn" data-pane-group="right" data-target-panel="right-panel-notes">
          Notes (<span id="saved-notes-count">${vm.highlightsAndNotes.length}</span>)
        </button>
        <button type="button" class="pane-tab-btn" data-pane-group="right" data-target-panel="right-panel-upload">
          + Add Sources
        </button>
      </nav>

      <!-- INLINE READER TEXT-SELECTION HIGHLIGHT / NOTE POPOVER (§25 / Slice 1B) -->
      <div id="reader-selection-popover" class="alert-banner resume-banner hidden" data-testid="reader-selection-popover">
        <div>
          <strong>Selected Passage:</strong>
          <span id="popover-selection-preview"></span>
        </div>
        <div class="composer-actions" style="margin:0;">
          <button type="button" id="btn-popover-highlight" class="btn-small btn-primary" data-testid="btn-popover-highlight">
            Save Highlight
          </button>
          <button type="button" id="btn-popover-tutor-note" class="btn-small" data-testid="btn-popover-tutor-note">
            Add Note
          </button>
        </div>
      </div>

      <div id="right-panel-sources" class="subtab-panel" data-pane-group="right">
        <div class="source-filter-bar" aria-label="Filter by source document">
          ${sourceFilterButtonsHtml}
        </div>
        <div id="source-chunks-list" data-testid="source-chunks-list">
          ${sourceChunksHtml}
        </div>
      </div>

      <div id="right-panel-notes" class="subtab-panel tab-hidden" data-pane-group="right">
        <h3>Save Highlight or Tutor Note</h3>
        <form id="reader-note-form" class="composer-box" data-testid="reader-note-form" style="margin-bottom:1rem;">
          <div class="composer-actions">
            <select id="note-chunk-id" data-testid="note-chunk-id" style="flex:1;">
              ${vm.sourceChunks
                .map(
                  (ch) =>
                    `<option value="${escapeHtml(ch.chunkId)}">${escapeHtml(
                      ch.sourceTitle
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
            style="width:100%; margin-bottom:0.45rem;"
            value="Draft pull requests cannot be merged until marked ready for review." />
          <input type="text" id="note-learner-comment" data-testid="note-learner-comment"
            style="width:100%; margin-bottom:0.55rem;"
            placeholder="Add your question or note on this passage..."
            value="How does this interact with CODEOWNERS?" />
          <button type="submit" id="btn-save-note" class="btn-primary btn-small" data-testid="btn-save-note">
            Save Note
          </button>
        </form>

        <h3>Saved Highlights &amp; Notes</h3>
        <ul id="saved-notes-list" class="saved-notes-list" data-testid="saved-notes-list">
          ${savedNotesHtml}
        </ul>
      </div>

      <div id="right-panel-upload" class="subtab-panel tab-hidden" data-pane-group="right">
        <h3>Upload Reference Document</h3>
        <form id="source-upload-form" class="composer-box" data-testid="source-upload-form" style="margin-bottom:1rem;">
          <input type="text" id="upload-source-title" data-testid="upload-source-title"
            style="width:100%; margin-bottom:0.45rem;" value="Q-SYS / Crestron Field Commissioning Notes" />
          <div class="composer-actions">
            <input type="text" id="upload-source-publisher" data-testid="upload-source-publisher"
              style="flex:1;" value="Learner Direct Upload" />
            <select id="upload-source-tier" data-testid="upload-source-tier">
              <option value="4">Tier 4 · Learner Upload</option>
              <option value="1">Tier 1 · Official Manual</option>
              <option value="2">Tier 2 · Maintainer Docs</option>
              <option value="3">Tier 3 · Community Blog</option>
            </select>
          </div>
          <textarea id="upload-source-text" data-testid="upload-source-text"># Section 1: AEC Reference Rules\nNever route local voice-lift microphones into their own AEC Reference.\n\n## Section 2: Gain Staging\nSet analog mic preamp gain before digital trim.</textarea>
          <div class="composer-actions" style="margin-bottom:0;">
            <button type="submit" id="btn-upload-source" class="btn-primary btn-small" data-testid="btn-upload-source">
              Upload &amp; Chunk Document
            </button>
            <button type="button" id="btn-discover-sources" class="btn-small" data-testid="btn-discover-sources">
              Discover Primary Sources
            </button>
          </div>
        </form>

        <h3>Candidate Sources Pending Approval</h3>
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
                         <div class="composer-actions" style="margin-top:0.4rem; margin-bottom:0;">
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
      </div>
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

      const LEVEL_NAMES = {
        unverified: "Unverified",
        awareness: "Awareness",
        working_knowledge: "Working Knowledge",
        proficiency: "Proficiency",
        mastery: "Mastery",
      };

      const STAGE_NAMES = {
        guided_probe: "Guided Probe",
        prerequisite_decomposition: "Prerequisite Check",
        counterexample_challenge: "Counterexample Prompt",
        direct_explanation: "Direct Explanation",
        mastery_confirmation: "Mastery Verified",
      };

      function formatLevel(lvl) {
        return LEVEL_NAMES[lvl] || String(lvl || "unverified").replace(/_/g, " ");
      }

      function formatSubcheck(sc) {
        const s = String(sc || "").replace(/_/g, " ").trim();
        return s ? s.charAt(0).toUpperCase() + s.slice(1) : "";
      }

      function computeStatusIcon(level, anomaly, isPriority) {
        if (anomaly) return "⚠️";
        if (level === "working_knowledge" || level === "proficiency" || level === "mastery") return "✅";
        if (isPriority) return "🔵";
        return "⚪";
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

      // OPTION A: Top Header Collapse Toggles (Left Sidebar, Right Reader, Rubric Drawer)
      const btnToggleLeft = document.getElementById("btn-toggle-left-sidebar");
      const btnToggleRight = document.getElementById("btn-toggle-right-reader");
      const btnToggleRubric = document.getElementById("btn-toggle-rubric-drawer");

      if (btnToggleLeft) {
        btnToggleLeft.addEventListener("click", () => {
          const collapsed = document.body.classList.toggle("left-collapsed");
          btnToggleLeft.textContent = collapsed ? "☰ Show Topics" : "☰ Hide Topics";
          btnToggleLeft.classList.toggle("active-pane-toggle", collapsed);
        });
      }

      if (btnToggleRight) {
        btnToggleRight.addEventListener("click", () => {
          const collapsed = document.body.classList.toggle("right-collapsed");
          btnToggleRight.textContent = collapsed ? "📖 Show Reader" : "📖 Hide Reader";
          btnToggleRight.classList.toggle("active-pane-toggle", collapsed);
        });
      }

      if (btnToggleRubric) {
        btnToggleRubric.addEventListener("click", () => {
          const drawer = document.getElementById("rubric-drawer");
          if (drawer) {
            drawer.open = !drawer.open;
            btnToggleRubric.classList.toggle("active-pane-toggle", drawer.open);
            drawer.scrollIntoView({ behavior: "smooth", block: "nearest" });
          }
        });
      }

      function activatePaneTab(group, targetPanelId) {
        document.querySelectorAll('.pane-tab-btn[data-pane-group="' + group + '"]').forEach((b) => {
          b.classList.toggle("active", b.getAttribute("data-target-panel") === targetPanelId);
        });
        document.querySelectorAll('.subtab-panel[data-pane-group="' + group + '"]').forEach((p) => {
          p.classList.toggle("tab-hidden", p.id !== targetPanelId);
        });
      }

      document.querySelectorAll(".pane-tab-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          activatePaneTab(btn.getAttribute("data-pane-group"), btn.getAttribute("data-target-panel"));
        });
      });

      const themeBtn = document.getElementById("btn-theme-toggle");
      if (themeBtn) {
        const savedTheme = localStorage.getItem("learningtool_theme") || "light";
        document.documentElement.setAttribute("data-theme", savedTheme);
        themeBtn.textContent = savedTheme === "dark" ? "☀️ Light Mode" : "🌙 Dark Mode";
        themeBtn.addEventListener("click", () => {
          const cur = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
          document.documentElement.setAttribute("data-theme", cur);
          localStorage.setItem("learningtool_theme", cur);
          themeBtn.textContent = cur === "dark" ? "☀️ Light Mode" : "🌙 Dark Mode";
        });
      }

      document.querySelectorAll(".source-filter-pill").forEach((pill) => {
        pill.addEventListener("click", () => {
          const filterVal = pill.getAttribute("data-filter-source") || "ALL";
          document.querySelectorAll(".source-filter-pill").forEach((p) => p.classList.remove("active"));
          pill.classList.add("active");
          document.querySelectorAll(".source-chunk-card").forEach((card) => {
            const strongEl = card.querySelector(".chunk-header strong");
            const title = strongEl ? strongEl.textContent : "";
            card.style.display = filterVal === "ALL" || title === filterVal ? "" : "none";
          });
        });
      });

      function scrollToSourceChunk(chunkId) {
        if (document.body.classList.contains("right-collapsed")) {
          document.body.classList.remove("right-collapsed");
          if (btnToggleRight) {
            btnToggleRight.textContent = "📖 Hide Reader";
            btnToggleRight.classList.remove("active-pane-toggle");
          }
        }
        activatePaneTab("right", "right-panel-sources");
        document.querySelectorAll(".source-filter-pill").forEach((p, idx) => {
          p.classList.toggle("active", idx === 0);
        });
        document.querySelectorAll(".source-chunk-card").forEach((el) => {
          el.style.display = "";
          el.classList.remove("active-anchor-highlight");
        });
        const target = document.getElementById("chunk-" + chunkId);
        if (target) {
          target.classList.add("active-anchor-highlight");
          target.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }

      function selectTopicInTutor(cid, capId, critId, subcheckResults) {
        const conceptObj = currentVm && currentVm.concepts
          ? currentVm.concepts.find((c) => c.id === cid)
          : null;
        const resolvedCritId = critId || (conceptObj && conceptObj.criterion ? conceptObj.criterion.id : "CRIT-BRANCH-ISOLATION");

        document.getElementById("input-concept-id").value = cid;
        document.getElementById("input-capability-id").value = capId || "";
        document.getElementById("input-criterion-id").value = resolvedCritId;
        document.getElementById("target-concept-display").textContent = cid;
        document.getElementById("target-criterion-display").textContent = resolvedCritId;
        document.getElementById("target-capability-display").textContent = capId
          ? "Milestone: " + capId
          : "Concept Exercise";

        if (conceptObj) {
          const titleEl = document.getElementById("active-topic-title");
          if (titleEl) titleEl.textContent = conceptObj.canonicalName;
          const promptEl = document.getElementById("integration-stage1-prompt");
          if (promptEl && !capId) {
            promptEl.textContent = conceptObj.criterion
              ? conceptObj.criterion.criterionStatement
              : conceptObj.description;
          }
          const checklistEl = document.getElementById("active-rubric-checklist");
          if (checklistEl && conceptObj.criterion && conceptObj.criterion.binarySubchecks) {
            checklistEl.innerHTML = conceptObj.criterion.binarySubchecks
              .map((sc) => {
                const passed = subcheckResults && subcheckResults[sc] === true;
                return (
                  '<li class="rubric-check-item" data-subcheck="' +
                  esc(sc) +
                  '"><span class="rubric-check-icon">' +
                  (passed ? "✅" : "⬜") +
                  "</span><span>" +
                  esc(formatSubcheck(sc)) +
                  '</span><code class="sr-only">' +
                  esc(sc) +
                  "</code></li>"
                );
              })
              .join("");
          }
        }

        document.querySelectorAll(".concept-card").forEach((card) => {
          card.classList.toggle("active-selected-card", card.getAttribute("data-concept-id") === cid);
        });
      }

      function renderFromWorkspace(vm, latestSubcheckResults) {
        currentVm = vm;
        document.getElementById("route-version-badge").textContent = "Route v" + vm.syllabusRoute.routeVersion;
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

        const nameById = {};
        vm.concepts.forEach((c) => {
          nameById[c.id] = c.canonicalName;
        });

        const prioList = document.getElementById("top-priorities-list");
        prioList.innerHTML = vm.syllabusRoute.topPriorities
          .map(
            (cid, idx) =>
              '<li class="priority-item" data-concept-id="' +
              esc(cid) +
              '"><span class="priority-rank">#' +
              (idx + 1) +
              '</span><span class="priority-name">' +
              esc(nameById[cid] || cid) +
              '</span><code class="subtle-code">' +
              esc(cid) +
              "</code></li>"
          )
          .join("");
        bindPriorityClicks();

        vm.concepts.forEach((con) => {
          const isPrio = vm.syllabusRoute.topPriorities.indexOf(con.id) !== -1;
          const iconEl = document.getElementById("status-icon-" + con.id);
          if (iconEl) {
            iconEl.textContent = computeStatusIcon(
              con.competencyState.currentLevel,
              con.competencyState.prerequisiteAnomalyFlag,
              isPrio
            );
          }
          const badge = document.querySelector('[data-testid="level-' + con.id + '"]');
          if (badge) {
            badge.textContent = formatLevel(con.competencyState.currentLevel);
            badge.className = "level-badge level-" + con.competencyState.currentLevel;
            badge.setAttribute("data-level", con.competencyState.currentLevel);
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

        if (latestSubcheckResults) {
          const activeCid = document.getElementById("input-concept-id").value;
          const activeCapId = document.getElementById("input-capability-id").value;
          const activeCritId = document.getElementById("input-criterion-id").value;
          selectTopicInTutor(activeCid, activeCapId, activeCritId, latestSubcheckResults);
        }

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
        learnerDiv.innerHTML = "<strong>You:</strong> " + esc(utterance);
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
              '">📖 ' +
              esc(c.sourceTitle) +
              " — " +
              esc(c.sectionHeading) +
              "</a>"
          )
          .join("");
        const conflictHtml = turnResult.tutorTurn.surfacedConflictNote
          ? '<div class="conflict-callout">' + esc(turnResult.tutorTurn.surfacedConflictNote) + "</div>"
          : "";

        const friendlyStage = STAGE_NAMES[turnResult.tutorTurn.socraticStage] || turnResult.tutorTurn.socraticStage;
        const friendlyLevel = formatLevel(turnResult.competencyState.currentLevel);

        tutorDiv.innerHTML =
          '<div class="tutor-turn-header"><span class="tutor-coach-badge">Socratic Coach · ' +
          esc(friendlyStage) +
          '</span><span class="turn-meta-subtle">Level: ' +
          esc(friendlyLevel) +
          " (" +
          esc(turnResult.evaluation.observationStatus) +
          " · " +
          esc(turnResult.effectiveAssistanceLevel) +
          ")</span></div>" +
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

      function bindPriorityClicks() {
        document.querySelectorAll(".priority-item").forEach((item) => {
          item.addEventListener("click", () => {
            const cid = item.getAttribute("data-concept-id");
            if (cid) selectTopicInTutor(cid, "", "");
          });
        });
      }
      bindPriorityClicks();

      document.querySelectorAll(".topic-primary-row").forEach((row) => {
        row.addEventListener("click", () => {
          const cid = row.getAttribute("data-select-concept") || "CON-BRANCH-ISOLATION";
          const critId = row.getAttribute("data-select-criterion") || "";
          selectTopicInTutor(cid, "", critId);
        });
      });

      document.querySelectorAll(".btn-select-target").forEach((btn) => {
        btn.addEventListener("click", () => {
          const cid = btn.getAttribute("data-concept-id") || "CON-BRANCH-ISOLATION";
          const capId = btn.getAttribute("data-capability-id") || "";
          const critId = btn.getAttribute("data-criterion-id") || "CRIT-BRANCH-ISOLATION";
          selectTopicInTutor(cid, capId, critId);
        });
      });

      document.querySelectorAll(".btn-preset").forEach((btn) => {
        btn.addEventListener("click", () => {
          const cid = btn.getAttribute("data-concept");
          const critId = btn.getAttribute("data-criterion");
          const capId = btn.getAttribute("data-capability") || "";
          selectTopicInTutor(cid, capId, critId);
          document.getElementById("input-learner-utterance").value = btn.getAttribute("data-utterance");
          document.getElementById("input-is-mcq").checked = btn.getAttribute("data-mcq") === "true";
          document.getElementById("input-confidence").value = btn.getAttribute("data-confidence") || "medium";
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
        renderFromWorkspace(
          data.workspace,
          data.turnResult && data.turnResult.evaluation ? data.turnResult.evaluation.subcheckResults : null
        );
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
          "Diagnostic Mode (No Instant Hints)";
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
        selectTopicInTutor("CON-REMOTE-FORK", "CAP-REMOTE-PR", "CRIT-CAP-REMOTE-PR");
        document.getElementById("active-scope-badge").textContent =
          "Integration Challenge";
        if (data.integrationChallenge) {
          document.getElementById("integration-stage1-prompt").textContent =
            data.integrationChallenge.scenarioPrompt;
        }
        renderFromWorkspace(data.workspace);
      });

      document.getElementById("btn-launch-diagram").addEventListener("click", async () => {
        const drawer = document.getElementById("diagram-drawer");
        if (drawer) {
          drawer.open = !drawer.open;
        }
        const data = await postJson("/api/workspace/start-activity", {
          goalId: currentVm.activeGoal.id,
          activityScope: "interactive_diagram",
          targetCriterionIds: ["CRIT-PULL-REQUESTS"],
        });
        document.getElementById("active-scope-badge").textContent =
          "Interactive Walkthrough (Activity Only)";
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
          activatePaneTab("right", "right-panel-notes");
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
            ' "' + sel.slice(0, 80) + '"';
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
        activatePaneTab("right", "right-panel-notes");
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
