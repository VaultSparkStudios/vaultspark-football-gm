import { state, api, TEAM_THEME_MAP } from "./appState.js";
import { applyShellTheme, escapeHtml, fmtMoney, presentActionError, renderPanelError, renderTable, selectedSeasonType, setSimControl, setStatus, shapeStatsRowsForDisplay, showToast, syncTeamSelects, syncTradeBlockScope, teamCode, updateTopMeta } from "./appCore.js";
import { renderBoxScoreTicker, renderCapAlertBanner, renderFanSentimentCard, renderGmLegacyScore, renderInjuryOverlayCard, renderLeaders, renderNewsTicker, renderOverview, renderOwnerUltimatum, renderRosterNeeds, renderSchedule, renderSeasonPreviewPanel, renderStandings, renderStatLeadersStrip, renderWeekResults } from "./tabOverview.js";
import { getLoadedUiIsland, invokeUiIsland, loadUiIsland, preloadUiIslandForTab, uiIslandForTab } from "./uiIslands.js";
import { closeModal, openModal } from "./modalManager.js";
import { buildTacticalMatchupBrief, previewTacticalIdentity } from "./tacticalFilmRoom.js";
import { ingestNewsIntoInbox, renderInboxBadge } from "./engagementFeatures.js";
import { appendSimulationDigest, classifySimulationCheckpoint, formatSimulationDigest, hasPendingSimulationDecision } from "./simulationCheckpoints.js";
import { applyFastSimulationPolicy, policyDigestEvidence } from "./fastSimulationPolicy.js";
import { createAuthorityEpochTracker } from "./authorityEpoch.js";
import { observeBackgroundTask, recordClientDiagnostic, resolveClientDiagnostic } from "./clientDiagnostics.js";
import { maybeMountContextualFeedback } from "./contextualFeedback.js";
import { dashboardAuthorityKey } from "./franchiseScope.js";
import { planRehearsalEvidence } from "./architectPlanRehearsal.js";
import { createTabHydrationAuthority } from "./tabHydration.js";
import { recordReturnBoundary } from "./returnBoundary.js";
import { recordAchievementEvent, renderTrophyRoad } from "./achievements.js";
import { resolveDashboardPredictions } from "./spreadPredictions.js";
import { findTeamStanding, formatTeamRecord, normalizeTeamRecord } from "./teamRecord.js";
import { isSeasonEndTransition } from "./seasonReviewTransition.js";

const hydrationAuthority = createAuthorityEpochTracker();

function beginHydration(scope, key = "") {
  return hydrationAuthority.begin(scope, key);
}

function commitHydration(token, key, callback) {
  const committed = hydrationAuthority.commit(token, key, callback);
  state.hydrationAuthority = hydrationAuthority.snapshot();
  return committed;
}

export function callUiIsland(name, exportName, ...args) {
  const loaded = getLoadedUiIsland(name);
  if (loaded) {
    const handler = loaded[exportName];
    if (typeof handler !== "function") throw new Error("UI island " + name + " does not export " + exportName);
    return handler(...args);
  }
  return observeBackgroundTask(() => invokeUiIsland(name, exportName, ...args), {
    surface: "ui-island",
    operation: name + ":" + exportName,
    authorityKey: dashboardAuthorityKey(state.dashboard),
    retry: () => invokeUiIsland(name, exportName, ...args)
  });
}
async function loadHistoryIsland() {
  const island = await loadUiIsland("history");
  island.renderRecordsAndHistory();
  return island;
}

async function loadSettingsIsland() {
  const island = await loadUiIsland("settings");
  island.renderCommandPalette();
  island.renderRulesTab();
  island.renderRealismVerification();
  island.initGistSyncUI();
  await island.loadRewindHistory();
  if (typeof globalThis._loadSpeedrunStatus === "function") await globalThis._loadSpeedrunStatus();
  return island;
}

async function loadRosterIsland() { return loadUiIsland("roster"); }
async function loadContractsIsland() { return loadUiIsland("contracts"); }
async function loadDraftIsland() { return loadUiIsland("draft"); }
async function loadStatsIsland() {
  const island = await loadUiIsland("stats");
  island.updateStatsControls();
  island.renderCompareSearchResults();
  island.renderComparePlayers();
  return island;
}

export function applyDashboard(newState) {
  const previous = state.dashboard;
  const predictionResolution = resolveDashboardPredictions(newState);
  hydrationAuthority.replaceAuthority(dashboardAuthorityKey(newState));
  state.hydrationAuthority = hydrationAuthority.snapshot();
  state.dashboard = newState;
  syncTradeBlockScope(newState);
  state.leagueSettings = newState.settings || state.leagueSettings;
  state.contractTools = {
    expiring: newState.contractTools?.expiring || [],
    tagEligible: newState.contractTools?.tagEligible || [],
    optionEligible: newState.contractTools?.optionEligible || []
  };
  state.pipeline = newState.offseasonPipeline || state.pipeline;
  state.calibrationJobs = newState.calibrationJobs || state.calibrationJobs;
  state.observability = newState.observability ? { ...(state.observability || {}), runtime: newState.observability } : state.observability;
  state.depthSnapShare = newState.depthChartSnapShare || state.depthSnapShare;
  state.realismVerification = newState.lastRealismVerificationReport || state.realismVerification;
  state.recentBoxScores = newState.recentBoxScores || state.recentBoxScores;
  state.whatIfReplay = newState.whatIfReplay || state.whatIfReplay;

  if (!previous || previous.currentYear !== newState.currentYear) {
    state.scheduleYear = newState.currentYear;
    state.scheduleWeek = newState.currentWeek;
    state.scheduleCache = {};
  } else if (previous.currentWeek !== newState.currentWeek) {
    state.scheduleCache = {};
    if (state.scheduleWeek === previous.currentWeek || !Number.isFinite(state.scheduleWeek)) {
      state.scheduleWeek = newState.currentWeek;
    }
  }

  if (newState.currentWeekSchedule) {
    state.scheduleCache[newState.currentWeekSchedule.week] = newState.currentWeekSchedule;
  }
  if (newState.nextWeekSchedule) {
    state.scheduleCache[newState.nextWeekSchedule.week] = newState.nextWeekSchedule;
  }
  if (!Number.isFinite(state.scheduleWeek)) {
    state.scheduleWeek = newState.currentWeek;
  }

  updateTopMeta();
  syncTeamSelects();
  renderOverview();
  renderRosterNeeds();
  renderLeaders();
  renderSchedule();
  if (predictionResolution.receipts.length) {
    const winnerHits = predictionResolution.receipts.filter((receipt) => receipt.winnerCorrect).length;
    const exactMargins = predictionResolution.receipts.filter((receipt) => receipt.marginBand === "exact").length;
    showToast(
      `Prediction results filed: ${winnerHits}/${predictionResolution.receipts.length} winners` +
      (exactMargins ? ` · ${exactMargins} exact margin${exactMargins === 1 ? "" : "s"}` : "")
    );
  }
  renderStandings();
  renderWeekResults();
  renderBoxScoreTicker();
  state.newsRows = newState.news || state.newsRows;
  state.picks = newState.draftPickAssets || state.picks;








  renderNewsTicker();
  renderSeasonPreviewPanel();
  observeBackgroundTask(renderGmLegacyScore, {
    surface: "overview",
    operation: "gm-legacy",
    authorityKey: dashboardAuthorityKey(newState)
  });
  renderCapAlertBanner();
  renderFanSentimentCard();
  renderInjuryOverlayCard();
  observeBackgroundTask(renderStatLeadersStrip, {
    surface: "overview",
    operation: "stat-leaders",
    authorityKey: dashboardAuthorityKey(newState)
  });
  renderOwnerUltimatum();
  renderTrophyRoad({ dashboard: newState, recentBoxScores: state.recentBoxScores || [] });
  checkSeasonEndReview(previous);
  if (newState.gmCareer?.ui || state.gmCareerUi) observeBackgroundTask(async () => (await import("./gmCareerUi.js")).syncGmCareer(), { surface: "career" });
  if (typeof globalThis._renderSpeedrunPanel === "function") globalThis._renderSpeedrunPanel();

  if (previous && (previous.phase === "postseason" || previous.phase === "regular-season")
    && (newState.phase === "offseason" || newState.phase === "season-awards")) {
    if (typeof globalThis._checkSpeedrunCompletion === "function") {
      observeBackgroundTask(() => globalThis._checkSpeedrunCompletion(), {
        surface: "challenge",
        operation: "speedrun-completion",
        authorityKey: dashboardAuthorityKey(newState)
      });
    }
  }

  const yearInput = document.getElementById("yearFilter");
  if (yearInput && (!yearInput.value || !previous || previous.currentYear !== newState.currentYear)) {
    yearInput.value = String(state.dashboard.currentYear);
  }
  const txYearInput = document.getElementById("txYearFilter");
  if (txYearInput && (!txYearInput.value || !previous || previous.currentYear !== newState.currentYear)) {
    txYearInput.value = String(state.dashboard.currentYear);
  }
  const analyticsYearInput = document.getElementById("analyticsYearFilter");
  if (analyticsYearInput && (!analyticsYearInput.value || !previous || previous.currentYear !== newState.currentYear)) {
    analyticsYearInput.value = String(state.dashboard.currentYear);
  }  maybeMountContextualFeedback(newState, { onSaved: () => showToast("Thanks. Your feedback is saved on this device only.") });
  // S109: lazy Desk surfaces (advisor, first-season contract) re-render on
  // every applied dashboard without this module importing them.
  document.dispatchEvent(new CustomEvent("vsfgm:dashboard-applied", { detail: { dashboard: newState, previous } }));
}

