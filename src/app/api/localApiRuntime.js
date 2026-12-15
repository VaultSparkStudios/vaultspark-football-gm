import { deriveSessionGmArchetype } from "../../engine/gmArchetype.js";
import { createHybridBrowserSaveStore } from "../../adapters/persistence/hybridSaveStore.js";
import { buildIntegrityStamp, createPersistenceDescriptor, snapshotDownloadFileName, verifyIntegrityStamp } from "../../adapters/persistence/saveStoreShared.js";
import { decodeSnapshot, encodeSnapshot } from "../../adapters/persistence/snapshotCodec.js";
import { retainRewindCheckpoints } from "../../adapters/persistence/rewindRetention.js";
import { getLeagueConfigCatalog, getLeagueConfigSummary, resolveLeagueSettings } from "../../config/leagueSetup.js";
import { createLeagueBase } from "../../domain/teamFactory.js";
import { GameSession, scoutedDraftResult } from "../../runtime/GameSession.js";
import { applyInitialLeagueSetup } from "../../runtime/applyLeagueSetup.js";
import { getChallengeSetupEligibility } from "../../runtime/challengeSetupProvenance.js";
import { RNG } from "../../utils/rng.js";
import { RNGStreams } from "../../utils/rngStreams.js";
import { initGmLegacy, getGmLegacySummary, buildGmReputationProfile, resolveChampionTeamId, firstSeasonTotals } from "../../engine/gmLegacyScore.js";
import { initRivalries, getRivalryContext, getTeamRivalries } from "../../engine/rivalryDNA.js";
import { runLeagueCombine, getCombineSummary } from "../../engine/draftCombine.js";
import {
  startChallenge, advanceChallengeSeason, checkChallengeComplete,
  formatLeaderboardEntry, parseLeaderboard, serializeLeaderboard, rankEntry
} from "../../engine/speedrunChallenge.js";
import { getFanSentiment, fanApprovalLabel } from "../../engine/fanSentiment.js";
import { executeAdvanceWeekTransaction } from "../../runtime/advanceWeekCommand.js";
import { inspectSnapshotCompatibility, migrateSnapshot, snapshotErrorPayload } from "../../runtime/snapshotMigration.js";
import { authorizeCommand } from "../../runtime/franchiseAuthority.js";
import { runCareerCommand } from "../../runtime/careerCommand.js";
import { runDeadlinePractice } from "../../runtime/deadlinePractice.js";
import { runLineupPractice } from "../../runtime/lineupPractice.js";
import { handleArchitectThesisRequest } from "../../runtime/handlers/architectThesisHandler.js";
import { handleTradeOffersRequest } from "../../runtime/handlers/tradeOffersHandler.js";
import { handleFranchiseMomentRequest } from "../../runtime/handlers/franchiseMomentHandler.js";
import { buildPersonaIntel } from "../../engine/rivalGmPersona.js";
import { recordWinPct } from "../../stats/teamRecord.js";
import {
  createLobby, addPlayerToLobby, queueIntent, markPlayerReady,
  lockGate, openGate, applyIntents, recordAdvance, lobbyStatus,
  ADVANCE_GATE_STATUS
} from "../../runtime/multiplayerSession.js";

function jsonResponse(status, payload) {
  return { status, ok: status >= 200 && status < 300, payload };
}

// ── Augmented dashboard state ─────────────────────────────────────────────────
// S62 payload-parity root fix: GameSession.getDashboardState() now owns every
// world-state layer this adapter used to bolt on, so server and static play
// serve the identical dashboard shape. This wrapper survives only as a named
// seam for the runtime's call sites.

function getAugmentedState(session) {
  return session.getDashboardState();
}

// ── Commissioner lobby (persisted via localStorage) ────────────────────────────
let _lobby = null;
const LOBBY_KEY = "vsfgm-commissioner-lobby-v1";

function _persistLobby() {
  try {
    if (_lobby) localStorage.setItem(LOBBY_KEY, JSON.stringify(_lobby));
    else localStorage.removeItem(LOBBY_KEY);
  } catch { /* quota exceeded — lobby still works in-memory */ }
}

function _loadPersistedLobby() {
  try {
    const s = localStorage.getItem(LOBBY_KEY);
    if (s) _lobby = JSON.parse(s);
  } catch { _lobby = null; }
}

_loadPersistedLobby();

// ── Speedrun Challenge (persisted via localStorage) ───────────────────────────
let _speedrunChallenge = null;
const SPEEDRUN_KEY = "vsfgm-speedrun-challenge-v1";
const SPEEDRUN_LB_KEY = "speedrunLeaderboard";

function _persistSpeedrun() {
  try {
    if (_speedrunChallenge) localStorage.setItem(SPEEDRUN_KEY, JSON.stringify(_speedrunChallenge));
    else localStorage.removeItem(SPEEDRUN_KEY);
  } catch { /* quota exceeded — state still works in-memory */ }
}

function _loadPersistedSpeedrun() {
  try {
    const s = localStorage.getItem(SPEEDRUN_KEY);
    if (s) _speedrunChallenge = JSON.parse(s);
  } catch { _speedrunChallenge = null; }
}

_loadPersistedSpeedrun();

// ── Rewind snapshot helpers ───────────────────────────────────────────────────

const REWIND_META_KEY = "vsfgm-rw-index";
const REWIND_STATE_PREFIX = "vsfgm:rw-state:";
let lastRewindStamp = 0;
const rewindWrites = new WeakMap();

/**
 * Read the rewind index.
 *
 * S101 — this used to be `catch { return [] }`. Because the write path is
 * load-then-rewrite, one unparseable read did not merely hide an error: the very
 * next snapshot COMMITTED the empty index, permanently orphaning every existing
 * `vsfgm:rw-state:` payload. The orphans stayed in the quota while `_rwPruneOldest`
 * — which only walks the index — could no longer reach them, so the storage
 * budget shrank with no way back. Absent and unparseable are now different
 * things: an unparseable index is rebuilt from the payloads actually present.
 */
function _rwGetMeta(storage) {
  const raw = storage.getItem(REWIND_META_KEY);
  if (raw == null || raw === "") return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
  } catch {
    // fall through to reconciliation
  }
  return _rwReconcileMeta(storage);
}

/** Rebuild an index from the rewind payloads actually present in storage. */
function _rwReconcileMeta(storage) {
  const ids = [];
  try {
    for (let i = 0; i < Number(storage.length || 0); i += 1) {
      const key = storage.key?.(i);
      if (typeof key === "string" && key.startsWith(REWIND_STATE_PREFIX)) {
        ids.push(key.slice(REWIND_STATE_PREFIX.length));
      }
    }
  } catch {
    return [];
  }
  // `${trigger}-y${year}-w${week}-${Date.now()}` — recover what the id encodes
  // and sort newest-first, matching the order the index is maintained in.
  const recovered = ids.map((id) => {
    const match = /^(.*)-y(\d+)-w(\d+)-(\d+)$/.exec(id);
    const createdAt = match ? Number(match[4]) : 0;
    return {
      id,
      trigger: match ? match[1] : "recovered",
      label: "Recovered snapshot",
      year: match ? Number(match[2]) : null,
      week: match ? Number(match[3]) : null,
      phase: null,
      createdAt: createdAt ? new Date(createdAt).toISOString() : null,
      recovered: true
    };
  });
  recovered.sort((a, b) => String(b.id).localeCompare(String(a.id)));
  try { _rwSetMeta(storage, recovered); } catch { /* index stays in memory */ }
  return recovered;
}

function _rwSetMeta(storage, meta) {
  storage.setItem(REWIND_META_KEY, JSON.stringify(meta));
}

/**
 * Surface a non-fatal rewind failure instead of dropping it. The automatic
 * checkpoints (pre-deadline, season-start, pre-trade) must not fail a player's
 * action, but the advertised "you can always rewind before a trade" guarantee
 * silently stopped holding when they failed, so the reason is recorded.
 */
function _rwNote(metrics, result) {
  if (result?.ok === false) {
    metrics.lastRewindWarning = { at: new Date().toISOString(), error: result.error || "rewind snapshot failed" };
  }
  return result;
}

/**
 * S101 — this wrote `JSON.stringify(session.toSnapshot())` raw while save slots
 * and backups went through `encodeSnapshot`, the 8.5x gzip+base64 codec written
 * for exactly this budget. A measured mid-season rewind payload was 12.13 MB
 * against a 5-10 MB per-origin quota, so in a real browser EVERY rewind write
 * threw QuotaExceededError from week 1 — a shipped, user-visible feature that
 * could not work in the client-only build. `decodeSnapshot` passes plain JSON
 * through unchanged, so rewind points written before this keep loading.
 */
function _rwTakeSnapshot(storage, session, trigger, label) {
  const operation = (rewindWrites.get(storage) || Promise.resolve()).then(() =>
    _rwWriteSnapshot(storage, session, trigger, label));
  const tail = operation.then(() => {}, () => {});
  rewindWrites.set(storage, tail);
  void tail.then(() => { if (rewindWrites.get(storage) === tail) rewindWrites.delete(storage); });
  return operation;
}

async function _rwWriteSnapshot(storage, session, trigger, label) {
  lastRewindStamp = Math.max(Date.now(), lastRewindStamp + 1);
  const id = `${trigger}-y${session.currentYear}-w${session.currentWeek}-${lastRewindStamp}`;
  const entry = {
    id, trigger, label,
    year: session.currentYear,
    week: session.currentWeek,
    phase: session.phase,
    createdAt: new Date().toISOString()
  };
  try {
    // Reclaim inherited over-budget runways before trying to add bytes. Retry
    // quota failures oldest-first, always keeping one existing recovery point.
    let meta = (await retainRewindCheckpoints(storage, _rwGetMeta(storage))).snapshots;
    const encoded = await encodeSnapshot(session.toSnapshot());
    while (true) {
      try {
        if (typeof storage.setItemAsync === "function") await storage.setItemAsync(REWIND_STATE_PREFIX + id, encoded);
        else storage.setItem(REWIND_STATE_PREFIX + id, encoded);
        break;
      } catch (error) {
        if (!(error?.name === "QuotaExceededError" || error?.code === 22 || error?.code === 1014) || meta.length <= 1) throw error;
        meta = (await retainRewindCheckpoints(storage, meta, { maxSlots: meta.length - 1 })).snapshots;
      }
    }
    meta.unshift(entry);
    const retained = await retainRewindCheckpoints(storage, meta, { newestId: id });
    return { ok: true, entry, snapshots: retained.snapshots };
  } catch (e) {
    // An unacknowledged index must not strand a fresh payload outside retention.
    // If cleanup itself fails, keep the payload recoverable by reconciliation.
    try {
      const indexed = JSON.parse(storage.getItem(REWIND_META_KEY) || "[]");
      if (Array.isArray(indexed) && !indexed.some(row => row?.id === id)) {
        if (typeof storage.removeItemAsync === "function") await storage.removeItemAsync(REWIND_STATE_PREFIX + id);
        else storage.removeItem(REWIND_STATE_PREFIX + id);
      }
    } catch { /* The primary failed write remains reported below. */ }
    return { ok: false, error: e?.message || "Snapshot failed (storage quota?)" };
  }
}

function toInt(value) {
  if (value == null || value === "") return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return Math.floor(n);
}

