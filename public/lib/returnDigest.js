import { readLastVisit, recordReturnBoundary, bindReturnBoundaryLifecycle, controlledStandingsRow, RETURN_BOUNDARY_SCHEMA_VERSION, ABSENCE_THRESHOLD_MS } from "./returnBoundary.js";
export { returnDigestStorageKey, readLastVisit, writeLastVisit, buildReturnBoundary, recordReturnBoundary, bindReturnBoundaryLifecycle, RETURN_BOUNDARY_SCHEMA_VERSION, ABSENCE_THRESHOLD_MS } from "./returnBoundary.js";

import { api } from "./appState.js";
import { escapeHtml } from "./appCore.js";
import { getUnreadCount } from "./engagementFeatures.js";
import { buildSeasonChapter } from "./seasonChapters.js";
import { franchiseScopeFromDashboard } from "./franchiseScope.js";
import { diffTeamRecord, findTeamStanding, formatTeamRecord, normalizeTeamRecord } from "./teamRecord.js";

function humanizeCheckpoint(value) {
  return String(value ?? "").replace(/[-_]+/g, " ").trim() || "pending";
}

export function buildReturnDigest(dashboard, priorVisit, now = Date.now()) {
  if (!dashboard || !priorVisit) return null;
  const scope = franchiseScopeFromDashboard(dashboard);
  if (priorVisit.scope !== scope) return null;
  const elapsedMs = now - (priorVisit.timestamp || 0);
  const weekAdvanced =
    priorVisit.year != null &&
    (dashboard.currentYear > priorVisit.year ||
      (dashboard.currentYear === priorVisit.year && dashboard.currentWeek > priorVisit.week));

  const team = dashboard.controlledTeam || {};
  const teamKey = team.abbrev || team.teamId || dashboard.controlledTeamId || "";
  const myRow = controlledStandingsRow(dashboard);
  const priorRecord = priorVisit.record || null;
  const currentRecord = myRow ? normalizeTeamRecord(myRow) : null;
  const recordDelta =
    priorRecord && currentRecord
      ? diffTeamRecord(currentRecord, priorRecord)
      : null;
  const seasonChapter = buildSeasonChapter(dashboard);
  const chapterChanged = Boolean(
    priorVisit.chapterId &&
    (priorVisit.chapterId !== seasonChapter?.id ||
      priorVisit.chapterCheckpointStatus !== seasonChapter?.seasonThesis?.checkpointStatus)
  );
  const recordChanged = Boolean(recordDelta && Object.values(recordDelta).some((value) => value !== 0));
  const unreadCount = getUnreadCount();
  const hasAuthoritativeDelta = weekAdvanced || recordChanged || chapterChanged || unreadCount > 0;
  if (!hasAuthoritativeDelta) return null;

  return {
    schemaVersion: RETURN_BOUNDARY_SCHEMA_VERSION,
    kind: "return-session-digest",
    elapsedMs,
    boundaryReason: priorVisit.reason || "unknown",
    boundarySessionId: priorVisit.sessionId || null,
    boundarySequence: Number(priorVisit.sequence || 0) || null,
    weekAdvanced,
    chapterChanged,
    fromWeek: priorVisit.week ?? null,
    fromYear: priorVisit.year ?? null,
    toWeek: dashboard.currentWeek ?? null,
    toYear: dashboard.currentYear ?? null,
    currentRecord,
    recordDelta,
    unreadCount,
    teamName: team.name || teamKey || "Your franchise",
    seasonChapter
  };
}
export function buildReturnChapterAction(digest = {}) {
  const chapter = digest.seasonChapter || null;
  if (!chapter?.targetTab) return null;
  const action = {
    kind: "continue-season-chapter",
    label: `Continue ${chapter.label || "Season Plan"}`,
    targetTab: chapter.targetTab,
    targetId: chapter.targetId || null,
    chapterId: chapter.id || null
  };
  if (chapter.seasonThesis?.thesisId) {
    action.thesisId = chapter.seasonThesis.thesisId;
    action.thesisCheckpoint = chapter.seasonThesis.checkpointId || null;
  }
  return action;
}

export function formatSeasonThesisContinuation(chapter = {}) {
  const thesis = chapter.seasonThesis || null;
  if (!thesis) return "";
  if (!thesis.thesisId) return "Season plan remains unproven; no Opening Contract is on record.";
  return `Season promise (${thesis.identity?.label || "your plan"}): ${humanizeCheckpoint(thesis.checkpointId)} is ${humanizeCheckpoint(thesis.checkpointStatus)}.`;
}

export function formatElapsed(ms) {
  const hours = ms / (60 * 60 * 1000);
  if (hours < 48) return `${Math.round(hours)}h`;
  return `${Math.round(hours / 24)}d`;
}