export function activateTab(tabId) {
  state.activeTab = tabId;
  const inTeamWorkspace = tabId === "rosterTab" || tabId === "depthTab";
  document.querySelectorAll(".menu-btn").forEach((btn) => {
    const isActive = btn.dataset.tab === tabId || (inTeamWorkspace && btn.dataset.tab === "rosterTab");
    btn.classList.toggle("active", isActive);
    // ARIA tab state must track the active tab (S29) — a screen reader
    // otherwise announces whichever tab loaded first as selected forever.
    btn.setAttribute("aria-selected", isActive ? "true" : "false");
    btn.setAttribute("tabindex", isActive ? "0" : "-1");
    if (btn.id === "tab-roster") btn.setAttribute("aria-controls", tabId === "depthTab" ? "depthTab" : "rosterTab");
  });
  document.querySelectorAll("[data-team-mode]").forEach((button) => {
    button.setAttribute("aria-pressed", button.dataset.teamMode === tabId ? "true" : "false");
  });
  document.querySelectorAll(".tab-panel").forEach((panel) => {
    panel.classList.toggle("active", panel.id === tabId);
  });
  if (tabId === "calendarTab" || tabId === "transactionsTab") {
    const team = state.dashboard?.controlledTeam || state.dashboard?.teams?.find((row) => row.id === state.dashboard?.controlledTeamId);
    const label = document.getElementById(tabId === "calendarTab" ? "leagueTeamIdentityLabel" : "tradeTeamIdentityLabel");
    if (label) label.textContent = team ? [team.city, team.nickname || team.name].filter(Boolean).join(" ") : "Your club";
    const slot = document.querySelector(tabId === "calendarTab" ? "[data-league-team-crest]" : "[data-trade-team-crest]");
    if (slot && team) {
      observeBackgroundTask(() => import("./teamCrest.js").then(({ mountTeamCrest }) => {
        if (slot.isConnected) mountTeamCrest(slot, team, TEAM_THEME_MAP[team.abbrev || team.id], 56);
      }), { surface: tabId === "calendarTab" ? "league" : "trades", operation: "team-crest", severity: "warning" });
    }
  }
  applyShellTheme();
  const islandName = uiIslandForTab(tabId);
  const panel = document.getElementById(tabId);
  if (islandName && panel) {
    panel.inert = true;
    panel.setAttribute("aria-busy", "true");
  }
  preloadUiIslandForTab(tabId);
  const loadAndHydrate = async ({ force = false } = {}) => {
    if (islandName) await loadUiIsland(islandName);
    const receipt = await hydrateTab(tabId, { force });
    // Mount requested diagnostics before throwing so degraded panels retain Retry.
    if (islandName === "settings") {
      await observeBackgroundTask(
        () => import("./devSurfaces.js").then((module) => module.applyDeveloperSurfaceVisibility()),
        { surface: "dev-surface-visibility", operation: tabId }
      );
    }
    if (state.activeTab === tabId && panel) {
      panel.inert = false;
      panel.removeAttribute("aria-busy");
    }
    if (receipt.failures.length) {
      throw new Error(`Tab ${tabId} hydration failed: ${receipt.failures.map((row) => row.name).join(", ")}`);
    }
    return receipt;
  };
  return observeBackgroundTask(() => loadAndHydrate(), {
    surface: "tab-hydration",
    operation: tabId,
    authorityKey: dashboardAuthorityKey(state.dashboard),
    retry: () => loadAndHydrate({ force: true })
  });
}

export async function loadState({ timeoutMs } = {}) {
  const data = await api("/api/state", timeoutMs ? { timeoutMs } : {});
  applyDashboard(data);
}

export async function loadScheduleWeek(week) {
  const safeWeek = Math.max(1, Number(week) || state.dashboard?.currentWeek || 1);
  state.scheduleWeek = safeWeek;
  if (!state.scheduleCache[safeWeek]) {
    const payload = await api(`/api/schedule?week=${safeWeek}`);
    state.scheduleCache[safeWeek] = payload.schedule || null;
  }
  renderSchedule();
}

export async function loadCalendar() {
  const selectedYear = Number(document.getElementById("calendarYearFilter").value || state.dashboard?.currentYear);
  const token = beginHydration("calendar", selectedYear);
  const payload = await api(`/api/calendar?year=${selectedYear}`);
  commitHydration(token, Number(document.getElementById("calendarYearFilter").value || state.dashboard?.currentYear), () => {
    state.calendar = payload.calendar || null;
    state.calendarWeek = Number(document.getElementById("calendarWeekFilter").value || state.dashboard?.currentWeek || 1);
    callUiIsland("history", "renderCalendar");
  });
}

export async function loadTransactionLog() {
  const team = document.getElementById("txTeamFilter").value;
  const type = document.getElementById("txTypeFilter").value;
  const year = document.getElementById("txYearFilter").value;
  const limit = Number(document.getElementById("txLimitFilter").value || 300);

  const query = new URLSearchParams();
  if (team) query.set("team", team);
  if (type) query.set("type", type);
  if (year) query.set("year", year);
  query.set("limit", String(limit));

  const key = query.toString();
  const token = beginHydration("transaction-log", key);
  const [payload, { renderTransactionLog }] = await Promise.all([
    api(`/api/transactions?${key}`),
    import("./transactionLog.js")
  ]);
  commitHydration(token, key, () => renderTransactionLog(payload.transactions || []));
}

export async function loadNews() {
  const payload = await api("/api/news?limit=120");
  state.newsRows = payload.news || [];
  callUiIsland("settings", "renderNews");
}

export async function loadPickAssets() {
  const contracts = await loadUiIsland("contracts");
  const teamA = contracts.getTradeTeamId("A").toUpperCase();
  const teamB = contracts.getTradeTeamId("B").toUpperCase();
  const [teamARoster, teamBRoster, teamAPicks, teamBPicks] = await Promise.all([
    api(`/api/roster?team=${encodeURIComponent(teamA)}`),
    api(`/api/roster?team=${encodeURIComponent(teamB)}`),
    api(`/api/picks?team=${encodeURIComponent(teamA)}`),
    api(`/api/picks?team=${encodeURIComponent(teamB)}`)
  ]);
  state.tradeTeamARoster = teamARoster.roster || [];
  state.tradeTeamBRoster = teamBRoster.roster || [];
  state.tradeTeamAPicks = teamAPicks.picks || [];
  state.tradeTeamBPicks = teamBPicks.picks || [];
  const teamARosterIds = new Set(state.tradeTeamARoster.map((player) => player.id));
  const teamBRosterIds = new Set(state.tradeTeamBRoster.map((player) => player.id));
  const teamAPickIds = new Set(state.tradeTeamAPicks.map((pick) => pick.id));
  const teamBPickIds = new Set(state.tradeTeamBPicks.map((pick) => pick.id));
  state.tradeAssets.teamAPlayerIds = state.tradeAssets.teamAPlayerIds.filter((id) => teamARosterIds.has(id));
  state.tradeAssets.teamBPlayerIds = state.tradeAssets.teamBPlayerIds.filter((id) => teamBRosterIds.has(id));
  state.tradeAssets.teamAPickIds = state.tradeAssets.teamAPickIds.filter((id) => teamAPickIds.has(id));
  state.tradeAssets.teamBPickIds = state.tradeAssets.teamBPickIds.filter((id) => teamBPickIds.has(id));
  contracts.renderTradeWorkspace();
  contracts.renderPickAssets();
}