function toNumber(value) {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function toBool(value, fallback = null) {
  if (value == null) return fallback;
  if (typeof value === "boolean") return value;
  if (value === "true" || value === "1" || value === 1) return true;
  if (value === "false" || value === "0" || value === 0) return false;
  return fallback;
}

// ── Session-8 engagement helpers (mirrored from server.js) ───────────────────


function _generateSeasonArcs(sess) {
  try {
    const d = typeof sess.getDashboardState === "function" ? sess.getDashboardState() : {};
    const team = d.controlledTeam || {};
    const standings = d.latestStandings || [];
    const myRow = standings.find((r) => r.team === (team.abbrev || team.id)) || {};
    const winPct = recordWinPct(myRow);
    const arcs = [];
    const qb = (team.roster || []).find((p) => p.position === "QB");
    if (qb) {
      const isRookie = (qb.age || 25) <= 23;
      const isVet = (qb.age || 25) >= 33;
      arcs.push({
        id: "qb-arc", type: "QB_JOURNEY", icon: "🏈",
        title: isRookie ? `Can ${qb.name} handle the pressure?` : isVet ? `Is ${qb.name}'s window closing?` : `Can ${qb.name} take the next step?`,
        status: winPct >= 0.5 ? "on-track" : "at-risk", resolved: null
      });
    }
    arcs.push({
      id: "playoff-arc", type: "PLAYOFF_HUNT", icon: "🏆",
      title: winPct >= 0.6 ? "Can you hold the division lead?" : winPct <= 0.35 ? "Is the season already lost?" : "Can you sneak into the playoffs?",
      status: winPct >= 0.5 ? "on-track" : "at-risk", resolved: null
    });
    const topNeed = (d.rosterNeeds || []).slice().sort((a, b) => a.delta - b.delta)[0];
    if (topNeed) {
      arcs.push({
        id: "roster-arc", type: "ROSTER_QUESTION", icon: "🔧",
        title: `Will your ${topNeed.position} room hold up all season?`,
        status: Math.abs(topNeed.delta) > 2 ? "at-risk" : "on-track", resolved: null
      });
    }
    return arcs;
  } catch {
    return [];
  }
}

function assertFields(body, fields = []) {
  if (!body || typeof body !== "object") return { ok: false, error: "Invalid JSON body." };
  for (const field of fields) {
    if (body[field] == null || body[field] === "") {
      return { ok: false, error: `${field} is required.` };
    }
  }
  return { ok: true };
}

function buildSession({
  seed = Date.now(),
  startYear = new Date().getFullYear(),
  mode = "drive",
  controlledTeamId = "BUF"
} = {}) {
  const rng = new RNG(seed);
  return new GameSession({
    rng,
    rngStreams: new RNGStreams(seed, RNG),
    startYear,
    mode,
    controlledTeamId
  });
}

function sessionFromSnapshot(snapshot, options) {
  return GameSession.fromSnapshot(migrateSnapshot(snapshot, options), (seed) => new RNG(seed));
}

function toSetupTeamIdentity(team) {
  return {
    id: team.id,
    abbrev: team.abbrev || team.id,
    name: team.name,
    city: team.city || null,
    nickname: team.nickname || null,
    conference: team.conference,
    division: team.division
  };
}

/**
 * S109 — the simulation-job scheduler must give the event loop a real turn
 * between batches, not just a macrotask. `setTimeout(fn, 0)` is clamped to
 * >=4 ms after nesting and, worse, does not let pending input run ahead of it
 * in every engine. Preference order in a browser: `scheduler.yield()` (input
 * and rendering get priority), a MessageChannel tick (unclamped macrotask),
 * then `setTimeout`. Node has no rendering to protect, so `setImmediate`.
 */
export function createDefaultJobScheduler() {
  const isNode = typeof process !== "undefined" && Boolean(process.versions?.node);
  if (isNode) {
    return typeof setImmediate === "function" ? (fn) => setImmediate(fn) : (fn) => setTimeout(fn, 0);
  }
  const nativeYield = globalThis.scheduler?.yield;
  if (typeof nativeYield === "function") {
    return (fn) => { globalThis.scheduler.yield().then(fn, fn); };
  }
  if (typeof MessageChannel === "function") {
    const channel = new MessageChannel();
    const queue = [];
    channel.port1.onmessage = () => { const fn = queue.shift(); if (fn) fn(); };
    return (fn) => { queue.push(fn); channel.port2.postMessage(null); };
  }
  return (fn) => setTimeout(fn, 0);
}

export function createLocalApiRuntime({
  storage,
  now = () => Date.now(),
  currentYear = new Date().getFullYear(),
  scheduler = createDefaultJobScheduler()
} = {}) {
  const saveStore = createHybridBrowserSaveStore({
    storage,
    now: () => new Date(now()).toISOString(),
    onDegrade: (reason) => {
      runtimeMetrics.lastPersistenceDegrade = reason;
      console.warn("High-capacity save store fell back to localStorage:", reason);
    }
  });
  const setupBootstrap = createLeagueBase(currentYear);
  const defaultSettings = resolveLeagueSettings();
  const defaultSetupState = {
    phase: "regular-season",
    currentYear,
    currentWeek: 1,
    seasonsSimulated: 0,
    mode: "drive",
    controlledTeamId: "BUF",
    controlledTeamName: null,
    controlledTeamAbbrev: null,
    teams: setupBootstrap.teams.map(toSetupTeamIdentity)
  };
  let session = null;
  const simJobs = new Map();
  // S86 [audit #7] — parity with the Express runtime (src/server.js). The client
  // map previously had no delete and no TTL sweep, so every job record — each
  // holding up to 200 season summaries — lived for the tab's lifetime and was
  // re-serialized on the 8-second poll.
  const SIM_JOB_TTL_MS = 10 * 60 * 1000; // 10 minutes, matching the server
  const runtimeMetrics = {
    startedAt: now(),
    requests: 0,
    routeHits: {},
    routeTiming: {},
    lastAutoBackupWarning: null
  };

  function ensureSession() {
    if (!session) {
      session = buildSession({ startYear: currentYear });
    }
    return session;
  }

  // High-capacity persistence unlocks full-archive drive logs (S70): when the
  // hybrid store is healthy, retention stops sacrificing play-by-play to the
  // localStorage quota. Applied to every session that becomes authoritative.
  function applyPersistenceProfile(activeSession) {
    if (activeSession && typeof saveStore.isHighCapacity === "function" && saveStore.isHighCapacity()) {
      activeSession.updateLeagueSettings({ archivePlayByPlayGames: 272 });
    }
    return activeSession;
  }

  function trackRouteMetric(route, durationMs) {
    runtimeMetrics.routeHits[route] = (runtimeMetrics.routeHits[route] || 0) + 1;
    const timing = runtimeMetrics.routeTiming[route] || { count: 0, totalMs: 0, avgMs: 0 };
    timing.count += 1;
    timing.totalMs += durationMs;
    timing.avgMs = Number((timing.totalMs / timing.count).toFixed(2));
    runtimeMetrics.routeTiming[route] = timing;
  }

  /**
   * Fire-and-forget: callers do not await this, so it must never reject.
   * `ensureSession()` is inside the try for that reason.
   */
  async function writeAutoBackup(reason) {
    try {
      const activeSession = ensureSession();
      // maxBackups is intentionally left to the store's default, which is now
      // both count- and byte-bounded. The old 60 here defeated the cap.
      const saved = await saveStore.saveRollingBackup(activeSession.toSnapshot(), {
        reason,
        year: activeSession.currentYear,
        week: activeSession.currentWeek,
        phase: activeSession.phase
      });
      runtimeMetrics.lastAutoBackupWarning = null;
      return saved;
    } catch (error) {
      runtimeMetrics.lastAutoBackupWarning = error?.message || "Automatic browser backup failed.";
      console.warn("Auto-backup skipped:", runtimeMetrics.lastAutoBackupWarning);
      return null;
    }
  }

  async function openLeagueReplacementError(body) {
    if (body?.preserveOpenLeague !== true) return null;
    if (activeSimulationJob()) return "Wait for simulation to finish before switching franchises.";
    return await writeAutoBackup("before-replacement") ? null : "The open franchise could not be backed up. Free some browser storage before switching franchises.";
  }

  function runSimulationJob(jobId) {
    const job = simJobs.get(jobId);
    if (!job || job.status === "cancelled" || job.status === "completed" || job.status === "failed") return;
    const activeSession = ensureSession();
    job.status = "running";
    const batchSize = Math.min(4, Math.max(1, Math.floor(job.totalSeasons / 25) || 1));
    const started = now();
    try {
      for (let i = 0; i < batchSize && job.completedSeasons < job.totalSeasons; i += 1) {
        const summary = activeSession.simulateOneSeason({ runOffseasonAfter: true, stopOnDismissal: true });
        job.results.push(summary);
        job.completedSeasons += 1;
        // A general manager who was let go chooses the next club before any more seasons run.
        if (activeSession.getGmCareerState?.()?.dismissed === true) job.totalSeasons = job.completedSeasons;
      }
      job.progress = Number(((job.completedSeasons / Math.max(1, job.totalSeasons)) * 100).toFixed(2));
      job.updatedAt = now();
      if (job.completedSeasons >= job.totalSeasons) {
        job.status = "completed";
        writeAutoBackup("job-sim");
        return;
      }
      scheduler(() => runSimulationJob(jobId));
    } catch (error) {
      job.status = "failed";
      job.error = error?.message || "Simulation job failed.";
    } finally {
      trackRouteMetric("background-job-sim", now() - started);
    }
  }

  // S86 [audit #7] — server-parity TTL sweep. Without this the map only grew.
  function pruneSimJobs() {
    if (simJobs.size === 0) return; // nothing to sweep — do not burn a clock read
    const current = now();
    for (const [id, job] of simJobs) {
      const fetched = job.fetchedAt && (current - job.fetchedAt > SIM_JOB_TTL_MS);
      const stale = current - job.createdAt > SIM_JOB_TTL_MS * 3;
      if (fetched || stale) simJobs.delete(id);
    }
  }

  // S86 [audit #7] — simulation jobs drive `simulateOneSeason` against the ONE
  // shared session, so two concurrent jobs advance the same franchise twice
  // while each reports only its own progress as complete. Exclusivity has to be
  // enforced here, at the runtime seam, because the launch control has no
  // single-flight key and the status the poller reads is never set to cancelled.
  function activeSimulationJob() {
    for (const job of simJobs.values()) {
      if (job.status === "queued" || job.status === "running") return job;
    }
    return null;
  }

  // The TTL sweep runs on the REQUEST path (as it does in src/server.js), not
  // inside the factory — the factory must stay a pure allocation so job IDs
  // remain deterministic for a deterministic clock.
  function createSimulationJob(totalSeasons) {
    // One clock read per job: the record is a single point in time, and reading
    // `now()` once keeps job identity stable regardless of how many timestamp
    // fields the record carries.
    const stamp = now();
    const id = `JOB-${stamp}-${simJobs.size + 1}`;
    const job = {
      id,
      status: "queued",
      createdAt: stamp,
      updatedAt: stamp,
      expiresAt: stamp + SIM_JOB_TTL_MS * 3,
      fetchedAt: null,
      totalSeasons,
      completedSeasons: 0,
      progress: 0,
      results: []
    };
    simJobs.set(id, job);
    scheduler(() => runSimulationJob(id));
    return job;
  }

  async function request(path, { method = "GET", body = null } = {}) {
    const started = now();
    runtimeMetrics.requests += 1;
    const url = new URL(path, "http://local");
    const pathname = url.pathname;

    const finish = (response) => {
      trackRouteMetric(pathname, now() - started);
      if (session && pathname !== "/api/deadline-practice") {
        session.trackCounter("api-request");
        session.trackTiming(`api:${pathname}`, now() - started);
      }
      return response;
    };

    try {
      if (method === "GET" && pathname === "/api/setup/init") {
        const setupStarted = now();
        const activeSession = session;
        const setup = activeSession ? activeSession.getSetupState() : defaultSetupState;
        const setupStateMs = now() - setupStarted;
        const includeSaves = toBool(url.searchParams.get("includeSaves"), true);
        const includeBackups = toBool(url.searchParams.get("includeBackups"), false);
        const savesStarted = now();
        const saves = includeSaves ? saveStore.listSaveSlots() : [];
        const savesMs = includeSaves ? now() - savesStarted : 0;
        const backupsStarted = now();
        const backups = includeBackups ? saveStore.listBackupSlots() : [];
        const backupsMs = includeBackups ? now() - backupsStarted : 0;
        return finish(
          jsonResponse(200, {
            ok: true,
            currentYear,
            saves,
            savesDeferred: !includeSaves,
            backups,
            backupsDeferred: !includeBackups,
            activeLeague: activeSession
              ? {
                  phase: setup.phase,
                  currentYear: setup.currentYear,
                  currentWeek: setup.currentWeek,
                  seasonsSimulated: setup.seasonsSimulated,
                  mode: setup.mode,
                  controlledTeamId: setup.controlledTeamId,
                  controlledTeamName: setup.controlledTeamName,
                  controlledTeamAbbrev: setup.controlledTeamAbbrev,
                  configSummary: getLeagueConfigSummary(activeSession.getLeagueSettings())
                }
              : null,
            teams: setup.teams,
            settings: activeSession ? activeSession.getLeagueSettings() : defaultSettings,
            configCatalog: getLeagueConfigCatalog(),
            diagnostics: {
              setup: {
                runtime: "browser",
                bootstrapMode: activeSession ? "active-session" : "catalog-only",
                setupStateMs,
                savesMs,
                backupsMs,
                totalMs: now() - setupStarted,
                savesDeferred: !includeSaves,
                backupsDeferred: !includeBackups
              }
            }
          })
        );
      }

      if (method === "GET" && pathname === "/api/deadline-practice") {
        const practice = url.searchParams.get("case") === "lineup-v1" ? runLineupPractice : runDeadlinePractice;
        const result = practice(buildSession);
        return finish(jsonResponse(result.ok ? 200 : 409, result));
      }
      if (method === "POST" && pathname === "/api/deadline-practice") {
        const practice = url.searchParams.get("case") === "lineup-v1" ? runLineupPractice : runDeadlinePractice;
        const result = practice(buildSession, body?.choice ?? "");
        return finish(jsonResponse(result.ok ? 200 : 400, result));
      }

      ensureSession();

      // ── Franchise authority boundary (S63) ────────────────────────────────
      // One seam, checked before any mutating route body is acted on, shared
      // verbatim with src/server.js so the two adapters cannot drift.
      if (method === "POST") {
        const authorityDenial = authorizeCommand({ session, route: pathname, body, lobby: _lobby });
        if (authorityDenial) {
          return finish(jsonResponse(authorityDenial.status, authorityDenial.payload));
        }
      }

      if (method === "GET" && pathname === "/api/state") {
        return finish(jsonResponse(200, getAugmentedState(session)));
      }

      if (method === "POST" && pathname === "/api/onboarding/start-scenario") {
        const result = session.applyStartScenario(body);
        const status = result.ok
          ? 200
          : (result.reasonCode === "START_SCENARIO_ALREADY_APPLIED" ? 409 : 400);
        return finish(jsonResponse(status, {
          ...result,
          state: getAugmentedState(session)
        }));
      }

      if (method === "POST" && pathname === "/api/new-league") {
        if (body?.pfrPath || body?.realismProfilePath || body?.careerRealismProfilePath) {
          return finish(
            jsonResponse(400, {
              ok: false,
              error: "Client-only mode does not support filesystem PFR or realism profile paths."
            })
          );
        }
        const replacement = buildSession({
          seed: toInt(body?.seed) || now(),
          startYear: toInt(body?.startYear) || currentYear,
          mode: body?.mode === "play" ? "play" : "drive",
          controlledTeamId: body?.controlledTeamId || "BUF"
        });
        replacement.league.settings = resolveLeagueSettings(
          {
            eraProfile: body?.eraProfile || "modern",
            franchiseArchetype: body?.franchiseArchetype || "balanced",
            rulesPreset: body?.rulesPreset || "standard",
            difficultyPreset: body?.difficultyPreset || "standard",
            challengeMode: body?.challengeMode || "open",
            enableOwnerMode: toBool(body?.enableOwnerMode, true),
            enableNarratives: toBool(body?.enableNarratives, true),
            enableCompPicks: toBool(body?.enableCompPicks, true),
            enableChemistry: toBool(body?.enableChemistry, true)
          },
          replacement.getLeagueSettings()
        );
        replacement.league.scouting.weeklyPoints = replacement.league.settings.scoutingWeeklyPoints;
        applyInitialLeagueSetup(replacement, replacement.controlledTeamId);
        const backupError = await openLeagueReplacementError(body);
        if (backupError) return finish(jsonResponse(409, { ok: false, error: backupError }));
        session = applyPersistenceProfile(replacement);
        if (body?.preserveOpenLeague !== true) writeAutoBackup("new-league");
        return finish(jsonResponse(200, { ok: true, state: getAugmentedState(session) }));
      }

      if (method === "POST" && pathname === "/api/control-team") {
        if (!body?.teamId) return finish(jsonResponse(400, { ok: false, error: "teamId is required." }));
        const teamId = session.setControlledTeam(String(body.teamId).toUpperCase());
        return finish(jsonResponse(200, { ok: true, teamId, state: getAugmentedState(session) }));
      }

      // GM career: resign, or take a job the market actually offered. Whether
      // the command is allowed was already decided at the authority boundary.
      if (method === "POST" && pathname === "/api/career") {
        const result = runCareerCommand(session, body);
        if (result.ok) writeAutoBackup("career");
        return finish(jsonResponse(result.ok ? 200 : result.status || 400, { ...result, state: getAugmentedState(session) }));
      }

      if (method === "POST" && pathname === "/api/advance-season") {
        const count = Math.max(1, Math.min(100, toInt(body?.count) || 1));
        const results = session.simulateSeasons(count, { runOffseasonAfterLast: true, stopOnDismissal: true });
        writeAutoBackup("season-sim");
        return finish(jsonResponse(200, { ok: true, count, results, state: getAugmentedState(session) }));
      }

      if (method === "POST" && pathname === "/api/advance-week") {
        const outcome = executeAdvanceWeekTransaction(session, body);
        if (!outcome.ok) return finish(jsonResponse(outcome.status || 400, outcome));
        const { committedSession, ...responseOutcome } = outcome;
        session = committedSession;
        if (responseOutcome.results.some((result) => result.week === 9)) {
          _rwNote(runtimeMetrics, await _rwTakeSnapshot(storage, session, "pre-deadline", "Trade Deadline Checkpoint"));
        }
        if (responseOutcome.commandReceipt.started.phase !== "regular-season" && session.phase === "regular-season") {
          _rwNote(runtimeMetrics, await _rwTakeSnapshot(storage, session, "season-start", `Season ${session.currentYear} Start`));
        }
        writeAutoBackup(responseOutcome.results[responseOutcome.results.length - 1]?.phase === "offseason" ? "offseason-checkpoint" : "week");
        return finish(jsonResponse(200, {
          ...responseOutcome,
          state: getAugmentedState(session)
        }));
      }

      if (method === "GET" && pathname === "/api/injury-salary-claims") {
        const teamId=(url.searchParams.get('team')||session.controlledTeamId).toUpperCase();
        return finish(jsonResponse(200,{ok:true,teamId,claims:session.getInjurySalaryClaims(teamId)}));
      }
      if (method === "POST" && pathname === "/api/injury-salary-claims/offer") {
        const result=session.offerInjurySalaryClaim({...body,teamId:String(body?.teamId||'').toUpperCase()});
        return finish(jsonResponse(result.ok?200:result.status||400,result));
      }
      if (method === "GET" && pathname === "/api/roster") {
        const teamId = (url.searchParams.get("team") || session.controlledTeamId).toUpperCase();
        const position = url.searchParams.get("position");
        const minOverall = toInt(url.searchParams.get("minOverall"));
        const minAge = toInt(url.searchParams.get("minAge"));
        const maxAge = toInt(url.searchParams.get("maxAge"));
        let roster = session.getRoster(teamId, { evaluation: url.searchParams.get("evaluation") === "1", portraits: url.searchParams.get("portraits") === "1" });
        if (position) roster = roster.filter((row) => row.pos === position);
        if (minOverall != null) roster = roster.filter((row) => (row.overall || 0) >= minOverall);
        if (minAge != null) roster = roster.filter((row) => (row.age || 0) >= minAge);
        if (maxAge != null) roster = roster.filter((row) => (row.age || 100) <= maxAge);
        return finish(jsonResponse(200, {
          ok: true,
          teamId,
          roster,
          injuryClaims:session.getInjurySalaryClaims(teamId),
          windowMap: session.getRosterWindowMap(teamId),
          cap: session.getTeamCapSummary(teamId)
        }));
      }

      if (method === "POST" && pathname === "/api/roster/elevation-preview") {
        if (!body?.teamId || !body?.playerId) return finish(jsonResponse(400, { ok: false, error: 'teamId and playerId required.' }));
        const result = session.previewPlayerElevation({ teamId: String(body.teamId).toUpperCase(), playerId: String(body.playerId) });
        return finish(jsonResponse(result.ok ? 200 : result.status || 400, result));
      }

      if (method === "POST" && pathname === "/api/roster/elevation") {
        if (!body?.teamId || !body?.playerId) return finish(jsonResponse(400, { ok: false, error: 'teamId and playerId required.' }));
        const result = session.declarePlayerElevation({ teamId: String(body.teamId).toUpperCase(), playerId: String(body.playerId),
          expectedGameId: body.expectedGameId });
        return finish(jsonResponse(result.ok ? 200 : result.status || 400, { ...result,
          roster: session.getRoster(String(body.teamId).toUpperCase()), state: getAugmentedState(session) }));
      }

      if (method === "POST" && pathname === "/api/roster/designation") {
        if (!body?.teamId || !body?.playerId || !body?.designation) {
          return finish(jsonResponse(400, { ok: false, error: "teamId, playerId, designation required." }));
        }
        const result = session.setPlayerDesignation({
          teamId: String(body.teamId).toUpperCase(),
          playerId: String(body.playerId),
          designation: String(body.designation),
          active: body.active === undefined ? true : body.active,
          beginPractice: body.beginPractice === undefined ? false : body.beginPractice,
          returnEligible: body.returnEligible === undefined ? true : body.returnEligible
        });
        return finish(
          jsonResponse(result.ok ? 200 : 400, {
            ...result,
            roster: session.getRoster(String(body.teamId).toUpperCase()),
            state: getAugmentedState(session)
          })
        );
      }

      if (method === "GET" && pathname === "/api/free-agents") {
        const position = url.searchParams.get("position");
        const limit = toInt(url.searchParams.get("limit")) || 200;
        const minOverall = toInt(url.searchParams.get("minOverall"));
        const minAge = toInt(url.searchParams.get("minAge"));
        const maxAge = toInt(url.searchParams.get("maxAge"));
        return finish(
          jsonResponse(200, {
            ok: true,
            freeAgents: session.getFreeAgents({ position, limit, minOverall, minAge, maxAge })
          })
        );
      }

      if (method === "GET" && pathname === "/api/retired") {
        const position = url.searchParams.get("position");
        const limit = toInt(url.searchParams.get("limit")) || 250;
        const minOverall = toInt(url.searchParams.get("minOverall"));
        const minAge = toInt(url.searchParams.get("minAge"));
        const maxAge = toInt(url.searchParams.get("maxAge"));
        return finish(
          jsonResponse(200, {
            ok: true,
            retired: session.getRetiredPlayers({ position, limit, minOverall, minAge, maxAge })
          })
        );
      }

      if (method === "GET" && pathname === "/api/players/search") {
        const query = url.searchParams.get("q") || "";
        const limit = toInt(url.searchParams.get("limit")) || 20;
        const includeRetired = url.searchParams.get("includeRetired") !== "0";
        return finish(
          jsonResponse(200, {
            ok: true,
            players: session.searchPlayers({ query, limit, includeRetired })
          })
        );
      }

      if (method === "GET" && pathname === "/api/free-agency/market") {
        const teamId = (url.searchParams.get("team") || session.controlledTeamId).toUpperCase();
        const limit = toInt(url.searchParams.get("limit")) || 60;
        return finish(jsonResponse(200, { ok: true, market: session.getFreeAgencyMarket({ teamId, limit }) }));
      }

      if (method === "POST" && pathname === "/api/free-agency/offer") {
        if (!body?.teamId || !body?.playerId) {
          return finish(jsonResponse(400, { ok: false, error: "teamId and playerId required." }));
        }
        const teamId = String(body.teamId).toUpperCase();
        const result = session.submitFreeAgencyOffer({
          teamId,
          playerId: String(body.playerId),
          years: toInt(body.years) || 2,
          salary: body.salary != null ? Number(body.salary) : null
        });
        return finish(
          jsonResponse(result.ok ? 200 : 400, {
            ...result,
            market: session.getFreeAgencyMarket({ teamId }),
            state: getAugmentedState(session)
          })
        );
      }

      if (method === "POST" && pathname === "/api/sign") {
        if (!body?.teamId || !body?.playerId) {
          return finish(jsonResponse(400, { ok: false, error: "teamId and playerId are required." }));
        }
        const result = session.signFreeAgent({
          teamId: String(body.teamId).toUpperCase(),
          playerId: String(body.playerId),
          rosterSlot: body.rosterSlot ?? 'active',
          weeklySalary: body.weeklySalary ?? null
        });
        return finish(
          jsonResponse(result.ok ? 200 : 400, {
            ...result,
            state: getAugmentedState(session),
            roster: session.getRoster(String(body.teamId).toUpperCase())
          })
        );
      }

      if (method === "POST" && pathname === "/api/retirement/override") {
        if (!body?.playerId) return finish(jsonResponse(400, { ok: false, error: "playerId is required." }));
        const result = session.overrideRetirement({
          playerId: String(body.playerId),
          teamId: body.teamId ? String(body.teamId).toUpperCase() : session.controlledTeamId,
          minWinningPct: toNumber(body.minWinningPct),
          forceSign: toBool(body.forceSign, true)
        });
        return finish(
          jsonResponse(result.ok ? 200 : 400, {
            ...result,
            state: getAugmentedState(session),
            retired: session.getRetiredPlayers({ limit: 250 })
          })
        );
      }

      if (method === "POST" && pathname === "/api/release") {
        if (!body?.teamId || !body?.playerId) {
          return finish(jsonResponse(400, { ok: false, error: "teamId and playerId are required." }));
        }
        const result = session.releasePlayer({
          teamId: String(body.teamId).toUpperCase(),
          playerId: String(body.playerId),
          june1: body.june1 === true,
          toWaivers: body.toWaivers !== false
        });
        return finish(
          jsonResponse(result.ok ? 200 : 400, {
            ...result,
            state: getAugmentedState(session),
            roster: session.getRoster(String(body.teamId).toUpperCase())
          })
        );
      }

      if (method === "POST" && pathname === "/api/practice-squad") {
        if (!body?.teamId || !body?.playerId) {
          return finish(jsonResponse(400, { ok: false, error: "teamId and playerId are required." }));
        }
        const result = session.setPracticeSquad({
          teamId: String(body.teamId).toUpperCase(),
          playerId: String(body.playerId),
          moveToPractice: body.moveToPractice !== false
        });
        return finish(
          jsonResponse(result.ok ? 200 : 400, {
            ...result,
            state: getAugmentedState(session),
            roster: session.getRoster(String(body.teamId).toUpperCase())
          })
        );
      }

      if (method === "GET" && pathname === "/api/depth-chart") {
        const teamId = (url.searchParams.get("team") || session.controlledTeamId).toUpperCase();
        return finish(
          jsonResponse(200, {
            ok: true,
            teamId,
            depthChart: session.getDepthChart(teamId),
            snapShare: session.getDepthChartSnapShare(teamId)
          })
        );
      }

      if (method === "POST" && pathname === "/api/depth-chart") {
        if (!body?.teamId || !body?.position || !Array.isArray(body.playerIds)) {
          return finish(jsonResponse(400, { ok: false, error: "teamId, position, playerIds[] required." }));
        }
        const result = session.setDepthChart({
          teamId: String(body.teamId).toUpperCase(),
          position: String(body.position).toUpperCase(),
          playerIds: body.playerIds.map((id) => String(id)),
          recordDecision: true,
          snapShares:
            body.snapShares && typeof body.snapShares === "object" && !Array.isArray(body.snapShares)
              ? Object.fromEntries(
                  Object.entries(body.snapShares).map(([playerId, share]) => [String(playerId), Number(share)])
                )
              : null
        });
        return finish(jsonResponse(result.ok ? 200 : 400, { ...result, state: getAugmentedState(session) }));
      }

      if (method === "POST" && pathname === "/api/waiver-claim") {
        if (!body?.teamId || !body?.playerId) {
          return finish(jsonResponse(400, { ok: false, error: "teamId and playerId required." }));
        }
        const result = session.claimWaiver({
          teamId: String(body.teamId).toUpperCase(),
          playerId: String(body.playerId)
        });
        return finish(jsonResponse(result.ok ? 200 : 400, { ...result, state: getAugmentedState(session) }));
      }

      if (method === "POST" && pathname === "/api/trade") {
        if (!body?.teamA || !body?.teamB) return finish(jsonResponse(400, { ok: false, error: "teamA and teamB required." }));
        _rwNote(runtimeMetrics, await _rwTakeSnapshot(storage, session, "pre-trade", `Before trade ${String(body.teamA).toUpperCase()} ↔ ${String(body.teamB).toUpperCase()}`));
        const result = session.tradePlayers({
          teamA: String(body.teamA).toUpperCase(),
          teamB: String(body.teamB).toUpperCase(),
          teamAPlayerIds: (body.teamAPlayerIds || []).map((id) => String(id)),
          teamBPlayerIds: (body.teamBPlayerIds || []).map((id) => String(id)),
          teamAPickIds: (body.teamAPickIds || []).map((id) => String(id)),
          teamBPickIds: (body.teamBPickIds || []).map((id) => String(id)),
          expectedPlanFingerprint: body.expectedPlanFingerprint
        });
        return finish(jsonResponse(result.ok ? 200 : (result.status || 400), { ...result, state: getAugmentedState(session) }));
      }

      if (method === "POST" && pathname === "/api/trade/evaluate") {
        if (!body?.teamA || !body?.teamB) return finish(jsonResponse(400, { ok: false, error: "teamA and teamB required." }));
        const result = session.evaluateTradePackage({
          teamA: String(body.teamA).toUpperCase(),
          teamB: String(body.teamB).toUpperCase(),
          teamAPlayerIds: (body.teamAPlayerIds || []).map((id) => String(id)),
          teamBPlayerIds: (body.teamBPlayerIds || []).map((id) => String(id)),
          teamAPickIds: (body.teamAPickIds || []).map((id) => String(id)),
          teamBPickIds: (body.teamBPickIds || []).map((id) => String(id))
        });
        return finish(jsonResponse(result.ok ? 200 : 400, result));
      }

      if (method === "GET" && pathname === "/api/picks") {
        const teamId = url.searchParams.get("team");
        const year = toInt(url.searchParams.get("year"));
        return finish(
          jsonResponse(200, {
            ok: true,
            picks: session.getDraftPickAssets(teamId ? String(teamId).toUpperCase() : null, { year })
          })
        );
      }

      if (method === "GET" && pathname === "/api/contracts/expiring") {
        const teamId = (url.searchParams.get("team") || session.controlledTeamId).toUpperCase();
        return finish(jsonResponse(200, { ok: true, teamId, players: session.listExpiringContracts(teamId) }));
      }

      if (method === "GET" && pathname === "/api/contracts/negotiations") {
        const teamId = (url.searchParams.get("team") || session.controlledTeamId).toUpperCase();
        return finish(jsonResponse(200, { ok: true, teamId, targets: session.listNegotiationTargets(teamId) }));
      }

      if (method === "POST" && pathname === "/api/contracts/resign") {
        if (!body?.teamId || !body?.playerId) return finish(jsonResponse(400, { ok: false, error: "teamId and playerId required." }));
        const result = session.resignPlayer({
          teamId: String(body.teamId).toUpperCase(),
          playerId: String(body.playerId),
          years: toInt(body.years) || 3,
          salary: body.salary != null ? Number(body.salary) : null
        });
        return finish(jsonResponse(result.ok ? 200 : 400, { ...result, state: getAugmentedState(session) }));
      }

      if (method === "POST" && pathname === "/api/contracts/restructure") {
        if (!body?.teamId || !body?.playerId) return finish(jsonResponse(400, { ok: false, error: "teamId and playerId required." }));
        const result = session.restructurePlayerContract({
          teamId: String(body.teamId).toUpperCase(),
          playerId: String(body.playerId)
        });
        return finish(jsonResponse(result.ok ? 200 : 400, { ...result, state: getAugmentedState(session) }));
      }

      if (method === "POST" && pathname === "/api/contracts/franchise-tag") {
        if (!body?.teamId || !body?.playerId) return finish(jsonResponse(400, { ok: false, error: "teamId and playerId required." }));
        const result = session.applyFranchiseTagToPlayer({
          teamId: String(body.teamId).toUpperCase(),
          playerId: String(body.playerId),
          salary: body.salary != null ? Number(body.salary) : null
        });
        return finish(jsonResponse(result.ok ? 200 : 400, { ...result, state: getAugmentedState(session) }));
      }

      if (method === "POST" && pathname === "/api/contracts/fifth-year-option") {
        if (!body?.teamId || !body?.playerId) return finish(jsonResponse(400, { ok: false, error: "teamId and playerId required." }));
        const result = session.applyFifthYearOptionToPlayer({
          teamId: String(body.teamId).toUpperCase(),
          playerId: String(body.playerId),
          salary: body.salary != null ? Number(body.salary) : null
        });
        return finish(jsonResponse(result.ok ? 200 : 400, { ...result, state: getAugmentedState(session) }));
      }

      if (method === "POST" && pathname === "/api/contracts/negotiate") {
        if (!body?.teamId || !body?.playerId) return finish(jsonResponse(400, { ok: false, error: "teamId and playerId required." }));
        const result = session.negotiateAndSign({
          teamId: String(body.teamId).toUpperCase(),
          playerId: String(body.playerId),
          years: toInt(body.years),
          salary: body.salary != null ? Number(body.salary) : null
        });
        return finish(jsonResponse(result.ok ? 200 : 400, { ...result, state: getAugmentedState(session) }));
      }

      if (method === "GET" && pathname === "/api/draft") {
        return finish(jsonResponse(200, { ok: true, draft: session.getDraftState() }));
      }

      if (method === "POST" && pathname === "/api/draft/prepare") {
        // S108 — every draft response carries the scout's view, never the truth.
        const draft = scoutedDraftResult(session.prepareDraft({ scoutingOnly: session.phase !== 'offseason' }));
        return finish(jsonResponse(200, { ok: true, draft, state: getAugmentedState(session) }));
      }

      if (method === "POST" && pathname === "/api/draft/cpu") {
        const result = scoutedDraftResult(
          session.runCpuDraft({
            picks: Math.max(1, Math.min(224, toInt(body?.picks) || 224)),
            untilUserPick: body?.untilUserPick !== false
          })
        );
        return finish(jsonResponse(result.ok ? 200 : 400, { ...result, state: getAugmentedState(session) }));
      }

      if (method === "POST" && pathname === "/api/draft/user-pick") {
        if (!body?.playerId) return finish(jsonResponse(400, { ok: false, error: "playerId required." }));
        const result = scoutedDraftResult(session.draftUserPick({ playerId: String(body.playerId) }));
        return finish(jsonResponse(result.ok ? 200 : 400, { ...result, state: getAugmentedState(session) }));
      }

      if (method === "POST" && pathname === "/api/draft/on-clock-trade") {
        if (!body?.offerId || !body?.expectedFingerprint) {
          return finish(jsonResponse(400, { ok: false, error: "offerId and expectedFingerprint required." }));
        }
        const result = session.resolveOnClockTrade({
          offerId: String(body.offerId),
          expectedFingerprint: String(body.expectedFingerprint),
          action: String(body.action || "accept")
        });
        return finish(jsonResponse(result.ok ? 200 : (result.status || 400), { ...result, state: getAugmentedState(session) }));
      }

      if (method === "GET" && pathname === "/api/schedule") {
        const week = toInt(url.searchParams.get("week")) || session.currentWeek;
        return finish(jsonResponse(200, { ok: true, schedule: session.getScheduleWeek(week) }));
      }

      if (method === "GET" && pathname === "/api/boxscores") {
        const teamId = (url.searchParams.get("team") || session.controlledTeamId).toUpperCase();
        const limit = Math.max(1, Math.min(20, toInt(url.searchParams.get("limit")) || 8));
        return finish(jsonResponse(200, { ok: true, games: session.getRecentBoxScores(teamId, limit) }));
      }

      if (method === "GET" && pathname === "/api/boxscore") {
        const gameId = url.searchParams.get("gameId");
        if (!gameId) return finish(jsonResponse(400, { ok: false, error: "gameId is required." }));
        const boxScore = session.getBoxScore(gameId);
        return finish(
          jsonResponse(boxScore ? 200 : 404, boxScore ? { ok: true, boxScore } : { ok: false, error: "Game not found." })
        );
      }

      if (method === "GET" && pathname === "/api/what-if-replay") {
        const teamId = (url.searchParams.get("team") || session.controlledTeamId || "").toUpperCase();
        return finish(jsonResponse(200, { ok: true, replay: session.getWhatIfReplay({ teamId }), seasonLuck: session.getSeasonLuck({ teamId }) }));
      }

      if (method === "GET" && pathname === "/api/calendar") {
        const year = toInt(url.searchParams.get("year")) || session.currentYear;
        return finish(jsonResponse(200, { ok: true, calendar: session.getSeasonCalendar(year) }));
      }

      if (method === "GET" && pathname === "/api/player") {
        const playerId = url.searchParams.get("playerId");
        if (!playerId) return finish(jsonResponse(400, { ok: false, error: "playerId required." }));
        const seasonType = url.searchParams.get("seasonType") || "regular";
        const profile = session.getPlayerProfile(String(playerId), { seasonType });
        if (!profile) return finish(jsonResponse(404, { ok: false, error: "Player not found." }));
        return finish(jsonResponse(200, { ok: true, profile }));
      }

      if (method === "GET" && pathname === "/api/transactions") {
        const team = url.searchParams.get("team");
        const type = url.searchParams.get("type");
        const year = toInt(url.searchParams.get("year"));
        const limit = Math.max(1, Math.min(2000, toInt(url.searchParams.get("limit")) || 250));
        const transactions = session.getTransactionLog({ limit, team: team || null, type: type || null, year });
        return finish(
          jsonResponse(200, {
            ok: true,
            transactions,
            ...(url.searchParams.get("includePickOutcomes") === "1" ? { pickOutcomes: session.getTradedPickOutcomes(transactions) } : {})
          })
        );
      }

      if (method === "GET" && pathname === "/api/decision-archive") {
        return finish(jsonResponse(200, { ok: true, ...session.getDecisionArchiveData(toInt(url.searchParams.get("year"))) }));
      }

      if (method === "GET" && pathname === "/api/scouting") {
        const teamId = (url.searchParams.get("team") || session.controlledTeamId).toUpperCase();
        const limit = Math.max(10, Math.min(300, toInt(url.searchParams.get("limit")) || 120));
        return finish(jsonResponse(200, { ok: true, scouting: session.getScoutingBoard({ teamId, limit }) }));
      }

      if (method === "POST" && pathname === "/api/scouting/allocate") {
        if (!body?.playerId) return finish(jsonResponse(400, { ok: false, error: "playerId required." }));
        const result = session.allocateScoutingPoints({
          teamId: String(body.teamId || session.controlledTeamId).toUpperCase(),
          playerId: String(body.playerId),
          points: toInt(body.points) || 10
        });
        return finish(jsonResponse(result.ok ? 200 : 400, { ...result, state: getAugmentedState(session) }));
      }

      if (method === "POST" && pathname === "/api/scouting/lock-board") {
        if (!Array.isArray(body?.playerIds)) return finish(jsonResponse(400, { ok: false, error: "playerIds[] required." }));
        const result = session.lockDraftBoard({
          teamId: String(body.teamId || session.controlledTeamId).toUpperCase(),
          playerIds: body.playerIds.map((id) => String(id))
        });
        return finish(jsonResponse(result.ok ? 200 : 400, { ...result, state: getAugmentedState(session) }));
      }

      if (method === "GET" && pathname === "/api/tables/player-season") {
        const category = url.searchParams.get("category") || "passing";
        const year = toInt(url.searchParams.get("year"));
        const position = url.searchParams.get("position");
        const team = url.searchParams.get("team");
        const seasonType = url.searchParams.get("seasonType") || "regular";
        const rows = session.getTables({ table: "playerSeason", category, filters: { year, position, team, seasonType } });
        return finish(jsonResponse(200, { ok: true, category, rows }));
      }

      if (method === "GET" && pathname === "/api/tables/player-career") {
        const category = url.searchParams.get("category") || "passing";
        const position = url.searchParams.get("position");
        const team = url.searchParams.get("team");
        const seasonType = url.searchParams.get("seasonType") || "regular";
        const rows = session.getTables({ table: "playerCareer", category, filters: { position, team, seasonType } });
        return finish(jsonResponse(200, { ok: true, category, rows }));
      }

      if (method === "GET" && pathname === "/api/tables/team-season") {
        const year = toInt(url.searchParams.get("year"));
        const team = url.searchParams.get("team");
        const conference = url.searchParams.get("conference");
        const division = url.searchParams.get("division");
        const rows = session.getTables({ table: "teamSeason", filters: { year, team, conference, division } });
        return finish(jsonResponse(200, { ok: true, rows }));
      }

      if (method === "GET" && pathname === "/api/qa/season") {
        const year = toInt(url.searchParams.get("year")) || session.currentYear;
        return finish(jsonResponse(200, { ok: true, report: session.getQaReport(year) }));
      }

      if (method === "GET" && pathname === "/api/history/team") {
        const teamId = (url.searchParams.get("team") || session.controlledTeamId).toUpperCase();
        return finish(jsonResponse(200, { ok: true, history: session.getTeamHistory(teamId) }));
      }

      if (method === "GET" && pathname === "/api/history/player") {
        const playerId = url.searchParams.get("playerId");
        if (!playerId) return finish(jsonResponse(400, { ok: false, error: "playerId required." }));
        const seasonType = url.searchParams.get("seasonType") || "regular";
        const timeline = session.getPlayerTimeline(String(playerId), { seasonType });
        if (!timeline) return finish(jsonResponse(404, { ok: false, error: "Player not found." }));
        return finish(jsonResponse(200, { ok: true, timeline }));
      }

      if (method === "POST" && pathname === "/api/history/retire-jersey") {
        if (!body?.teamId || !body?.playerId) {
          return finish(jsonResponse(400, { ok: false, error: "teamId and playerId are required." }));
        }
        const result = session.retireJerseyNumber({
          teamId: String(body.teamId).toUpperCase(),
          playerId: String(body.playerId)
        });
        return finish(jsonResponse(result.ok ? 200 : 400, result.ok ? { ok: true, result } : result));
      }

      if (method === "GET" && pathname === "/api/news") {
        const year = toInt(url.searchParams.get("year"));
        const teamId = url.searchParams.get("team");
        const limit = Math.max(1, Math.min(500, toInt(url.searchParams.get("limit")) || 80));
        return finish(
          jsonResponse(200, {
            ok: true,
            news: session.getNewsFeed({ limit, year, teamId: teamId ? String(teamId).toUpperCase() : null })
          })
        );
      }

      if (method === "GET" && pathname === "/api/events") {
        const limit = Math.max(1, Math.min(3000, toInt(url.searchParams.get("limit")) || 250));
        const year = toInt(url.searchParams.get("year"));
        const type = url.searchParams.get("type");
        return finish(jsonResponse(200, { ok: true, events: session.getEventLog({ limit, year, type: type || null }) }));
      }

      if (method === "GET" && pathname === "/api/warehouse") {
        const year = toInt(url.searchParams.get("year")) || session.currentYear;
        const teamId = url.searchParams.get("team");
        return finish(
          jsonResponse(200, {
            ok: true,
            snapshot: session.getWarehouseSnapshot({ year, teamId: teamId ? String(teamId).toUpperCase() : null })
          })
        );
      }

      if (method === "GET" && pathname === "/api/compare/players") {
        const ids = (url.searchParams.get("ids") || "")
          .split(",")
          .map((value) => value.trim())
          .filter(Boolean)
          .slice(0, 8);
        const players = ids
          .map((id) => session.getPlayerProfile(id))
          .filter(Boolean)
          .map((profile) => profile.player);
        return finish(jsonResponse(200, { ok: true, players }));
      }

      if (method === "GET" && pathname === "/api/analytics") {
        const year = toInt(url.searchParams.get("year")) || session.currentYear;
        const teamId = url.searchParams.get("team");
        return finish(
          jsonResponse(200, {
            ok: true,
            analytics: session.getLeagueAnalytics({ year, teamId: teamId ? String(teamId).toUpperCase() : null })
          })
        );
      }

      if (method === "GET" && pathname === "/api/settings") {
        return finish(jsonResponse(200, { ok: true, settings: session.getLeagueSettings() }));
      }

      if (method === "POST" && pathname === "/api/settings") {
        const settings = session.updateLeagueSettings(body || {});
        return finish(jsonResponse(200, { ok: true, settings, state: getAugmentedState(session) }));
      }

      if (method === "GET" && pathname === "/api/staff") {
        const teamId = (url.searchParams.get("team") || session.controlledTeamId).toUpperCase();
        const staff = session.getStaff(teamId);
        if (!staff) return finish(jsonResponse(404, { ok: false, error: "Team not found." }));
        return finish(jsonResponse(200, { ok: true, staff }));
      }

      if (method === "POST" && pathname === "/api/staff") {
        if (!body?.teamId || !body?.role) return finish(jsonResponse(400, { ok: false, error: "teamId and role required." }));
        const result = session.updateStaff({
          teamId: String(body.teamId).toUpperCase(),
          role: String(body.role),
          name: body.name || null,
          playcalling: body.playcalling,
          development: body.development,
          discipline: body.discipline,
          yearsRemaining: body.yearsRemaining
        });
        return finish(jsonResponse(result.ok ? 200 : 400, { ...result, state: getAugmentedState(session) }));
      }

      if (method === "GET" && pathname === "/api/owner") {
        const teamId = (url.searchParams.get("team") || session.controlledTeamId).toUpperCase();
        const owner = session.getOwnerState(teamId);
        if (!owner) return finish(jsonResponse(404, { ok: false, error: "Team not found." }));
        return finish(jsonResponse(200, { ok: true, owner }));
      }

      if (method === "POST" && pathname === "/api/owner") {
        const check = assertFields(body, ["teamId"]);
        if (!check.ok) return finish(jsonResponse(400, { ok: false, error: check.error }));
        const result = session.updateOwnerState({
          teamId: String(body.teamId).toUpperCase(),
          ticketPrice: toNumber(body.ticketPrice),
          staffBudget: toNumber(body.staffBudget),
          training: toNumber(body.training),
          rehab: toNumber(body.rehab),
          analytics: toNumber(body.analytics)
        });
        return finish(jsonResponse(result.ok ? 200 : 400, { ...result, state: getAugmentedState(session) }));
      }

      if (method === "POST" && pathname === "/api/situational-calls") {
        const result = session.setSituationalCalls({
          teamId: String(body?.teamId || session.controlledTeamId || "").toUpperCase(),
          fourthDown: body?.fourthDown == null ? null : String(body.fourthDown),
          twoMinute: body?.twoMinute == null ? null : String(body.twoMinute)
        });
        return finish(jsonResponse(result.ok ? 200 : 400, { ...result, state: getAugmentedState(session) }));
      }

      if (method === "GET" && pathname === "/api/facilities") {
        const teamId = (url.searchParams.get("team") || session.controlledTeamId).toUpperCase();
        const market = session.getFacilitiesMarket(teamId);
        return finish(jsonResponse(market.ok ? 200 : 404, market));
      }

      if (method === "POST" && pathname === "/api/facilities/invest") {
        const check = assertFields(body, ["teamId", "facility"]);
        if (!check.ok) return finish(jsonResponse(400, { ok: false, error: check.error }));
        const result = session.investInFacility({
          teamId: String(body.teamId).toUpperCase(),
          facility: String(body.facility),
          points: toNumber(body.points) ?? 1
        });
        return finish(jsonResponse(result.ok ? 200 : 400, { ...result, state: getAugmentedState(session) }));
      }

      if (method === "GET" && pathname === "/api/observability") {
        return finish(
          jsonResponse(200, {
            ok: true,
            runtime: session.getObservability(),
            server: {
              ...runtimeMetrics,
              uptimeSeconds: Math.floor((now() - runtimeMetrics.startedAt) / 1000)
            }
          })
        );
      }

      if (method === "GET" && pathname === "/api/system/persistence") {
        const highCapacity = typeof saveStore.isHighCapacity === "function" && saveStore.isHighCapacity();
        return finish(
          jsonResponse(200, {
            ok: true,
            persistence: {
              ...createPersistenceDescriptor(
                highCapacity ? "browser-hybrid" : "browser",
                true,
                highCapacity
                  ? "High-capacity persistence is active: snapshot bytes in IndexedDB, slot metadata and integrity stamps in local storage."
                  : "Browser-backed persistence is active via local storage save slots and rolling backups."
              ),
              highCapacity
            }
          })
        );
      }

      if (method === "GET" && pathname === "/api/offseason/pipeline") {
        return finish(jsonResponse(200, { ok: true, pipeline: session.getOffseasonPipeline() }));
      }

      if (method === "POST" && pathname === "/api/offseason/advance") {
        const pipeline = session.advanceOffseasonPipeline();
        return finish(jsonResponse(200, { ok: true, pipeline, state: getAugmentedState(session) }));
      }

      if (method === "GET" && pathname === "/api/calibration/jobs") {
        const limit = toInt(url.searchParams.get("limit")) || 40;
        return finish(jsonResponse(200, { ok: true, jobs: session.listCalibrationJobs(limit) }));
      }

      if (method === "POST" && pathname === "/api/calibration/jobs") {
        const year = toInt(body?.year) || session.currentYear;
        const samples = toInt(body?.samples) || 20;
        const label = body?.label ? String(body.label) : "manual";
        return finish(jsonResponse(200, { ok: true, job: session.runAutoCalibrationJob({ year, samples, label }) }));
      }

      if (method === "GET" && pathname === "/api/jobs/simulate") {
        const id = url.searchParams.get("id");
        if (!id) return finish(jsonResponse(200, { ok: true, jobs: [...simJobs.values()].slice().sort((a, b) => b.createdAt - a.createdAt).slice(0, 30) }));
        const job = simJobs.get(String(id));
        if (!job) return finish(jsonResponse(404, { ok: false, error: "Job not found." }));
        // S86 [audit #7] — stamp the read so a finished, collected job becomes
        // eligible for the TTL sweep, exactly as the server runtime does.
        if (job.status === "completed" || job.status === "failed") job.fetchedAt = now();
        return finish(jsonResponse(200, { ok: true, job }));
      }

      if (method === "POST" && pathname === "/api/jobs/simulate") {
        const seasons = Math.max(1, Math.min(200, toInt(body?.seasons) || 10));
        pruneSimJobs();
        // S86 [audit #7] — reject rather than silently double-advance the save.
        const running = activeSimulationJob();
        if (running) {
          return finish(jsonResponse(409, {
            ok: false,
            reasonCode: "SIM_JOB_ALREADY_RUNNING",
            error: "A simulation job is already running.",
            job: running
          }));
        }
        return finish(jsonResponse(202, { ok: true, job: createSimulationJob(seasons) }));
      }

      if (method === "GET" && pathname === "/api/records") {
        return finish(jsonResponse(200, { ok: true, records: session.statBook.getRecords() }));
      }

      if (method === "GET" && pathname === "/api/champions") {
        return finish(jsonResponse(200, { ok: true, champions: session.league.champions }));
      }

      if (method === "GET" && pathname === "/api/calibration") {
        return finish(jsonResponse(200, { ok: true, profile: session.realismProfile, latestReport: session.lastCalibrationReport }));
      }

      if (method === "GET" && pathname === "/api/realism/verify") {
        const seasons = toInt(url.searchParams.get("seasons")) || 12;
        return finish(jsonResponse(200, { ok: true, report: session.runRealismVerification({ seasons }) }));
      }

      if (method === "GET" && pathname === "/api/saves") {
        return finish(jsonResponse(200, { ok: true, slots: saveStore.listSaveSlots() }));
      }

      if (method === "GET" && pathname === "/api/snapshot/export") {
        const snapshot = session.toSnapshot();
        return finish(
          jsonResponse(200, {
            ok: true,
            snapshot,
            fileName: snapshotDownloadFileName(snapshot)
          })
        );
      }

      if (method === "POST" && pathname === "/api/snapshot/import") {
        if (!body?.snapshot || typeof body.snapshot !== "object") {
          return finish(jsonResponse(400, { ok: false, error: "snapshot object is required." }));
        }
        let replacement;
        try {
          replacement = sessionFromSnapshot(body.snapshot);
        } catch (error) {
          return finish(jsonResponse(error.status || 400, snapshotErrorPayload(error)));
        }
        if (body.beforeTransfer === true) {
          if (activeSimulationJob()) return finish(jsonResponse(409, { ok: false, error: "Wait for simulation to finish, then retry receiving this league." }));
          // Keep the league as it stands at replacement, including decisions
          // made while the encrypted copy was arriving. The incoming league
          // must not immediately evict this restore point from rolling storage.
          if (!await writeAutoBackup("before-transfer")) {
            return finish(jsonResponse(409, { ok: false, error: "The open league could not be backed up. Free some browser storage and retry receiving this league." }));
          }
        }
        session = applyPersistenceProfile(replacement);
        if (body.beforeTransfer !== true) writeAutoBackup("snapshot-import");
        return finish(jsonResponse(200, { ok: true, state: getAugmentedState(session) }));
      }

      if (method === "POST" && pathname === "/api/snapshot/inspect") {
        if (!body?.snapshot || typeof body.snapshot !== "object") {
          return finish(jsonResponse(400, { ok: false, error: "snapshot object is required." }));
        }
        const compatibility = inspectSnapshotCompatibility(body.snapshot);
        return finish(jsonResponse(compatibility.ok ? 200 : compatibility.status || 400, {
          ...compatibility,
          activeLeaguePreserved: true
        }));
      }

      if (method === "GET" && pathname === "/api/backups") {
        return finish(jsonResponse(200, { ok: true, slots: saveStore.listBackupSlots() }));
      }

      if (method === "POST" && pathname === "/api/backups/before-transfer") {
        if (activeSimulationJob()) return finish(jsonResponse(409, { ok: false, error: "Wait for simulation to finish before receiving a league. Your transfer code is still unused." }));
        const saved = await writeAutoBackup("before-transfer");
        return finish(saved
          ? jsonResponse(200, { ok: true, saved })
          : jsonResponse(409, { ok: false, error: "The open league could not be backed up. Your transfer code is still unused. Export a snapshot and free some browser storage before trying again." }));
      }

      if (method === "POST" && pathname === "/api/saves/save") {
        if (!body?.slot) return finish(jsonResponse(400, { ok: false, error: "slot is required." }));
        // Freeze the exact JSON before the adapter's asynchronous queue can run.
        // Recovery binds these stored values, before restore rebuilds derived data.
        const serialized = JSON.stringify(session.toSnapshot());
        const savedSnapshotIntegrity = buildIntegrityStamp(serialized);
        const saved = await saveStore.saveSessionToSlot(String(body.slot), JSON.parse(serialized));
        return finish(jsonResponse(200, { ok: true, saved, savedSnapshotIntegrity, slots: saveStore.listSaveSlots() }));
      }

      if (method === "POST" && pathname === "/api/saves/load") {
        if (!body?.slot) return finish(jsonResponse(400, { ok: false, error: "slot is required." }));
        let snapshot;
        try { snapshot = await saveStore.loadSessionFromSlot(String(body.slot)); }
        catch (error) { return finish(jsonResponse(error.status || 409, snapshotErrorPayload(error))); }
        if (!snapshot) return finish(jsonResponse(404, { ok: false, error: "Save slot not found." }));
        const serialized = JSON.stringify(snapshot);
        if (Object.hasOwn(body, "expectedSavedSnapshotIntegrity") &&
            (!body.expectedSavedSnapshotIntegrity || !verifyIntegrityStamp(serialized, body.expectedSavedSnapshotIntegrity))) {
          return finish(jsonResponse(409, { ok: false, reasonCode: "RECOVERY_REFERENCE_CHANGED", error: "The selected saved checkpoint has changed. Choose the saved franchise explicitly from setup." }));
        }
        const savedSnapshotIntegrity = buildIntegrityStamp(serialized);
        let replacement;
        try { replacement = sessionFromSnapshot(snapshot, { takeOwnership: true }); }
        catch (error) { return finish(jsonResponse(error.status || 400, snapshotErrorPayload(error))); }
        const backupError = await openLeagueReplacementError(body);
        if (backupError) return finish(jsonResponse(409, { ok: false, error: backupError }));
        session = applyPersistenceProfile(replacement);
        return finish(jsonResponse(200, { ok: true, savedSnapshotIntegrity, state: getAugmentedState(session), slots: saveStore.listSaveSlots() }));
      }

      if (method === "POST" && pathname === "/api/backups/load") {
        if (!body?.slot) return finish(jsonResponse(400, { ok: false, error: "slot is required." }));
        let snapshot;
        try { snapshot = await saveStore.loadSessionFromSlot(String(body.slot)); }
        catch (error) { return finish(jsonResponse(error.status || 409, snapshotErrorPayload(error))); }
        if (!snapshot) return finish(jsonResponse(404, { ok: false, error: "Backup slot not found." }));
        const serialized = JSON.stringify(snapshot);
        if (Object.hasOwn(body, "expectedSavedSnapshotIntegrity") &&
            (!body.expectedSavedSnapshotIntegrity || !verifyIntegrityStamp(serialized, body.expectedSavedSnapshotIntegrity))) {
          return finish(jsonResponse(409, { ok: false, reasonCode: "RECOVERY_REFERENCE_CHANGED", error: "The selected saved checkpoint has changed. Choose the saved franchise explicitly from setup." }));
        }
        const savedSnapshotIntegrity = buildIntegrityStamp(serialized);
        let replacement;
        try { replacement = sessionFromSnapshot(snapshot, { takeOwnership: true }); }
        catch (error) { return finish(jsonResponse(error.status || 400, snapshotErrorPayload(error))); }
        const backupError = await openLeagueReplacementError(body);
        if (backupError) return finish(jsonResponse(409, { ok: false, error: backupError }));
        session = applyPersistenceProfile(replacement);
        return finish(jsonResponse(200, { ok: true, savedSnapshotIntegrity, state: getAugmentedState(session), slots: saveStore.listBackupSlots() }));
      }

      if (method === "POST" && pathname === "/api/saves/delete") {
        if (!body?.slot) return finish(jsonResponse(400, { ok: false, error: "slot is required." }));
        const deleted = await saveStore.deleteSaveSlot(String(body.slot));
        return finish(jsonResponse(200, { ok: true, deleted, slots: saveStore.listSaveSlots() }));
      }

      if (method === "POST" && pathname === "/api/backups/delete") {
        if (!body?.slot) return finish(jsonResponse(400, { ok: false, error: "slot is required." }));
        const deleted = await saveStore.deleteSaveSlot(String(body.slot));
        return finish(jsonResponse(200, { ok: true, deleted, slots: saveStore.listBackupSlots() }));
      }

      // ── Rewind routes ───────────────────────────────────────────────────────
      if (method === "GET" && pathname === "/api/rewind") {
        return finish(jsonResponse(200, { ok: true, snapshots: _rwGetMeta(storage) }));
      }

      if (method === "POST" && pathname === "/api/rewind/snapshot") {
        const label = body?.label ? String(body.label) : "Manual snapshot";
        const result = await _rwTakeSnapshot(storage, session, "manual", label);
        return finish(jsonResponse(result.ok ? 200 : 500, result));
      }

      if (method === "POST" && pathname === "/api/rewind/restore") {
        if (!body?.id) return finish(jsonResponse(400, { ok: false, error: "id is required." }));
        const snapshotJson = storage.getItem(REWIND_STATE_PREFIX + String(body.id));
        if (!snapshotJson) return finish(jsonResponse(404, { ok: false, error: "Snapshot not found." }));
        // Auto-backup current state before restoring
        // S101 — this call's result used to be discarded, and `Object.assign(session,
        // restored)` below then replaced the live session anyway, returning 200. The
        // player's "restore an old point to compare" move destroyed the state from a
        // second ago with no recovery entry and no warning. The identical call at
        // /api/rewind/snapshot already checked `result.ok`, so this was inconsistent
        // rather than deliberate. Refuse the restore instead of doing it blind.
        const checkpoint = await _rwTakeSnapshot(storage, session, "pre-restore", `Before restore to ${String(body.id)}`);
        if (!checkpoint.ok) {
          return finish(jsonResponse(409, {
            ok: false,
            reasonCode: "rewind-checkpoint-failed",
            error: `Could not save a recovery point before restoring, so the restore was refused: ${checkpoint.error}`
          }));
        }
        try {
          // Rewind snapshots are persisted payloads like any save, so they go
          // through the same migration seam — this path previously skipped it,
          // which meant an older-schema rewind point restored unmigrated.
          const snapshot = migrateSnapshot(await decodeSnapshot(snapshotJson), { takeOwnership: true });
          const rngFactory = (seed) => new session.rng.constructor(seed);
          const restored = GameSession.fromSnapshot(snapshot, rngFactory);
          // Replace active session internals
          Object.assign(session, restored);
          return finish(jsonResponse(200, { ok: true, state: getAugmentedState(session) }));
        } catch (e) {
          return finish(jsonResponse(500, { ok: false, error: e?.message || "Restore failed." }));
        }
      }

      if (method === "POST" && pathname === "/api/rewind/delete") {
        if (!body?.id) return finish(jsonResponse(400, { ok: false, error: "id is required." }));
        const sid = String(body.id);
        storage.removeItem(REWIND_STATE_PREFIX + sid);
        const meta = _rwGetMeta(storage).filter((e) => e.id !== sid);
        _rwSetMeta(storage, meta);
        return finish(jsonResponse(200, { ok: true, snapshots: meta }));
      }

      // ── GM Legacy routes ────────────────────────────────────────────────────
      if (method === "GET" && pathname === "/api/gm-legacy") {
        const s = ensureSession();
        initGmLegacy(s.league);
        const summary = {
          ...getGmLegacySummary(s.league, s.controlledTeamId),
          reputation: buildGmReputationProfile(s.league.gmLegacy)
        };
        return finish(jsonResponse(200, { ok: true, legacy: summary, raw: s.league.gmLegacy }));
      }

      if (method === "GET" && pathname === "/api/architect-thesis") {
        const s = ensureSession();
        const response = handleArchitectThesisRequest({
          method: "GET",
          session: s,
          projectState: getAugmentedState
        });
        return finish(jsonResponse(response.status, response.body));
      }
      if (method === "POST" && pathname === "/api/architect-thesis") {
        const s = ensureSession();
        const response = handleArchitectThesisRequest({
          method: "POST",
          session: s,
          input: body || {},
          projectState: getAugmentedState
        });
        return finish(jsonResponse(response.status, response.body));
      }

      if (method === "GET" && pathname === "/api/trade-offers") {
        const s = ensureSession();
        const response = handleTradeOffersRequest({
          method: "GET",
          session: s,
          projectState: getAugmentedState
        });
        return finish(jsonResponse(response.status, response.body));
      }
      if (method === "POST" && pathname === "/api/trade-offers") {
        const s = ensureSession();
        const response = handleTradeOffersRequest({
          method: "POST",
          session: s,
          input: body || {},
          projectState: getAugmentedState
        });
        return finish(jsonResponse(response.status, response.body));
      }

      // ── Rivalry routes ──────────────────────────────────────────────────────
      if (method === "GET" && pathname === "/api/rivalry") {
        const s = ensureSession();
        const teamA = url.searchParams.get("teamA");
        const teamB = url.searchParams.get("teamB");
        initRivalries(s.league);
        if (teamA && teamB) {
          const ctx = getRivalryContext(s.league, teamA, teamB);
          return finish(jsonResponse(200, { ok: true, rivalry: ctx }));
        }
        const teamId = teamA || s.controlledTeamId;
        const rivalries = getTeamRivalries(s.league, teamId);
        return finish(jsonResponse(200, { ok: true, rivalries }));
      }

      // ── Draft Combine routes ────────────────────────────────────────────────
      if (method === "POST" && pathname === "/api/combine/run") {
        const s = ensureSession();
        const draftClass = s.league?.pendingDraft?.available || s.league?.draftClass || [];
        if (!draftClass.length) return finish(jsonResponse(400, { ok: false, error: "No draft class available." }));
        const rng = s.rng || new RNG(Date.now());
        const results = runLeagueCombine(draftClass, rng);
        s.league.combineResults = results;
        return finish(jsonResponse(200, { ok: true, results, count: results.length }));
      }

      if (method === "GET" && pathname === "/api/combine/results") {
        const s = ensureSession();
        const draftClass = s.league?.pendingDraft?.available || s.league?.draftClass || [];
        const boardIds = s.controlledTeamId
          ? s.ensureScoutingTeamState(s.controlledTeamId).board || []
          : [];
        const summary = getCombineSummary(draftClass, boardIds);
        return finish(jsonResponse(200, { ok: true, summary, hasResults: summary.length > 0 }));
      }

      // ── Commissioner / Multiplayer routes ───────────────────────────────────
      if (method === "POST" && pathname === "/api/commissioner/create") {
        const s = ensureSession();
        const { leagueName, maxPlayers } = body || {};
        const commissionerId = body?.commissionerId || body?.userId || body?.gmId;
        const controlledTeamId = body?.controlledTeamId || body?.teamId || s.controlledTeamId;
        if (!commissionerId) return finish(jsonResponse(400, { ok: false, error: "commissionerId required." }));
        _lobby = createLobby({
          leagueId:      `lobby-${now()}`,
          commissionerId,
          leagueName:    leagueName || "VaultSpark League",
          maxPlayers:    Number(maxPlayers) || 4
        });
        // Commissioner auto-joins with controlled team
        addPlayerToLobby(_lobby, {
          userId:          commissionerId,
          displayName:     commissionerId,
          controlledTeamId
        });
        s.setCommissionerLobbyActive(true);
        _persistLobby();
        return finish(jsonResponse(200, { ok: true, lobby: lobbyStatus(_lobby) }));
      }

      if (method === "GET" && pathname === "/api/commissioner/lobby") {
        if (!_lobby) return finish(jsonResponse(404, { ok: false, error: "No active lobby." }));
        return finish(jsonResponse(200, { ok: true, lobby: lobbyStatus(_lobby) }));
      }

      if (method === "POST" && pathname === "/api/commissioner/join") {
        if (!_lobby) return finish(jsonResponse(404, { ok: false, error: "No active lobby." }));
        const userId = body?.userId || body?.gmId;
        const displayName = body?.displayName || userId;
        const controlledTeamId = body?.controlledTeamId || body?.teamId;
        if (!userId || !controlledTeamId) return finish(jsonResponse(400, { ok: false, error: "userId and controlledTeamId required." }));
        try {
          addPlayerToLobby(_lobby, { userId, displayName: displayName || userId, controlledTeamId });
          _persistLobby();
          return finish(jsonResponse(200, { ok: true, lobby: lobbyStatus(_lobby) }));
        } catch (e) {
          return finish(jsonResponse(400, { ok: false, error: e.message }));
        }
      }

      if (method === "POST" && pathname === "/api/commissioner/ready") {
        if (!_lobby) return finish(jsonResponse(404, { ok: false, error: "No active lobby." }));
        const userId = body?.userId || body?.gmId;
        if (!userId) return finish(jsonResponse(400, { ok: false, error: "userId required." }));
        try {
          const allReady = markPlayerReady(_lobby, userId);
          _persistLobby();
          return finish(jsonResponse(200, { ok: true, allReady, lobby: lobbyStatus(_lobby) }));
        } catch (e) {
          return finish(jsonResponse(400, { ok: false, error: e.message }));
        }
      }

      if (method === "POST" && pathname === "/api/commissioner/intent") {
        if (!_lobby) return finish(jsonResponse(404, { ok: false, error: "No active lobby." }));
        const { userId, type, payload: intentPayload } = body || {};
        if (!userId || !type) return finish(jsonResponse(400, { ok: false, error: "userId and type required." }));
        try {
          const intent = queueIntent(_lobby, userId, type, intentPayload || {});
          _persistLobby();
          return finish(jsonResponse(200, { ok: true, intent, lobby: lobbyStatus(_lobby) }));
        } catch (e) {
          return finish(jsonResponse(400, { ok: false, error: e.message }));
        }
      }

      if (method === "POST" && pathname === "/api/commissioner/advance") {
        if (!_lobby) return finish(jsonResponse(404, { ok: false, error: "No active lobby." }));
        if (_lobby.gateStatus === ADVANCE_GATE_STATUS.ADVANCING) {
          return finish(jsonResponse(409, { ok: false, error: "Already advancing." }));
        }
        lockGate(_lobby);
        const s = ensureSession();
        const intentResults = await applyIntents(_lobby, {
          call: async (action, params) => {
            const routeMap = {
              "propose-trade": "/api/trade",
              "sign-free-agent": "/api/sign",
              "release-player": "/api/release",
              "update-depth-chart": "/api/depth-chart",
              "restructure-contract": "/api/contracts/restructure"
            };
            const res = await request(routeMap[action] || `/api/${action}`, { method: "POST", body: params });
            return res.payload;
          }
        });
        const advanceResponse = await request("/api/advance-week", { method: "POST", body: body || {} });
        const committedSession = ensureSession();
        if (advanceResponse.status >= 400 || advanceResponse.payload?.ok === false) {
          openGate(_lobby, committedSession.currentYear, committedSession.currentWeek, committedSession.phase);
          _persistLobby();
          return finish(jsonResponse(advanceResponse.status || 409, {
            ...advanceResponse.payload,
            lobby: lobbyStatus(_lobby)
          }));
        }
        recordAdvance(_lobby, committedSession.currentYear, committedSession.currentWeek, committedSession.phase, intentResults);
        openGate(_lobby, committedSession.currentYear, committedSession.currentWeek, committedSession.phase);
        _persistLobby();
        return finish(jsonResponse(200, {
          ok: true,
          intentResults,
          state: getAugmentedState(committedSession),
          lobby: lobbyStatus(_lobby)
        }));
      }

      if (method === "DELETE" && pathname === "/api/commissioner/lobby") {
        _lobby = null;
        session?.setCommissionerLobbyActive(false);
        _persistLobby();
        return finish(jsonResponse(200, { ok: true }));
      }

      // ── Fan Sentiment ────────────────────────────────────────────────────────
      if (method === "GET" && pathname === "/api/fan-sentiment") {
        const s = ensureSession();
        const teamId = (url.searchParams.get("team") || s.controlledTeamId || "").toUpperCase();
        if (!teamId) return finish(jsonResponse(400, { ok: false, error: "team required." }));
        const fs = getFanSentiment(s.league, teamId);
        return finish(jsonResponse(200, { ok: true, teamId, fanSentiment: { ...fs, label: fanApprovalLabel(fs.approval) } }));
      }

      if (method === "POST" && pathname === "/api/players/body-program") {
        const s = ensureSession();
        const check = assertFields(body, ["teamId", "playerId", "program"]);
        if (!check.ok) return finish(jsonResponse(400, { ok: false, error: check.error }));
        const result = s.setBodyProgram({ teamId: String(body.teamId).toUpperCase(), playerId: String(body.playerId), program: String(body.program) });
        return finish(jsonResponse(result.ok ? 200 : 400, { ...result, state: getAugmentedState(s) }));
      }

      if (method === "POST" && pathname === "/api/injuries/rehab-plan") {
        const s = ensureSession();
        const check = assertFields(body, ["teamId", "playerId", "plan"]);
        if (!check.ok) return finish(jsonResponse(400, { ok: false, error: check.error }));
        const result = s.setRehabPlan({
          teamId: String(body.teamId).toUpperCase(),
          playerId: String(body.playerId),
          plan: String(body.plan)
        });
        return finish(jsonResponse(result.ok ? 200 : 400, { ...result, state: getAugmentedState(s) }));
      }

      // ── Stat Leaders ─────────────────────────────────────────────────────────
      if (method === "GET" && pathname === "/api/stat-leaders") {
        const s = ensureSession();
        const year = toInt(url.searchParams.get("year")) || s.currentYear;
        const passing = s.statBook.getPlayerSeasonTable("passing", { year })
          .sort((a, b) => (b.yds || 0) - (a.yds || 0)).slice(0, 3);
        const rushing = s.statBook.getPlayerSeasonTable("rushing", { year })
          .sort((a, b) => (b.yds || 0) - (a.yds || 0)).slice(0, 3);
        const defense = s.statBook.getPlayerSeasonTable("defense", { year })
          .sort((a, b) => ((b.sacks || 0) + (b.int || 0) * 1.5) - ((a.sacks || 0) + (a.int || 0) * 1.5)).slice(0, 3);
        return finish(jsonResponse(200, { ok: true, year, leaders: { passing, rushing, defense } }));
      }

      // ── Veteran Mentorship ───────────────────────────────────────────────────
      if (method === "GET" && pathname === "/api/mentorship") {
        const s = ensureSession();
        const teamId = (url.searchParams.get("team") || s.controlledTeamId || "").toUpperCase();
        return finish(jsonResponse(200, s.getMentorshipState(teamId)));
      }

      if (method === "POST" && pathname === "/api/mentorship") {
        const s = ensureSession();
        const action = String(body?.action || "");
        const result = action === "assign"
          ? s.assignMentorship(body)
          : action === "clear"
            ? s.clearMentorship(body)
            : { ok: false, status: 400, error: "action must be assign or clear." };
        return finish(jsonResponse(result.ok ? 200 : (result.status || 400), {
          ...result,
          state: result.state || s.getMentorshipState(body?.teamId)
        }));
      }

      // ── Brand Identity (Franchise Brand Builder) ─────────────────────────────
      if (method === "POST" && pathname === "/api/brand-identity") {
        const s = ensureSession();
        const { teamId, customName, customCity, customAbbrev, primaryColor, secondaryColor } = body || {};
        const tid = (teamId || s.controlledTeamId || "").toUpperCase();
        if (!tid) return finish(jsonResponse(400, { ok: false, error: "teamId required." }));
        const team = s.league?.teams?.find((t) => t.id === tid);
        if (!team) return finish(jsonResponse(404, { ok: false, error: `Team ${tid} not found.` }));
        for (const [field, value] of [["primaryColor", primaryColor], ["secondaryColor", secondaryColor]]) {
          if (value && !/^#[0-9a-f]{6}$/i.test(String(value))) {
            return finish(jsonResponse(400, { ok: false, error: field + " must be a six-digit hex color." }));
          }
        }
        if (!team.brandOverride) team.brandOverride = {};
        if (customName)    team.brandOverride.name       = String(customName).slice(0, 30);
        if (customCity)    team.brandOverride.city       = String(customCity).slice(0, 24);
        if (customAbbrev)  team.brandOverride.abbrev     = String(customAbbrev).toUpperCase().slice(0, 3);
        if (primaryColor)  team.brandOverride.primary    = String(primaryColor).slice(0, 7);
        if (secondaryColor) team.brandOverride.secondary = String(secondaryColor).slice(0, 7);
        team.brandOverrideActive = true;
        return finish(jsonResponse(200, { ok: true, teamId: tid, brandOverride: team.brandOverride, state: getAugmentedState(s) }));
      }

      // ── Speedrun Challenge routes ──────────────────────────────────────────
      if (method === "POST" && pathname === "/api/speedrun/start") {
        const s = ensureSession();
        const { teamId } = body || {};
        const tid = teamId || s.controlledTeamId;
        if (!tid) return finish(jsonResponse(400, { ok: false, error: "teamId required." }));
        const settings = {
          startYear: s.currentYear,
          difficulty: s.getLeagueSettings?.()?.difficulty || "normal"
        };
        _speedrunChallenge = startChallenge(tid, settings);
        _persistSpeedrun();
        return finish(jsonResponse(200, { ok: true, challenge: _speedrunChallenge }));
      }

      if (method === "GET" && pathname === "/api/speedrun/status") {
        // leagueMeta powers shareable challenge codes (public/lib/challengeCodes.js)
        const metaSession = session;
        const leagueMeta = metaSession
          ? {
              // The league's own seed. `rng.seed` is the generator's moving
              // state, which stops matching the league after the first draw.
              seed: metaSession.rngStreams?.baseSeed ?? metaSession.rng?.seed ?? null,
              startYear: metaSession.startYear ?? metaSession.currentYear ?? null,
              controlledTeamId: metaSession.controlledTeamId || null,
              franchiseArchetype: metaSession.getLeagueSettings().franchiseArchetype,
              challengeSetup: getChallengeSetupEligibility(metaSession),
              currentYear: metaSession.currentYear ?? null,
              firstSeason: firstSeasonTotals(metaSession.league, metaSession.startYear)
            }
          : null;
        return finish(jsonResponse(200, { ok: true, challenge: _speedrunChallenge, leagueMeta }));
      }

      if (method === "POST" && pathname === "/api/speedrun/check") {
        if (!_speedrunChallenge || !_speedrunChallenge.active) {
          return finish(jsonResponse(200, { ok: true, complete: false, challenge: null }));
        }
        const s = ensureSession();
        // Find the latest champion entry for the current year
        const latestChampion = (s.league.champions || []).slice(-1)[0] || null;
        const championTeamId = resolveChampionTeamId(latestChampion);
        const postseasonResults = championTeamId ? { superBowl: { championTeamId } } : null;
        // Advance the season counter
        _speedrunChallenge = advanceChallengeSeason(_speedrunChallenge);
        const result = checkChallengeComplete(_speedrunChallenge, postseasonResults, s.controlledTeamId);
        if (result.complete) {
          _speedrunChallenge.active = false;
        }
        _persistSpeedrun();
        return finish(jsonResponse(200, { ok: true, ...result, challenge: _speedrunChallenge }));
      }

      if (method === "POST" && pathname === "/api/speedrun/abandon") {
        _speedrunChallenge = null;
        _persistSpeedrun();
        return finish(jsonResponse(200, { ok: true }));
      }

      if (method === "GET" && pathname === "/api/speedrun/leaderboard") {
        const raw = storage.getItem(SPEEDRUN_LB_KEY) || "[]";
        const entries = parseLeaderboard(raw);
        return finish(jsonResponse(200, { ok: true, entries }));
      }

      if (method === "POST" && pathname === "/api/speedrun/submit") {
        const { playerName } = body || {};
        if (!_speedrunChallenge) {
          return finish(jsonResponse(400, { ok: false, error: "No challenge state to submit." }));
        }
        const entry = formatLeaderboardEntry(_speedrunChallenge, playerName);
        const raw = storage.getItem(SPEEDRUN_LB_KEY) || "[]";
        const existing = parseLeaderboard(raw);
        const { rank, entries } = rankEntry(existing, entry);
        storage.setItem(SPEEDRUN_LB_KEY, serializeLeaderboard(entries));
        _speedrunChallenge = null;
        _persistSpeedrun();
        return finish(jsonResponse(200, { ok: true, rank, totalEntries: entries.length, entry }));
      }

      // ── Season Narrative Arcs ────────────────────────────────────────────
      if (method === "GET" && pathname === "/api/season-arcs") {
        return finish(jsonResponse(200, { ok: true, arcs: _generateSeasonArcs(session) }));
      }

      // ── Time Capsule (preseason predictions + receipts) ─────────────────
      if (method === "GET" && pathname === "/api/time-capsule") {
        return finish(
          jsonResponse(200, {
            ok: true,
            capsule: session.league.timeCapsule || null,
            ledger: session.league.timeCapsuleLedger || []
          })
        );
      }

      // ── GM Decision Queue ────────────────────────────────────────────────
      if (method === "GET" && pathname === "/api/gm-decision") {
        return finish(jsonResponse(200, { ok: true, decisions: getAugmentedState(session).gmDecisionQueue || [] }));
      }

      // ── Franchise Records Board ──────────────────────────────────────────
      if (method === "GET" && pathname === "/api/records/franchise") {
        const recTeamId = (url.searchParams.get("team") || session.controlledTeamId || "").toUpperCase();
        return finish(jsonResponse(200, { ok: true, records: session.statBook.getRecords(), teamId: recTeamId }));
      }

      // ── AI Team GM Archetypes ────────────────────────────────────────────
      if (method === "GET" && pathname === "/api/team-archetypes") {
        const scopedTeamId = (url.searchParams.get("team") || "").toUpperCase();
        const teams = scopedTeamId
          ? (session.league.teams || []).filter((t) => t.id === scopedTeamId)
          : (session.league.teams || []);
        const archetypes = teams.map((t) => ({
          teamId: t.id,
          name: [t.city, t.nickname].filter(Boolean).join(" ") || t.name || t.id,
          abbrev: t.abbrev || t.id,
          ovr: t.overallRating || 75,
          archetype: deriveSessionGmArchetype(session, t),
          gm: buildPersonaIntel(session.league, t.id)
        }));
        return finish(jsonResponse(200, { ok: true, archetypes }));
      }

      // ── Franchise Moment ─────────────────────────────────────────────────
      if (method === "GET" && pathname === "/api/franchise-moment") {
        const s = ensureSession();
        const response = handleFranchiseMomentRequest({ session: s, teamId: url.searchParams.get("team") });
        return finish(jsonResponse(response.status, response.body));
      }

      // ── Coaching market — hire people, not numbers (S63) ──────────────────
      if (method === "GET" && pathname === "/api/coaching-market") {
        const s = ensureSession();
        const teamId = (url.searchParams.get("team") || s.controlledTeamId).toUpperCase();
        const role = url.searchParams.get("role") || "headCoach";
        const market = s.getCoachingMarket({ teamId, role });
        return finish(jsonResponse(market.ok ? 200 : 400, market));
      }

      if (method === "POST" && pathname === "/api/coaching-market") {
        const s = ensureSession();
        const check = assertFields(body, ["teamId", "role", "action"]);
        if (!check.ok) return finish(jsonResponse(400, { ok: false, error: check.error }));
        const teamId = String(body.teamId).toUpperCase();
        const role = String(body.role);
        const result =
          String(body.action) === "fire"
            ? s.fireCoach({ teamId, role })
            : s.hireCoach({ teamId, role, candidateId: String(body.candidateId || "") });
        return finish(
          jsonResponse(result.ok ? 200 : 400, {
            ...result,
            market: s.getCoachingMarket({ teamId, role }),
            state: getAugmentedState(s)
          })
        );
      }

      // ── Press room — the GM answers the question (S63) ────────────────────
      if (method === "GET" && pathname === "/api/press-conference") {
        const s = ensureSession();
        const teamId = (url.searchParams.get("team") || s.controlledTeamId).toUpperCase();
        return finish(jsonResponse(200, { ok: true, ...s.getPressRoom(teamId) }));
      }

      if (method === "POST" && pathname === "/api/press-conference") {
        const s = ensureSession();
        const check = assertFields(body, ["teamId", "responseId"]);
        if (!check.ok) return finish(jsonResponse(400, { ok: false, error: check.error }));
        const result = s.answerPressQuestion({
          teamId: String(body.teamId).toUpperCase(),
          responseId: String(body.responseId),
          questionId: body.questionId ? String(body.questionId) : null
        });
        return finish(
          jsonResponse(result.ok ? 200 : result.reasonCode === "press-stale-question" ? 409 : 400, {
            ...result,
            pressRoom: s.getPressRoom(),
            state: getAugmentedState(s)
          })
        );
      }

      return finish(jsonResponse(501, { ok: false, error: `Client-only runtime not implemented for ${method} ${pathname}.` }));
    } catch (error) {
      return finish(jsonResponse(500, { ok: false, error: error?.message || "Internal runtime error." }));
    }
  }

  return {
    request,
    getSession: () => session,
    getSaveStore: () => saveStore,
    getPersistenceDescriptor: () =>
      createPersistenceDescriptor(
        "browser",
        true,
        "Browser-backed persistence is active via local storage save slots and rolling backups."
      ),
    createSimulationJob,
    listSimulationJobs: () => [...simJobs.values()].slice().sort((a, b) => b.createdAt - a.createdAt)
  };
}
