import { browserStorage } from "./browserStorage.js";
import { buildSeasonChapter } from "./seasonChapters.js";
import { franchiseScopeFromDashboard, franchiseStorageKey } from "./franchiseScope.js";
import { findTeamStanding, normalizeTeamRecord } from "./teamRecord.js";

const STORAGE_PREFIX = "franchise-architect-session-boundary:v3";
export const RETURN_BOUNDARY_SCHEMA_VERSION = "1.0";
export const ABSENCE_THRESHOLD_MS = 6 * 60 * 60 * 1000; // 6 hours

export function returnDigestStorageKey(dashboard = {}) {
  return franchiseStorageKey(STORAGE_PREFIX, dashboard);
}

export function readLastVisit(dashboard = {}, storage = browserStorage()) {
  try {
    const raw = storage?.getItem?.(returnDigestStorageKey(dashboard));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function writeLastVisit(dashboard = {}, entry = {}, storage = browserStorage()) {
  try {
    if (typeof storage?.setItem !== "function") return false;
    storage?.setItem?.(returnDigestStorageKey(dashboard), JSON.stringify({
      schemaVersion: RETURN_BOUNDARY_SCHEMA_VERSION,
      ...entry,
      scope: franchiseScopeFromDashboard(dashboard)
    }));
    return true;
  } catch {
    // Optional persistence must not interrupt play.
    return false;
  }
}

export function controlledStandingsRow(dashboard) {
  const team = dashboard?.controlledTeam || {};
  const teamKey = team.abbrev || team.teamId || dashboard?.controlledTeamId || "";
  const standings = dashboard?.latestStandings || [];
  return findTeamStanding(standings, { ...team, id: teamKey });
}

const activeReturnSessions = new Map();
let lifecycleBound = false;

function returnSessionId(dashboard = {}, now = Date.now()) {
  const scope = franchiseScopeFromDashboard(dashboard);
  if (!activeReturnSessions.has(scope)) activeReturnSessions.set(scope, `${scope}:${now}`);
  return activeReturnSessions.get(scope);
}

export function buildReturnBoundary(dashboard = {}, {
  timestamp = Date.now(),
  reason = "session-boundary",
  sessionId = returnSessionId(dashboard, timestamp),
  sequence = 1
} = {}) {
  const row = controlledStandingsRow(dashboard);
  const chapter = buildSeasonChapter(dashboard);
  return {
    schemaVersion: RETURN_BOUNDARY_SCHEMA_VERSION,
    kind: "return-session-boundary",
    timestamp,
    reason,
    sessionId,
    sequence,
    year: dashboard.currentYear ?? null,
    week: dashboard.currentWeek ?? null,
    record: row ? normalizeTeamRecord(row) : null,
    chapterId: chapter?.id || null,
    chapterCheckpointStatus: chapter?.seasonThesis?.checkpointStatus || null
  };
}

export function recordReturnBoundary(dashboard = {}, options = {}, storage = browserStorage()) {
  if (!dashboard) return false;
  const prior = readLastVisit(dashboard, storage);
  const sequence = Math.max(0, Number(prior?.sequence || 0)) + 1;
  return writeLastVisit(dashboard, buildReturnBoundary(dashboard, { ...options, sequence }), storage);
}

export function bindReturnBoundaryLifecycle(getDashboard, windowObject = globalThis.window, storage = browserStorage()) {
  if (lifecycleBound || typeof getDashboard !== "function" || !windowObject?.addEventListener) return false;
  lifecycleBound = true;
  windowObject.addEventListener("pagehide", () => {
    recordReturnBoundary(getDashboard(), { reason: "pagehide" }, storage);
  });
  return true;
}