export async function loadTradeOffers() {
  state.tradeOffers = await api("/api/trade-offers");
  await invokeUiIsland("contracts", "renderInboundTradeOffers");
}

export async function loadNegotiations(teamId = null) {
  const safeTeamId = teamId || state.contractTeamId || state.dashboard?.controlledTeamId || "BUF";
  const payload = await api(`/api/contracts/negotiations?team=${encodeURIComponent(safeTeamId)}`);
  await invokeUiIsland("contracts", "renderNegotiationTargets", payload.targets || []);
}

export async function loadContractsTeam() {
  const contracts = await loadUiIsland("contracts");
  const teamId = (document.getElementById("contractsTeamSelect").value || state.dashboard?.controlledTeamId || "BUF").toUpperCase();
  const token = beginHydration("contracts", teamId);
  const [rosterPayload, expiringPayload] = await Promise.all([
    api(`/api/roster?team=${encodeURIComponent(teamId)}`),
    api(`/api/contracts/expiring?team=${encodeURIComponent(teamId)}`)
  ]);
  const currentTeamId = (document.getElementById("contractsTeamSelect").value || state.dashboard?.controlledTeamId || "BUF").toUpperCase();
  if (!commitHydration(token, currentTeamId, () => {
  state.contractTeamId = teamId;
  state.contractRoster = rosterPayload.roster || [];
  state.contractCap = rosterPayload.cap || null;
  const derived = contracts.deriveContractToolsFromRoster(state.contractRoster, expiringPayload.players || []);
  state.contractTools = {
    expiring: expiringPayload.players || derived.expiring,
    tagEligible: derived.tagEligible,
    optionEligible: derived.optionEligible
  };
  if (state.selectedContractPlayerId && !state.contractRoster.some((player) => player.id === state.selectedContractPlayerId)) {
    state.selectedContractPlayerId = null;
  }
  contracts.renderExpiringContracts();
  contracts.renderContractsPage();
  })) return;
  await loadNegotiations(teamId);
}

export async function loadAnalytics() {
  const stats = await loadUiIsland("stats");
  const year = document.getElementById("analyticsYearFilter").value || state.dashboard?.currentYear;
  const teamId = document.getElementById("analyticsTeamFilter").value;
  const query = new URLSearchParams({ year: String(year) });
  if (teamId) query.set("team", teamId);
  const payload = await api(`/api/analytics?${query.toString()}`);
  state.analytics = payload.analytics || null;
  stats.renderAnalytics();
}

export async function loadSettings() {
  const token = beginHydration("settings", "league");
  const payload = await api("/api/settings");
  commitHydration(token, "league", () => {
    state.leagueSettings = payload.settings || null;
    callUiIsland("settings", "applySettingsControls");
  });
}

const coachingPanel = () => import("./coachingMarketPanel.js").catch((error) => {
  renderPanelError("coachingMarketPanel", "Coaching market", error, {
    onRetry: () => observeBackgroundTask(loadStaff, { surface: "coaching-market", operation: "retry-load" })
  });
  throw error;
});

export async function loadStaff() {
  return (await coachingPanel()).loadStaff();
}

export async function loadCoachingMarket(teamId = null) {
  return (await coachingPanel()).loadCoachingMarket(teamId);
}

export async function loadOwner() {
  const teamId = document.getElementById("ownerTeamSelect").value || state.dashboard?.controlledTeamId || "BUF";
  const token = beginHydration("owner", teamId);
  const payload = await api(`/api/owner?team=${encodeURIComponent(teamId)}`);
  const currentTeamId = document.getElementById("ownerTeamSelect").value || state.dashboard?.controlledTeamId || "BUF";
  commitHydration(token, currentTeamId, () => {
  state.ownerState = payload.owner || null;
  const owner = state.ownerState?.owner;
  if (owner) {
    document.getElementById("ownerTicketPriceInput").value = owner.ticketPrice ?? "";
    document.getElementById("ownerStaffBudgetInput").value = owner.staffBudget ?? "";
    // S93 — the three facility inputs are gone. A level is bought through the
    // facilities market, so there is nothing here for the player to type.
  }
  callUiIsland("settings", "renderOwner");
  });
}

export async function loadObservability() {
  const token = beginHydration("observability", "runtime");
  const payload = await api("/api/observability");
  commitHydration(token, "runtime", () => {
    state.observability = payload || null;
    callUiIsland("settings", "renderObservability");
  });
}

export async function loadPersistence() {
  const payload = await api("/api/system/persistence");
  state.persistence = payload.persistence || null;
  callUiIsland("settings", "renderPersistence");
}

export async function loadPipeline() {
  const payload = await api("/api/offseason/pipeline");
  state.pipeline = payload.pipeline || null;
  callUiIsland("settings", "renderPipeline");
}

export async function loadCalibrationJobs() {
  const payload = await api("/api/calibration/jobs?limit=60");
  state.calibrationJobs = payload.jobs || [];
  callUiIsland("settings", "renderCalibrationJobs");
}

export async function runRealismVerification() {
  const years = Number(document.getElementById("realismVerifyYearsInput").value || 12);
  const safeYears = Math.max(1, Math.min(30, Math.floor(years)));
  const payload = await api(`/api/realism/verify?seasons=${encodeURIComponent(safeYears)}`);
  state.realismVerification = payload.report || null;
  callUiIsland("settings", "renderRealismVerification");
}

export async function loadSimJobs() {
  const payload = await api("/api/jobs/simulate");
  state.simJobs = payload.jobs || [];
  callUiIsland("settings", "renderSimJobs");
}

export async function loadComparePlayers() {
  const stats = await loadUiIsland("stats");
  const ids = state.comparePlayerIds.slice(0, 8);
  if (!ids.length) {
    state.comparePlayers = [];
    stats.renderComparePlayers();
    return;
  }
  const payload = await api(`/api/compare/players?ids=${encodeURIComponent(ids.join(","))}`);
  state.comparePlayers = payload.players || [];
  stats.renderComparePlayers();
}

export async function searchComparePlayers() {
  const stats = await loadUiIsland("stats");
  const query = document.getElementById("comparePlayerSearchInput").value.trim();
  if (!query) {
    state.compareSearchResults = [];
    stats.renderCompareSearchResults();
    return;
  }
  const payload = await api(`/api/players/search?q=${encodeURIComponent(query)}&limit=12&includeRetired=1`);
  state.compareSearchResults = payload.players || [];
  stats.renderCompareSearchResults();
}

export async function loadRoster() {
  const roster = await loadUiIsland("roster");
  const actions=await import('./rosterActions.js');actions.bindRosterActions();
  const teamId = (document.getElementById("rosterTeamSelect").value || state.dashboard?.controlledTeamId || "BUF").toUpperCase();
  const query = new URLSearchParams({ team: teamId, portraits: "1", evaluation: "1" });
  const pos = document.getElementById("rosterPosFilter").value;
  const minOverall = document.getElementById("rosterMinOverallFilter").value;
  const minAge = document.getElementById("rosterMinAgeFilter").value;
  const maxAge = document.getElementById("rosterMaxAgeFilter").value;
  if (pos) query.set("position", pos);
  if (minOverall) query.set("minOverall", minOverall);
  if (minAge) query.set("minAge", minAge);
  if (maxAge) query.set("maxAge", maxAge);
  const requestKey = query.toString();
  const token = beginHydration("roster", requestKey);
  const data = await api(`/api/roster?${query.toString()}`);
  const claims = data.injuryClaims?.length ? await loadUiIsland("injuryClaims") : getLoadedUiIsland("injuryClaims");
  const currentTeamId = (document.getElementById("rosterTeamSelect").value || state.dashboard?.controlledTeamId || "BUF").toUpperCase();
  const currentKey = new URLSearchParams({ team: currentTeamId, portraits: "1", evaluation: "1" });
  const currentPos = document.getElementById("rosterPosFilter").value;
  const currentMinOverall = document.getElementById("rosterMinOverallFilter").value;
  const currentMinAge = document.getElementById("rosterMinAgeFilter").value;
  const currentMaxAge = document.getElementById("rosterMaxAgeFilter").value;
  if (currentPos) currentKey.set("position", currentPos);
  if (currentMinOverall) currentKey.set("minOverall", currentMinOverall);
  if (currentMinAge) currentKey.set("minAge", currentMinAge);
  if (currentMaxAge) currentKey.set("maxAge", currentMaxAge);
  if (!commitHydration(token, currentKey.toString(), () => {
  state.roster = data.roster || [];
  roster.clearStandardElevationPreview();
  state.rosterWindow = data.windowMap || null;
  roster.setSelectedDesignationPlayer(state.selectedDesignationPlayerId);
  roster.renderRoster();
  claims?.renderInjurySalaryClaims(data.injuryClaims || []);
  if (!state.contractTeamId || state.contractTeamId === teamId) {
    state.contractTeamId = teamId;
    state.contractRoster = data.roster || [];
    state.contractCap = data.cap || null;
  }
  })) return;
}