export async function fetchPendingDecisionSummary() {
  try {
    const data = await api("/api/gm-decision");
    return data?.decisions?.[0] || null;
  } catch {
    return null;
  }
}




export function renderReturnDigest(digest, pendingDecision, { onDismiss, onJumpToInbox, onContinueChapter } = {}) {
  const chapterAction = buildReturnChapterAction(digest);

  const recordLine = digest.recordDelta
    ? `Record is now ${formatTeamRecord(digest.currentRecord, { separator: "-" })} (${["wins", "losses", "ties"].filter((key) => digest.recordDelta[key] !== 0).map((key) => `${digest.recordDelta[key] >= 0 ? "+" : ""}${digest.recordDelta[key]}${key[0].toUpperCase()}`).join(", ")} since your last visit).`
    : digest.currentRecord
      ? `Current record: ${formatTeamRecord(digest.currentRecord, { separator: "-" })}.`
      : "";
  const weekLine = digest.weekAdvanced
    ? `Your saved franchise moved from Year ${digest.fromYear} Week ${digest.fromWeek} to Year ${digest.toYear} Week ${digest.toWeek} since your last visit.`
    : "";
  const inboxLine =
    digest.unreadCount > 0
      ? `${digest.unreadCount} item${digest.unreadCount === 1 ? "" : "s"} waiting in your Priority Inbox.`
      : "Inbox is clear.";
  const decisionLine = pendingDecision ? `A GM decision is waiting: "${pendingDecision.prompt || "a call needs to be made"}".` : "";
  const chapterLine = digest.seasonChapter
    ? `${digest.seasonChapter.label}: ${digest.seasonChapter.title}. ${formatSeasonThesisContinuation(digest.seasonChapter)} Next: ${digest.seasonChapter.nextCall}`
    : "";

  const overlay = document.createElement("div");
  overlay.className = "return-digest-overlay";
  overlay.id = "returnDigestOverlay";
  overlay.setAttribute("role", "status");
  overlay.setAttribute("aria-live", "polite");
  overlay.setAttribute("aria-label", "Welcome back to your franchise");
  overlay.innerHTML = `
    <div class="return-digest-card">
      <div class="return-digest-header">Welcome Back</div>
      <div class="return-digest-sub">Last here ${escapeHtml(formatElapsed(digest.elapsedMs))} ago with the ${escapeHtml(digest.teamName)}.</div>
      <ul class="return-digest-list">
        ${weekLine ? `<li>${escapeHtml(weekLine)}</li>` : ""}
        ${recordLine ? `<li>${escapeHtml(recordLine)}</li>` : ""}
        ${chapterLine ? `<li>${escapeHtml(chapterLine)}</li>` : ""}
        <li>${escapeHtml(inboxLine)}</li>
        ${decisionLine ? `<li class="return-digest-decision">${escapeHtml(decisionLine)}</li>` : ""}
      </ul>
      <div class="return-digest-actions">
        ${chapterAction ? `<button type="button" data-action="continue-chapter">${escapeHtml(chapterAction.label)}</button>` : ""}
        <button type="button" data-action="jump-inbox">Open Priority Inbox</button>
        <button type="button" data-action="dismiss">Jump Back In</button>
      </div>
    </div>
  `;

  const close = () => {
    overlay.remove();
    document.removeEventListener("keydown", escHandler);
    onDismiss?.();
  };
  function escHandler(event) {
    if (event.key === "Escape") close();
  }
  overlay.querySelector('[data-action="dismiss"]')?.addEventListener("click", close);
  overlay.querySelector('[data-action="jump-inbox"]')?.addEventListener("click", () => {
    overlay.remove();
    document.removeEventListener("keydown", escHandler);
    onJumpToInbox?.();
  });
  overlay.querySelector('[data-action="continue-chapter"]')?.addEventListener("click", () => {
    overlay.remove();
    document.removeEventListener("keydown", escHandler);
    onContinueChapter?.(chapterAction);
  });
  document.addEventListener("keydown", escHandler);

  document.body.appendChild(overlay);
  return overlay;
}

export async function maybeShowReturnDigest(dashboard, options = {}) {
  const priorVisit = readLastVisit(dashboard);
  let shown = false;
  if (dashboard) {
    const digest = buildReturnDigest(dashboard, priorVisit);
    if (digest) {
      const pendingDecision = await fetchPendingDecisionSummary();
      renderReturnDigest(digest, pendingDecision, options);
      shown = true;
    }
    recordReturnBoundary(dashboard, { reason: "session-open" });
    bindReturnBoundaryLifecycle(options.getDashboard || (() => dashboard));
  }
  return shown;
}