export async function loadFreeAgency() {
  const market = await loadUiIsland("contracts");
  const position = document.getElementById("faPositionFilter").value;
  const query = new URLSearchParams({ limit: "220" });
  if (position) query.set("position", position);
  const minOverall = document.getElementById("faMinOverallFilter").value;
  const minAge = document.getElementById("faMinAgeFilter").value;
  const maxAge = document.getElementById("faMaxAgeFilter").value;
  if (minOverall) query.set("minOverall", minOverall);
  if (minAge) query.set("minAge", minAge);
  if (maxAge) query.set("maxAge", maxAge);
  const data = await api(`/api/free-agents?${query.toString()}`);
  state.freeAgents = data.freeAgents || [];
  // Market surface (S62): rival pursuit counts, the GM's live offers, and the
  // premium threshold that routes stars through the competing-offer market.
  try {
    state.faMarket = await api("/api/free-agency/market");
  } catch {
    state.faMarket = null;
  }
  market.renderFreeAgency();
}

export async function loadRetiredPool() {
  const settings = await loadUiIsland("settings");
  const query = new URLSearchParams({ limit: "300" });
  const position = document.getElementById("retiredPosFilter").value;
  const minOverall = document.getElementById("retiredMinOverallFilter").value;
  const minAge = document.getElementById("retiredMinAgeFilter").value;
  const maxAge = document.getElementById("retiredMaxAgeFilter").value;
  if (position) query.set("position", position);
  if (minOverall) query.set("minOverall", minOverall);
  if (minAge) query.set("minAge", minAge);
  if (maxAge) query.set("maxAge", maxAge);
  const payload = await api(`/api/retired?${query.toString()}`);
  state.retiredPool = payload.retired || [];
  settings.setSelectedRetirementOverridePlayer(state.selectedRetirementOverridePlayerId);
  settings.renderRetiredPool();
}

export async function loadStats() {
  const stats = await loadUiIsland("stats");
  const scope = document.getElementById("scopeFilter").value;
  const category = document.getElementById("categoryFilter").value;
  const position = document.getElementById("positionFilter").value;
  const teamFilter = document.getElementById("statsTeamFilter").value;
  const seasonType = selectedSeasonType();
  let year = document.getElementById("yearFilter").value;

  if (scope !== "career" && !year) {
    year = String(state.dashboard?.currentYear || new Date().getFullYear());
    document.getElementById("yearFilter").value = year;
  }

  let payload;
  state.statsCompanionRows = {};
  if (scope === "season") {
    const query = new URLSearchParams({ category });
    if (year) query.set("year", year);
    if (position) query.set("position", position);
    if (teamFilter && teamFilter !== "ALL") query.set("team", teamFilter);
    query.set("seasonType", seasonType);
    payload = await api(`/api/tables/player-season?${query.toString()}`);
    if (category === "rushing" || category === "receiving") {
      const companionQuery = new URLSearchParams(query);
      companionQuery.set("category", category === "rushing" ? "receiving" : "rushing");
      const companion = await api(`/api/tables/player-season?${companionQuery.toString()}`);
      state.statsCompanionRows[category === "rushing" ? "receiving" : "rushing"] = companion.rows || [];
    }
  } else if (scope === "career") {
    const query = new URLSearchParams({ category });
    if (position) query.set("position", position);
    if (teamFilter && teamFilter !== "ALL") query.set("team", teamFilter);
    query.set("seasonType", seasonType);
    payload = await api(`/api/tables/player-career?${query.toString()}`);
    if (category === "rushing" || category === "receiving") {
      const companionQuery = new URLSearchParams(query);
      companionQuery.set("category", category === "rushing" ? "receiving" : "rushing");
      const companion = await api(`/api/tables/player-career?${companionQuery.toString()}`);
      state.statsCompanionRows[category === "rushing" ? "receiving" : "rushing"] = companion.rows || [];
    }
  } else {
    const query = new URLSearchParams();
    if (year) query.set("year", year);
    if (teamFilter && teamFilter !== "ALL") query.set("team", teamFilter);
    payload = await api(`/api/tables/team-season?${query.toString()}`);
  }

  state.statsRows = shapeStatsRowsForDisplay(payload.rows || [], { scope, category });
  state.statsPage = 1;
  if (state.statsRows[0] && (!state.statsSortKey || !(state.statsSortKey in state.statsRows[0]))) {
    const preferred = ["yds", "td", "tkl", "sacks", "offSn", "defSn", "fgm", "pf", "wins"];
    state.statsSortKey = preferred.find((col) => col in state.statsRows[0]) || Object.keys(state.statsRows[0])[0];
  }
  stats.applyStatsSort();
}

export async function exportSnapshot() {
  const payload = await api("/api/snapshot/export");
  const blob = new Blob([`${JSON.stringify(payload.snapshot, null, 2)}\n`], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = payload.fileName || "vsfgm-snapshot.json";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

// Largest save file the importer will read. An exported save is indented JSON:
// measured at 48 MB after one season and growing about 10 MB a season (68 MB
// after three), so a 64 MB cap would refuse a three-season career. 512 MiB is
// about 45 seasons, and is also roughly the longest text a browser can hold in
// one string, so nothing this game can export is refused. The size is checked
// before the file is read: a far larger file would freeze or crash the tab.
export const MAX_SAVE_IMPORT_BYTES = 512 * 1024 * 1024;

export async function importSnapshot(file) {
  if (!file) throw new Error("Choose a snapshot file first.");
  const size = Number(file.size);
  if (Number.isFinite(size) && size > MAX_SAVE_IMPORT_BYTES) {
    throw new Error(`That file is too large to be a save from this game (${Math.ceil(size / (1024 * 1024))} MB; the limit is ${MAX_SAVE_IMPORT_BYTES / (1024 * 1024)} MB). Nothing was changed. Choose a save file exported from this game.`);
  }
  let snapshot = null;
  try {
    snapshot = JSON.parse(await file.text());
  } catch {
    throw new Error("Invalid snapshot JSON.");
  }
  await api("/api/snapshot/inspect", { method: "POST", body: { snapshot } });
  const payload = await api("/api/snapshot/import", { method: "POST", body: { snapshot, beforeTransfer: true } });
  const openSavePanels = async () => {
    applyDashboard(payload.state);
    await refreshEverything();
  };
  try {
    await openSavePanels();
    return { actionStatus: "committed", statusText: "Save opened. Find the previous league under Auto Backups on the start page." };
  } catch (error) {
    recordClientDiagnostic({ surface: "save-import", operation: "refresh", severity: "degraded", error, retry: refreshEverything });
    return { actionStatus: "committed-degraded", statusText: "Save opened and the previous league was backed up. Some panels need a refresh." };
  }
}

export async function loadDraftState() {
  const draft = await loadUiIsland("draft");
  const data = await api("/api/draft");
  state.draftState = data.draft || null;
  draft.renderDraft();
}

export async function loadScouting() {
  const draft = await loadUiIsland("draft");
  const teamId = state.dashboard?.controlledTeamId || "BUF";
  const token = beginHydration("scouting", teamId);
  const payload = await api(`/api/scouting?team=${encodeURIComponent(teamId)}&limit=140`);
  commitHydration(token, state.dashboard?.controlledTeamId || "BUF", () => {
    state.scouting = payload.scouting || null;
    draft.renderScouting();
  });
}

export async function loadDepthChart() {
  const teamId = (document.getElementById("depthTeamSelect").value || state.dashboard?.controlledTeamId || "BUF").toUpperCase();
  const position = document.getElementById("depthPositionSelect").value;
  const key = `${teamId}:${position}`;
  const editEpoch = state.depthEditEpoch;
  const token = beginHydration("depth-chart", key);
  if (key !== state.depthLoadedKey) {
    state.depthLoadedKey = null;
    const table = document.getElementById("depthTable");
    table.replaceChildren();
    table.insertRow().insertCell().textContent = position === "ALL" ? "Loading the full depth chart…" : "Loading this position…";
    document.getElementById("depthCompare").hidden = true;
    document.getElementById("depthRatingsViewLabel").hidden = true;
    document.getElementById("depthRoomLinks").hidden = true;
    document.getElementById("depthRoomSummary").textContent = "";
    for (const id of ["depthBestLineupBtn", "saveDepthBtn", "depthUndoBtn"]) document.getElementById(id).hidden = true;
  }
  const [payload, rosterPayload, roster] = await Promise.all([
    api(`/api/depth-chart?team=${encodeURIComponent(teamId)}`),
    api(`/api/roster?team=${encodeURIComponent(teamId)}&evaluation=1&portraits=1`),
    loadUiIsland("roster")
  ]);
  const currentTeamId = (document.getElementById("depthTeamSelect").value || state.dashboard?.controlledTeamId || "BUF").toUpperCase();
  const currentPosition = document.getElementById("depthPositionSelect").value;
  commitHydration(token, `${currentTeamId}:${currentPosition}`, () => {
  if (state.depthLoadedKey === key && state.depthEditEpoch !== editEpoch) return;
  state.depthLoadedKey = key;
  state.depthChart = payload.depthChart || null;
  state.depthSnapShare = payload.snapShare || null;
  state.depthDefaultShares = Object.fromEntries(
    Object.entries(payload.snapShare || {}).map(([sharePosition, rows]) => [
      sharePosition,
      (rows || []).map((row) => Number(row.defaultSnapShare ?? row.snapShare ?? 0.02))
    ])
  );
  state.depthManualShares = Object.fromEntries(
    Object.entries(payload.snapShare || {}).map(([sharePosition, rows]) => [
      sharePosition,
      Object.fromEntries(
        (rows || [])
          .filter((row) => row.manual)
          .map((row) => [row.playerId, Number(row.snapShare ?? 0)])
      )
    ])
  );
  state.depthRoster = rosterPayload.roster || [];
  state.depthOrder = [...(state.depthChart?.[position] || [])];
  roster.renderDepthChart();
  });
}

export async function loadSaves() {
  const payload = await api("/api/saves");
  state.saves = payload.slots || [];
  const text = state.saves.length
    ? state.saves.map((slot) => `${slot.slot} (${new Date(slot.updatedAt).toLocaleString()})`).join(" | ")
    : "No save slots yet.";
  document.getElementById("saveListText").textContent = text;
  callUiIsland("settings", "renderSettingsSpotlight");
}

export async function loadQa() {
  const year = state.dashboard?.currentYear || new Date().getFullYear();
  const payload = await api(`/api/qa/season?year=${year}`);
  const rows = Object.entries(payload.report.actual || {}).map(([metric, actual]) => ({
    metric,
    target: payload.report.target?.[metric],
    actual,
    delta: payload.report.deltas?.[metric]
  }));
  renderTable("qaTable", rows);
}

export async function loadTeamHistory() {
  const teamId = document.getElementById("teamHistorySelect").value || state.dashboard?.controlledTeamId;
  const token = beginHydration("team-history", teamId);
  const payload = await api(`/api/history/team?team=${encodeURIComponent(teamId)}`);
  const currentTeamId = document.getElementById("teamHistorySelect").value || state.dashboard?.controlledTeamId;
  if (!commitHydration(token, currentTeamId, () => {
  state.teamHistory = payload.history || null;
  callUiIsland("history", "renderTeamHistorySpotlight", payload.history || null);
  renderTable(
    "teamHistoryTable",
    (payload.history?.seasons || []).map((season) => ({
      year: season.year,
      w: season.wins,
      l: season.losses,
      t: season.ties,
      pf: season.pf,
      pa: season.pa
    }))
  );
  })) return;
}

export async function loadPlayerTimeline() {
  const playerId = state.selectedHistoryPlayerId;
  if (!playerId) return;
  const payload = await api(`/api/history/player?playerId=${encodeURIComponent(playerId)}`);
  state.historyTimeline = payload.timeline || null;
  let rows = (payload.timeline?.timeline || []).map((entry) => ({
    year: entry.year,
    tm: teamCode(entry.teamId),
    champion: entry.champion ? "Yes" : "",
    awards: (entry.awards || []).join(", "),
    passYds: entry.stats?.passing?.yards || 0,
    passTd: entry.stats?.passing?.td || 0,
    rushYds: entry.stats?.rushing?.yards || 0,
    rushTd: entry.stats?.rushing?.td || 0,
    recYds: entry.stats?.receiving?.yards || 0,
    recTd: entry.stats?.receiving?.td || 0,
    tackles: entry.stats?.defense?.tackles || 0,
    sacks: entry.stats?.defense?.sacks || 0,
    ints: entry.stats?.defense?.int || 0
  }));
  if (!rows.length && payload.timeline) {
    const selected = (state.historyPlayerSearchResults || []).find((player) => player.id === playerId) || null;
    rows = [{
      year: state.dashboard?.currentYear || "-",
      tm: teamCode(selected?.teamId || ""),
      champion: "",
      awards: "No logged seasons for this filter",
      passYds: 0,
      passTd: 0,
      rushYds: 0,
      rushTd: 0,
      recYds: 0,
      recTd: 0,
      tackles: 0,
      sacks: 0,
      ints: 0
    }];
  }
  callUiIsland("history", "renderPlayerHistoryArchive", payload.timeline || null);
  renderTable("playerTimelineTable", rows);
}

export async function retireSelectedJersey() {
  const teamId = document.getElementById("teamHistorySelect").value || state.dashboard?.controlledTeamId;
  if (!teamId || !state.selectedHistoryPlayerId) return;
  await api("/api/history/retire-jersey", {
    method: "POST",
    body: {
      teamId,
      playerId: state.selectedHistoryPlayerId
    }
  });
  // Retiring a number mutates history only. Avoid serializing and reloading the
  // full multi-season dashboard for a bounded history refresh.
  await loadTeamHistory();
}

export async function searchHistoryPlayers() {
  const query = document.getElementById("playerTimelineSearchInput").value.trim();
  if (!query) {
    state.historyPlayerSearchResults = [];
    callUiIsland("history", "renderPlayerTimelineSearchResults");
    callUiIsland("history", "setSelectedHistoryPlayer", null);
    return;
  }
  const payload = await api(`/api/players/search?q=${encodeURIComponent(query)}&limit=12&includeRetired=1`);
  state.historyPlayerSearchResults = payload.players || [];
  const nextSelection = state.historyPlayerSearchResults.find((player) => player.id === state.selectedHistoryPlayerId) || null;
  callUiIsland("history", "setSelectedHistoryPlayer", nextSelection);
  callUiIsland("history", "renderPlayerTimelineSearchResults");
}

export function syncBootFilters() {
  document.getElementById("analyticsYearFilter").value = String(state.dashboard?.currentYear || new Date().getFullYear());
}

export async function loadCoreDashboard() {
  // A cold in-process league can legitimately take several seconds to hydrate.
  // Keep server authority intact instead of treating cold work as an outage.
  await loadState({ timeoutMs: 15_000 });
  syncBootFilters();
}

const HYDRATION_LOADERS = Object.freeze({
  "roster-island": loadRosterIsland,
  "contracts-island": loadContractsIsland,
  "draft-island": loadDraftIsland,
  "stats-island": loadStatsIsland,
  "history-island": loadHistoryIsland,
  "settings-island": loadSettingsIsland,
  roster: loadRoster,
  contracts: loadContractsTeam,
  "free-agency": loadFreeAgency,
  "retired-pool": loadRetiredPool,
  stats: loadStats,
  draft: loadDraftState,
  scouting: loadScouting,
  "depth-chart": loadDepthChart,
  saves: loadSaves,
  "gm-profile": async () => (await import("./gmProfile.js")).renderGmProfile(),
  qa: loadQa,
  "team-history": loadTeamHistory,
  calendar: loadCalendar,
  transactions: loadTransactionLog,
  news: loadNews,
  "pick-assets": loadPickAssets,
  "trade-offers": loadTradeOffers,
  negotiations: loadNegotiations,
  analytics: loadAnalytics,
  settings: loadSettings,
  staff: loadStaff,
  owner: loadOwner,
  observability: loadObservability,
  persistence: loadPersistence,
  pipeline: loadPipeline,
  "calibration-jobs": loadCalibrationJobs,
  "simulation-jobs": loadSimJobs
});

const tabHydrationAuthority = createTabHydrationAuthority({
  loaders: HYDRATION_LOADERS,
  getAuthority: () => dashboardAuthorityKey(state.dashboard),
  onSuccess: ({ name }) => resolveClientDiagnostic({ surface: "hydration", operation: name }),
  onFailure: ({ name, authority, error }) => recordClientDiagnostic({
    surface: "hydration",
    operation: name,
    error,
    authorityKey: authority,
    retry: () => tabHydrationAuthority.hydrateDomain(name, { force: true })
  })
});

export function hydrateTab(tabId, options = {}) {
  return tabHydrationAuthority.hydrateTab(tabId, options);
}

export function invalidateHydrationDomains(names = null) {
  tabHydrationAuthority.invalidate(names);
}

export async function loadSecondaryPanels({ names = Object.keys(HYDRATION_LOADERS), force = false } = {}) {
  const results = await tabHydrationAuthority.hydrateDomains(names, { force });
  const failure = results.find((row) => row.status === "failed");
  if (failure) throw failure.error;
  return results;
}

export async function refreshEverything() {
  await loadCoreDashboard();
  invalidateHydrationDomains();
  return hydrateTab(state.activeTab || "overviewTab", { force: true });
}

export function queueStartupHydration() {
  return observeBackgroundTask(() => hydrateTab("overviewTab"), {
    surface: "tab-hydration",
    operation: "startup-overview",
    authorityKey: dashboardAuthorityKey(state.dashboard)
  });
}

export async function refreshPostSimulation() {
  invalidateHydrationDomains();
  return hydrateTab(state.activeTab || "overviewTab", { force: true });
}

let pendingSimulationResume = null;

function renderSimulationCheckpoint(checkpoint, digest, continuation = null) {
  const panel = document.getElementById("simCheckpointPanel");
  const title = document.getElementById("simCheckpointTitle");
  const reason = document.getElementById("simCheckpointReason");
  const list = document.getElementById("simCheckpointDigest");
  const resume = document.getElementById("resumeSimBtn");
  if (!panel) return;
  pendingSimulationResume = continuation;
  if (title) title.textContent = continuation ? "Simulation paused at a decision checkpoint" : "Simulation checkpoint reached";
  if (reason) reason.textContent = checkpoint?.primary?.label || "A material franchise moment was reached.";
  if (list) list.innerHTML = formatSimulationDigest(digest).map((line) => `<li>${escapeHtml(line)}</li>`).join("");
  if (resume) {
    resume.hidden = !continuation;
    resume.textContent = continuation?.strategyPolicy
      ? continuation.mode === "season"
        ? "Review Plan & Resume Season"
        : "Review Plan & Resume"
      : continuation?.mode === "season" ? "Resolve & Resume Season" : "Resolve & Resume";
  }
  panel.hidden = false;
}

export function dismissSimulationCheckpoint() {
  const panel = document.getElementById("simCheckpointPanel");
  if (panel) panel.hidden = true;
}

export async function resumeSimulationFromCheckpoint({ resolveDecision = null, reviseStrategy = null } = {}) {
  const continuation = pendingSimulationResume;
  if (!continuation) return { resumed: false };
  pendingSimulationResume = null;
  dismissSimulationCheckpoint();
  let strategyPolicy = continuation.strategyPolicy || null;
  const canReviewPlan = strategyPolicy && state.dashboard?.phase === "regular-season" && typeof reviseStrategy === "function";
  if (canReviewPlan) {
    strategyPolicy = await reviseStrategy(strategyPolicy);
  }
  if (continuation.mode === "weeks") {
    await advanceWeeksSequential(continuation.remaining, {
      digest: continuation.digest, resolveDecision, strategyPolicy
    });
  } else {
    await advanceSeasonSequential({
      startYear: continuation.startYear,
      steps: continuation.steps,
      digest: continuation.digest,
      resolveDecision,
      strategyPolicy
    });
  }
  return { resumed: true, strategyReviewed: Boolean(canReviewPlan) };
}

async function fastSimRequestBody(resolveDecision, strategyPolicy = null) {
  const body = applyFastSimulationPolicy({ count: 1 }, state.dashboard || {}, strategyPolicy);
  if (!hasPendingSimulationDecision(state.dashboard || {})) return body;
  const result = typeof resolveDecision === "function" ? await resolveDecision() : null;
  if (result?.status !== "chosen") return null;
  body.gmDecisionChoice = result.choice;
  return body;
}

function decisionCheckpointFromState() {
  const decision = state.dashboard?.gmDecisionQueue?.[0];
  return {
    shouldPause: true,
    primary: { id: "gm-decision", label: decision?.prompt || "A General Manager decision requires attention" },
    reasons: []
  };
}

function ingestFastSimNews(dashboard) {
  ingestNewsIntoInbox(dashboard?.newsLog || dashboard?.news || []);
  renderInboxBadge();
}

export async function advanceWeeksSequential(totalWeeks, { digest: initialDigest = [], resolveDecision = null, strategyPolicy = null } = {}) {
  const safeWeeks = Math.max(1, Number(totalWeeks) || 1);
  setSimControl({ active: true, pauseRequested: false, mode: "weeks" });
  let completed = 0;
  let digest = initialDigest;
  let checkpointed = false;
  try {
    while (completed < safeWeeks) {
      if (state.simControl.pauseRequested) break;
      setStatus(`Simulating week ${completed + 1}/${safeWeeks}...`);
      const body = await fastSimRequestBody(resolveDecision, strategyPolicy);
      if (!body) {
        renderSimulationCheckpoint(decisionCheckpointFromState(), digest, {
          mode: "weeks", remaining: safeWeeks - completed, digest, strategyPolicy
        });
        checkpointed = true;
        break;
      }
      const previous = state.dashboard;
      const response = await api("/api/advance-week", { method: "POST", body });
      applyDashboard(response.state);
      recordReturnBoundary(response.state, { reason: "fast-sim-commit" });
      ingestFastSimNews(response.state);
      completed += 1;
      const checkpoint = classifySimulationCheckpoint({ previous, next: response.state });
      digest = appendSimulationDigest(digest, {
        previous,
        next: response.state,
        checkpoint,
        policyEvidence: policyDigestEvidence(strategyPolicy, response.architectEntry)
      });
      if (checkpoint.shouldPause) {
        const remaining = safeWeeks - completed;
        renderSimulationCheckpoint(checkpoint, digest, remaining > 0 && !checkpoint.blocking ? { mode: "weeks", remaining, digest, strategyPolicy } : null);
        checkpointed = true;
        break;
      }
    }
    await refreshPostSimulation();
    showToast(checkpointed ? `Checkpoint reached after ${completed} week(s)` : state.simControl.pauseRequested ? `Paused after ${completed} week(s)` : "Done");
  } finally {
    setSimControl({ active: false, pauseRequested: false, mode: null });
    setStatus("Ready");
  }
}

export async function advanceSeasonSequential({ startYear: requestedStartYear = null, steps: initialSteps = 0, digest: initialDigest = [], resolveDecision = null, strategyPolicy = null } = {}) {
  const startYear = requestedStartYear || state.dashboard?.currentYear || new Date().getFullYear();
  setSimControl({ active: true, pauseRequested: false, mode: "season" });
  let steps = initialSteps;
  let digest = initialDigest;
  let checkpointed = false;
  try {
    while (steps < 64) {
      if (state.simControl.pauseRequested) break;
      const done =
        state.dashboard &&
        state.dashboard.currentYear > startYear &&
        state.dashboard.phase === "regular-season" &&
        state.dashboard.currentWeek === 1;
      if (done) break;
      setStatus(`Advancing season step ${steps + 1}...`);
      const body = await fastSimRequestBody(resolveDecision, strategyPolicy);
      if (!body) {
        renderSimulationCheckpoint(decisionCheckpointFromState(), digest, {
          mode: "season", startYear, steps, digest, strategyPolicy
        });
        checkpointed = true;
        break;
      }
      const previous = state.dashboard;
      const response = await api("/api/advance-week", { method: "POST", body });
      applyDashboard(response.state);
      recordReturnBoundary(response.state, { reason: "fast-sim-commit" });
      ingestFastSimNews(response.state);
      steps += 1;
      const checkpoint = classifySimulationCheckpoint({ previous, next: response.state });
      digest = appendSimulationDigest(digest, {
        previous,
        next: response.state,
        checkpoint,
        policyEvidence: policyDigestEvidence(strategyPolicy, response.architectEntry)
      });
      const completedSeason =
        response.state.currentYear > startYear &&
        response.state.phase === "regular-season" &&
        response.state.currentWeek === 1;
      if (checkpoint.shouldPause) {
        renderSimulationCheckpoint(checkpoint, digest, completedSeason || checkpoint.blocking ? null : {
          mode: "season", startYear, steps, digest, strategyPolicy
        });
        checkpointed = true;
        break;
      }
    }
    await refreshPostSimulation();
    showToast(checkpointed ? `Season checkpoint reached after ${steps} step(s)` : state.simControl.pauseRequested ? `Season sim paused after ${steps} step(s)` : "Done");
  } finally {
    setSimControl({ active: false, pauseRequested: false, mode: null });
    setStatus("Ready");
  }
}

export function checkSeasonEndReview(previous, {
  current = state.dashboard,
  onSeasonEnd = showSeasonEndReview
} = {}) {
  if (!isSeasonEndTransition(previous, current)) return false;
  onSeasonEnd();
  return true;
}

export function showSeasonEndReview() {
  const d = state.dashboard;
  if (!d) return;
  const team = d.controlledTeam || {};
  const standings = d.latestStandings || [];
  const myRow = findTeamStanding(standings, team);
  const record = formatTeamRecord(myRow);
  const rank = myRow ? standings.indexOf(myRow) + 1 : 0;
  const seasonRecord = normalizeTeamRecord(myRow);
  recordAchievementEvent("season-complete", {
    wins: seasonRecord.wins,
    losses: seasonRecord.losses,
    ties: seasonRecord.ties,
    rank: rank > 0 ? rank : null
  });
  const legacy = d.gmLegacy;
  const stewardship = d.seasonAwardsStage?.stewardshipReport || d.gmStewardshipReports?.[0] || null;
  const heat = team.owner?.expectation?.heat ?? "—";
  const verdict = heat >= 75 ? "On the Hot Seat" : heat >= 55 ? "Owner Watching" : "Owner Satisfied";
  const verdictTone = heat >= 75 ? "negative" : heat >= 55 ? "warning" : "positive";

  const modal = document.getElementById("seasonReviewModal");
  if (!modal) return;
  const body = modal.querySelector(".season-review-body");
  if (!body) return;
  body.innerHTML = `
    <div class="sr-headline">Season ${escapeHtml(String(d.seasonAwardsStage?.year ?? d.currentYear))} Complete</div>
    <div class="sr-grid">
      <div class="sr-tile"><div class="sr-tile-label">Record</div><div class="sr-tile-val">${escapeHtml(record)}</div></div>
      <div class="sr-tile"><div class="sr-tile-label">League Rank</div><div class="sr-tile-val">${rank > 0 ? `#${rank}` : "—"}</div></div>
      <div class="sr-tile"><div class="sr-tile-label">Team OVR</div><div class="sr-tile-val">${team.overallRating ?? "—"}</div></div>
      <div class="sr-tile"><div class="sr-tile-label">Cap Space</div><div class="sr-tile-val">${fmtMoney(d.cap?.capSpace || 0)}</div></div>
    </div>
    <div class="sr-verdict tone-border-${verdictTone}">
      <strong>Owner Verdict:</strong> <span class="tone-${verdictTone}">${escapeHtml(verdict)}</span>
      ${team.owner?.expectation?.reasons?.length ? `<div class="sr-reasons">${escapeHtml(team.owner.expectation.reasons.join(" · "))}</div>` : ""}
    </div>
    <div class="sr-first-season-contract-mount"></div>
    ${legacy ? `<div class="sr-legacy">
      <strong>GM Legacy:</strong> ${escapeHtml(legacy.label || "")} — Score ${legacy.score ?? "—"} · Grade ${escapeHtml(legacy.grade || "—")}
    </div>` : ""}
    ${stewardship ? `<section class="sr-stewardship" aria-labelledby="stewardshipTitle">
      <div class="sr-stewardship-head">
        <div><div class="brand-kicker">Season front-office report</div><strong id="stewardshipTitle">GM Stewardship · ${escapeHtml(stewardship.grades?.overall || "—")}</strong></div>
        <span>${escapeHtml(String(stewardship.overallScore ?? "—"))}/100</span>
      </div>
      <div class="sr-stewardship-grid">${(stewardship.dimensions || []).map((dimension) => `
        <div class="sr-stewardship-row">
          <span>${escapeHtml(dimension.label)}</span>
          <strong>${escapeHtml(dimension.grade)} · ${escapeHtml(String(dimension.score))}</strong>
          ${stewardship.trends?.[dimension.key] ? `<small>${escapeHtml(stewardship.trends[dimension.key])} vs prior season</small>` : ""}
        </div>`).join("")}</div>
      <div class="sr-stewardship-receipt">Cap: ${fmtMoney(stewardship.capReceipt?.usedCap || 0)} used · ${fmtMoney(stewardship.capReceipt?.deadCap || 0)} dead · Trades: ${Number(stewardship.tradeReceipt?.netAv || 0) >= 0 ? "+" : ""}${escapeHtml(String(stewardship.tradeReceipt?.netAv || 0))} observed Approximate Value</div>
      <div class="small">${escapeHtml(stewardship.evidenceBoundary || "This report is descriptive, not causal.")}</div>
    </section>` : ""}
    <div class="sr-call-to-action">A new season awaits. What will your legacy be?</div>
  `;
  // S137: this card read state.whatIfReplay, which nothing ever wrote, so it
  // never appeared. It now asks the route that has always existed.
  observeBackgroundTask(async () => {
    const payload = await api("/api/what-if-replay");
    appendSeasonLuck(body, payload?.seasonLuck);
    state.whatIfReplay = payload?.replay || null;
    appendWhatIfReplay(body);
  }, { surface: "season-review", operation: "season-luck", authorityKey: dashboardAuthorityKey(d) });
  observeBackgroundTask(async () => {
    const contract = await import("./firstSeasonContract.js");
    const closeout = contract.finalizeFirstSeasonContract(d);
    if (closeout) {
      if (closeout.done === closeout.total) recordAchievementEvent("first-season-contract");
      body.querySelector(".sr-first-season-contract-mount")?.insertAdjacentHTML("beforeend", contract.renderContractCloseout(closeout));
      contract.renderFirstSeasonContract({ dashboard: d });
    }
    const { appendSeasonEpilogue } = await import("./seasonEpilogue.js");
    return appendSeasonEpilogue(body, d);
  }, {
    surface: "season-review",
    operation: "season-epilogue",
    authorityKey: dashboardAuthorityKey(d)
  });
  modal.hidden = false;
  modal.classList.add("active");
  openModal(modal, { onClose: closeSeasonReviewModal });
}

export function closeSeasonReviewModal() {
  const modal = document.getElementById("seasonReviewModal");
  if (!modal) return;
  closeModal(modal);
  modal.hidden = true;
  modal.classList.remove("active");
}


function appendSeasonLuck(body, luck) {
  if (!luck?.available) return;
  const card = document.createElement("div");
  card.className = `sr-what-if sr-season-luck sr-season-luck--${luck.verdict === "unlucky" ? "unlucky" : luck.verdict === "fortunate" ? "fortunate" : "earned"}`;
  card.dataset.testid = "season-luck";
  // Text nodes only: no markup is built from data here.
  const add = (tag, className, text) => { const el = document.createElement(tag); if (className) el.className = className; el.textContent = text; card.appendChild(el); };
  add("div", "sr-what-if-kicker", `Luck Report · ${luck.year}`);
  add("strong", "", luck.headline);
  add("div", "sr-what-if-line", luck.line);
  add("div", "sr-what-if-line", luck.closeLine);
  add("div", "sr-what-if-note", luck.note);
  body.appendChild(card);
}

function appendWhatIfReplay(body) {
  const replay = state.whatIfReplay;
  if (!replay?.available) return;
  const card = document.createElement("div");
  card.className = `sr-what-if ${replay.replay?.flipped ? "sr-what-if-win" : "sr-what-if-loss"}`;
  card.innerHTML = `
    <div class="sr-what-if-kicker">Monday Morning QB · Non-canon</div>
    <strong>${escapeHtml(replay.headline || "Alternate timeline available.")}</strong>
    <div class="sr-what-if-line">Week ${escapeHtml(String(replay.week))} vs ${escapeHtml(replay.opponentName || replay.opponentTeamId || "Opponent")}: ${escapeHtml(String(replay.original?.teamScore ?? "-"))}-${escapeHtml(String(replay.original?.opponentScore ?? "-"))} became ${escapeHtml(String(replay.replay?.teamScore ?? "-"))}-${escapeHtml(String(replay.replay?.opponentScore ?? "-"))} after one lever: ${escapeHtml(replay.lever?.label || "change the plan")}.</div>
    <div class="sr-what-if-note">${escapeHtml(replay.note || "No live state changed.")}</div>
  `;
  body.appendChild(card);
}
export function showHalftimeAdjustModal(onChoice, options = {}) {
  const modal = document.getElementById("halftimeAdjustModal");
  if (!modal) { onChoice(null); return; }
  // Pace / run-pass lean / coverage dials: weekly plan only, loaded on demand.
  // A failed load is reported, never shown as "no dials this week".
  const dialHost = modal.querySelector("#gamePlanDepth");
  if (dialHost) {
    dialHost.hidden = true;
    dialHost.innerHTML = "";
    if (options.gamePlanDials === true) {
      observeBackgroundTask(() => import("./gamePlanDials.js").then((dials) => dials.mountGamePlanDials(dialHost)), {
        surface: "weekly-plan",
        operation: "game-plan-dials"
      });
    }
  }
  const finish = (choice) => {
    closeModal(modal);
    modal.hidden = true;
    modal.classList.remove("active");
    onChoice(choice);
  };
  const title = modal.querySelector(".halftime-modal-title");
  const subtitle = modal.querySelector(".halftime-modal-sub");
  const confirmCopy = modal.querySelector(".tactic-confirm-btn");
  const skipCopy = modal.querySelector(".tactic-skip-btn");
  if (title) title.textContent = options.title || "Pre-Game Tactical Brief";
  if (subtitle) subtitle.textContent = options.subtitle || "Choose your team's focus for this week's matchup.";
  if (confirmCopy) confirmCopy.textContent = options.confirmLabel || "Confirm Tactic";
  if (skipCopy) skipCopy.textContent = options.skipLabel || "No Adjustment";
  // reset
  const brief = buildTacticalMatchupBrief(state.dashboard || {});
  const briefEl = document.getElementById("tacticalMatchupBrief");
  if (briefEl) {
    const edge = brief.matchupEdge;
    const edgeLine = edge?.available && edge.label
      ? `<span class="tactical-matchup-edge" data-edge-direction="${escapeHtml(edge.direction)}">${escapeHtml(edge.label)}</span>`
      : "";
    const rematch = brief.rematchMemory;
    const rematchLine = rematch?.available
      ? `<span class="tactical-rematch-memory"><strong>${escapeHtml(rematch.headline)}</strong> ${escapeHtml(rematch.detail)} <small>${escapeHtml(rematch.disclaimer)}</small></span>`
      : "";
    briefEl.innerHTML = `<strong>${escapeHtml(brief.headline)}</strong><span>${escapeHtml(brief.read)}</span>${edgeLine}${rematchLine}`;
  }
  const optionById = new Map(brief.options.map((option) => [option.id, option]));
  const tacticOptions = Array.from(modal.querySelectorAll(".tactic-option"));
  tacticOptions.forEach((btn, index) => {
    btn.classList.remove("selected");
    btn.setAttribute("aria-checked", "false");
    btn.tabIndex = index === 0 ? 0 : -1;
  });
  const confirmBtn = modal.querySelector(".tactic-confirm-btn");
  let choice = optionById.has(options.initialChoice) ? options.initialChoice : null;
  const selectTactic = (button, { focus = false } = {}) => {
    if (!button || !optionById.has(button.dataset.tactic)) return;
    tacticOptions.forEach((candidate) => {
      const selected = candidate === button;
      candidate.classList.toggle("selected", selected);
      candidate.setAttribute("aria-checked", selected ? "true" : "false");
      candidate.tabIndex = selected ? 0 : -1;
    });
    choice = button.dataset.tactic;
    if (confirmBtn) confirmBtn.disabled = false;
    if (focus) button.focus();
  };
  tacticOptions.forEach((btn) => {
    const option = optionById.get(btn.dataset.tactic);
    const desc = btn.querySelector(".to-desc");
    if (desc && option) {
      const identityPreview = previewTacticalIdentity(state.dashboard?.tacticalFilmLedger || [], option.id);
      desc.textContent = `${option.matchup} Tradeoff: ${option.tradeoff} Identity preview: ${identityPreview.copy} ${identityPreview.disclaimer}`;
    }
    btn.onclick = () => selectTactic(btn);
    btn.onkeydown = (event) => {
      if (!["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      const currentIndex = tacticOptions.indexOf(btn);
      let nextIndex = currentIndex;
      if (event.key === "ArrowDown" || event.key === "ArrowRight") nextIndex = (currentIndex + 1) % tacticOptions.length;
      else if (event.key === "ArrowUp" || event.key === "ArrowLeft") nextIndex = (currentIndex - 1 + tacticOptions.length) % tacticOptions.length;
      else if (event.key === "Home") nextIndex = 0;
      else if (event.key === "End") nextIndex = tacticOptions.length - 1;
      selectTactic(tacticOptions[nextIndex], { focus: true });
    };
  });
  const initialOption = tacticOptions.find((btn) => btn.dataset.tactic === choice);
  if (initialOption) selectTactic(initialOption);
  else if (confirmBtn) confirmBtn.disabled = true;
  if (confirmBtn) {
    confirmBtn.onclick = () => {
      if (!choice) return;
      finish(choice);
    };
  }
  const skipBtn = modal.querySelector(".tactic-skip-btn");
  if (skipBtn) {
    skipBtn.onclick = () => finish(null);
  }
  modal.hidden = false;
  modal.classList.add("active");
  openModal(modal, { onClose: () => finish(null) });
}

export function showArchitectPlanRehearsal(rehearsal, onChoice) {
  const modal = document.getElementById("architectPlanRehearsalModal");
  if (!modal || !rehearsal) {
    onChoice({ status: "deferred", evidence: null });
    return;
  }
  const finish = (status) => {
    closeModal(modal);
    modal.hidden = true;
    modal.classList.remove("active");
    onChoice({
      status,
      evidence: status === "commit" ? planRehearsalEvidence(rehearsal) : null
    });
  };
  const set = (id, value) => {
    const target = document.getElementById(id);
    if (target) target.textContent = String(value || "—");
  };
  set("architectRehearsalTitle", rehearsal.title);
  set("architectRehearsalDecision", rehearsal.decision?.label);
  set("architectRehearsalTactic", rehearsal.tactic?.label);
  set("architectRehearsalIntent", rehearsal.tactic?.intent);
  set("architectRehearsalMatchup", rehearsal.tactic?.matchup);
  set("architectRehearsalPromise", rehearsal.franchisePromise);
  set("architectRehearsalPressure", rehearsal.activePressure);
  set("architectRehearsalIdentity", rehearsal.identityPreview);
  set("architectRehearsalThesis", rehearsal.architectThesis
    ? `${rehearsal.architectThesis.label} · ${rehearsal.architectThesis.text}`
    : "No adjustment chosen yet");
  set("architectRehearsalCounterSource", rehearsal.counterSignal?.source);
  set("architectRehearsalCounter", rehearsal.counterSignal?.text);
  set("architectRehearsalDisclaimer", rehearsal.disclaimer);
  document.getElementById("commitArchitectPlanBtn").onclick = () => finish("commit");
  document.getElementById("reviseArchitectPlanBtn").onclick = () => finish("revise");
  document.getElementById("deferArchitectPlanBtn").onclick = () => finish("deferred");
  modal.hidden = false;
  modal.classList.add("active");
  openModal(modal, { onClose: () => finish("deferred") });
}
