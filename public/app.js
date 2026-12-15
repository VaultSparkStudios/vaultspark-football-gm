const recoveryUi = () => import("./lib/clientRecoveryUi.js");
import { encodeChallengeCode, loadRivalTarget, rivalTargetForLeague } from "./lib/challengeCodes.js";
import { recordReturnBoundary } from "./lib/returnBoundary.js";
import { initPressRoomPanel } from "./lib/pressRoomPanel.js";
import { initCoachingMarketPanel } from "./lib/coachingMarketActions.js";
import {
  initMobileLoop,
  setMobileModeEnabled,
  setMobileWorkspaceOpen,
  syncMobileMode
} from "./lib/mobileLoop.js";
import { matchingGmDecisionOption } from "./lib/franchiseCommandCenter.js";
import { getSavedToken, saveToken, getSavedGistId, saveGistId } from "./lib/gistCredentials.js";

import { state, api } from "./lib/appState.js";
import { recordAchievementEvent, renderTrophyCase, renderTrophyRoad } from "./lib/achievements.js";
import { playSound, vibrate, HAPTIC_PATTERNS, isSoundEnabled, setSoundEnabled, isHapticsEnabled, setHapticsEnabled } from "./lib/audioFeedback.js";
import { clearClientDiagnostics, observeBackgroundTask, recordClientDiagnostic, resolveClientDiagnostic, retryClientDiagnostics } from "./lib/clientDiagnostics.js";
import { coordinatePostCommitHydration } from "./lib/postCommitHydration.js";
import { dashboardAuthorityKey } from "./lib/franchiseScope.js";

const SIMULATION_ACTION = {
  key: "franchise-simulation",
  controls: ["advanceWeekBtn", "advance4WeeksBtn", "advanceSeasonBtn", "resumeSimBtn"]
};

import {
  escapeHtml,
  fmtMoney,
  hashStringLocal,
  portraitChoice,
  playerBodyTypeLabel,
  buildPlayerPortraitSvg,
  renderPlayerProfileHero,
  setStatus,
  appendAvLast,
  toTitleCaseKey,
  shouldHideInternalColumn,
  readStatsHiddenColumns,
  saveStatsHiddenColumns,
  saveTradeBlockIds,
  formatHeight,
  normalizeSeasonType,
  selectedSeasonType,
  showToast,
  metricNumber,
  classifyTone,
  setElementTone,
  setMetricCardValue,
  formatActionError,
  presentActionError,
  renderPanelError,
  teamName,
  teamByCode,
  teamCode,
  teamDisplayFromId,
  teamDisplayLabel,
  hexToRgbTriplet,
  getActiveTeamTheme,
  applyShellTheme,
  setSimControl,
  buildProfileSeasonAvMap,
  passerRateFromStats,
  formatAwards,
  buildProfileSeasonRows,
  buildProfileCareerRow,
  buildProfileTeamSplits,
  rowJoinKey,
  shapeStatsRowsForDisplay,
  renderGuideContent,
  setTableSkeleton,
  valueAsNumber,
  createEmptyTradeAssets,
  tradeAssetKeys,
  uniqueIds,
  fmtDeltaMoney,
  setTradeEvalText,
  renderTable,
  setSelectOptions,
  syncTeamSelects,
  updateTopMeta,
  renderPulseChips,
  setBoxScoreTab,
  decoratePlayerColumnFromRows,
  decoratePlayerColumnByIds,
  loadPlayerModal as loadPlayerModalContent,
  closePlayerModal as closePlayerModalView,
  bindMenuTabs,
  bindMobileNav,
  runAction
} from "./lib/appCore.js";

import {
  renderOverview,
  renderNarrativePanel,
  renderTradeDeadlineAlert,
  renderOverviewSpotlight,
  renderRosterNeeds,
  renderLeaders,
  renderSchedule,
  renderStandings,
  renderWeekResults,
  renderBoxScoreTicker,
  loadBoxScore as loadBoxScoreContent,
  closeBoxScoreModal as closeBoxScoreModalView,
  openGuideModal as openGuideModalView,
  selectGuideView,
  closeGuideModal as closeGuideModalView,
  renderNewsTicker,
  renderGmLegacyScore,
  showPersonaTierToast,
  renderSeasonPreviewPanel,
  renderCapAlertBanner,
  renderFanSentimentCard,
  renderInjuryOverlayCard,
  renderStatLeadersStrip,
  renderOwnerUltimatum
} from "./lib/tabOverview.js";

import {
  bindUiIslandPreloads,
  getLoadedUiIsland,
  invokeLoadedUiIsland,
  invokeUiIsland,
  loadUiIsland,
  queueIdleUiIslandPreloads
} from "./lib/uiIslands.js";

import {
  applyDashboard,
  activateTab,
  loadState,
  loadScheduleWeek,
  loadCalendar,
  loadTransactionLog,
  loadNews,
  loadPickAssets,
  loadTradeOffers,
  loadNegotiations,
  loadContractsTeam,
  loadAnalytics,
  loadSettings,
  loadStaff,
  loadCoachingMarket,
  loadOwner,
  loadObservability,
  loadPersistence,
  loadPipeline,
  loadCalibrationJobs,
  runRealismVerification,
  loadSimJobs,
  loadComparePlayers,
  searchComparePlayers,
  loadRoster,
  loadFreeAgency,
  loadRetiredPool,
  loadStats,
  exportSnapshot,
  importSnapshot,
  loadDraftState,
  loadScouting,
  loadDepthChart,
  loadSaves,
  loadQa,
  loadTeamHistory,
  loadPlayerTimeline,
  retireSelectedJersey,
  searchHistoryPlayers,
  syncBootFilters,
  loadCoreDashboard,
  hydrateTab,
  invalidateHydrationDomains,
  refreshEverything,
  queueStartupHydration,
  refreshPostSimulation,
  advanceWeeksSequential,
  advanceSeasonSequential,
  resumeSimulationFromCheckpoint,
  dismissSimulationCheckpoint,
  checkSeasonEndReview,
  showSeasonEndReview,
  closeSeasonReviewModal,
  showHalftimeAdjustModal,
  showArchitectPlanRehearsal
} from "./lib/gameFlow.js";
import { createFastSimulationPolicy } from "./lib/fastSimulationPolicy.js";
import { composeWeeklyPlan, commitWeeklyPlanReceipt } from "./lib/weeklyPlanComposer.js";
import {
  assessPlanRehearsalNeed,
  buildArchitectPlanRehearsal,
  standingReinforcementEvidence,
  standingTacticFromDashboard
} from "./lib/architectPlanRehearsal.js";
import { recordPlaytestJourneyCheckpoint, startPlaytestJourney } from "./lib/playtestJourney.js";
import { navigateToExactSurface } from "./lib/exactSurfaceNavigation.js";
import { closeModal, hasOpenModal, isModalOpen, openModal } from "./lib/modalManager.js";
import { isAutoHighlightsEnabled, setAutoHighlightsEnabled } from "./lib/autoHighlights.js";

// A browser that can install the app says so once; the offer loads only then.
let installOffer = null;
addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installOffer = import("./lib/installPrompt.js").then((install) => (install.offerInstall(event), install), () => null);
});

import {
  ingestNewsIntoInbox,
  renderInboxBadge,
  openInbox,
  closeInbox,
  checkAndShowFranchiseMoment,
  closeFranchiseMomentModal,
  checkAndShowGmDecision,
  dismissGmDecision,
  runSimWatch,
  bindSimWatchSwipeTransport,
  playSimWatchFinalReel,
  skipSimWatch,
  closeSimWatch,
  toggleSimWatchPlayback,
  stepSimWatch,
  setSimWatchSpeed,
  handleSimWatchKeyboard,
  renderSeasonArcs,
  renderCapWarRoom,
  renderTradeBreakdown,
  hideTradeBreakdown,
  renderDynastyRecordsBoard,
  loadTeamArchetypes,
  renderArchetypesTable
} from "./lib/engagementFeatures.js";

function openManagedModal(modalId, onClose) {
  const modal = document.getElementById(modalId);
  if (!modal || isModalOpen(modal)) return modal;
  openModal(modal, { onClose });
  return modal;
}

async function loadPlayerModal(...args) {
  const result = await loadPlayerModalContent(...args);
  if (result) openManagedModal("playerModal", closePlayerModal);
  return result;
}

function closePlayerModal() {
  const modal = document.getElementById("playerModal");
  closePlayerModalView();
  closeModal(modal);
}

async function loadBoxScore(...args) {
  const result = await loadBoxScoreContent(...args);
  openManagedModal("boxScoreModal", closeBoxScoreModal);
  return result;
}

function closeBoxScoreModal() {
  const modal = document.getElementById("boxScoreModal");
  closeBoxScoreModalView();
  closeModal(modal);
}

function openGuideModal(view = "guideHowToPanel") {
  openGuideModalView(typeof view === "string" ? view : "guideHowToPanel");
  openManagedModal("guideModal", closeGuideModal);
}

function closeGuideModal() {
  const modal = document.getElementById("guideModal");
  closeGuideModalView();
  closeModal(modal);
}

async function confirmOnClockTradeAction({ action, offer, marketFingerprint }) {
  const module = await import("./lib/onClockTradeMarketPanel.js");
  const review = module.buildOnClockTradeReview({ action, offer, marketFingerprint });
  if (!review) throw new Error("This live-pick offer can no longer be reviewed.");
  const modal = document.getElementById("onClockTradeReviewModal");
  const content = document.getElementById("onClockTradeReviewContent");
  const confirm = document.getElementById("confirmOnClockTradeBtn");
  const cancel = document.getElementById("cancelOnClockTradeBtn");
  if (!modal || !content || !confirm || !cancel) throw new Error("The live-pick review dialog is unavailable.");
  content.innerHTML = module.renderOnClockTradeReview(review);
  confirm.textContent = review.action === "counter" ? "Send one counter" : "Confirm trade & transfer pick";
  modal.classList.remove("hidden");
  return new Promise((resolve) => {
    let settled = false;
    const finish = (approved) => {
      if (settled) return;
      settled = true;
      modal.classList.add("hidden");
      closeModal(modal);
      confirm.removeEventListener("click", approve);
      cancel.removeEventListener("click", reject);
      resolve(approved ? review : null);
    };
    const approve = () => finish(true);
    const reject = () => finish(false);
    confirm.addEventListener("click", approve);
    cancel.addEventListener("click", reject);
    openModal(modal, { onClose: reject });
  });
}

function callAppIsland(name, exportName, ...args) {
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

function loadedIslandActions(name, exportNames) {
  return Object.fromEntries(exportNames.map((exportName) => [
    exportName,
    (...args) => invokeLoadedUiIsland(name, exportName, ...args)
  ]));
}

const {
  renderDepthChart, renderVeteranMentorshipPanel,
  assignMentorshipFromPanel, clearMentorshipFromPanel,
  getSelectedDesignationPlayer, setSelectedDesignationPlayer
} = loadedIslandActions("roster", [
  "renderDepthChart", "renderVeteranMentorshipPanel",
  "assignMentorshipFromPanel", "clearMentorshipFromPanel",
  "getSelectedDesignationPlayer", "setSelectedDesignationPlayer"
]);
const { renderRetiredPool, getSelectedRetirementOverridePlayer, setSelectedRetirementOverridePlayer } = loadedIslandActions('settings', [
  'renderRetiredPool', 'getSelectedRetirementOverridePlayer', 'setSelectedRetirementOverridePlayer'
]);
const {
  getSelectedContractPlayer, setSelectedContractPlayer, updateContractPreview, setContractActionText,
  toggleTradeBlockPlayer, getTradeTeamId, setTradeEvalCards, clearTradePackages, toggleTradeAsset,
  queueTradePlayer, renderTradeWorkspace, renderCapCasualtyPanel, renderCapProjectionPanel,
  openAgentModal, closeAgentModal, submitAgentOffer, applyCounterPrefill
} = loadedIslandActions("contracts", [
  "getSelectedContractPlayer", "setSelectedContractPlayer", "updateContractPreview", "setContractActionText",
  "toggleTradeBlockPlayer", "getTradeTeamId", "setTradeEvalCards", "clearTradePackages", "toggleTradeAsset",
  "queueTradePlayer", "renderTradeWorkspace", "renderCapCasualtyPanel", "renderCapProjectionPanel",
  "openAgentModal", "closeAgentModal", "submitAgentOffer", "applyCounterPrefill"
]);
const { renderDraft, renderScouting, renderScoutingSpotlight, renderCombineResults, showDraftPickReveal } = loadedIslandActions(
  "draft", ["renderDraft", "renderScouting", "renderScoutingSpotlight", "renderCombineResults", "showDraftPickReveal"]
);
const { updateStatsControls, applyStatsSort, renderCompareSearchResults } = loadedIslandActions(
  "stats", ["updateStatsControls", "applyStatsSort", "renderCompareSearchResults"]
);

function moveIdWithinList(ids, id, delta) {
  const next = [...ids];
  const from = next.indexOf(id);
  if (from < 0) return next;
  const to = Math.max(0, Math.min(next.length - 1, from + delta));
  if (to === from) return next;
  next.splice(from, 1);
  next.splice(to, 0, id);
  return next;
}
async function collectAcceleratedStrategyPolicy(scope) {
  const seasonScope = scope === "season";
  const tactic = await new Promise((resolve) => showHalftimeAdjustModal(resolve, {
    title: "Architect Auto-Plan",
    subtitle: seasonScope
      ? "Declare one regular-season identity for this run. The plan pauses with every material franchise checkpoint."
      : "Declare one identity for the next four regular-season weeks. Each week gets its own Architect review.",
    confirmLabel: seasonScope ? "Commit Season Plan" : "Commit Four-Week Plan",
    skipLabel: "Sim Without A Plan"
  }));
  const policy = createFastSimulationPolicy(tactic, scope);
  if (!policy) {
    showToast("No auto-plan declared — simulation will advance without attributing a tactical intent.");
  }
  return policy;
}

async function submitMobileGmDecisionChoice(choice) {
  if (!choice?.decisionId || !choice?.choiceId) return { staged: false };
  if (!matchingGmDecisionOption(state.dashboard?.gmDecisionQueue?.[0], choice)) {
    showToast("This decision has changed. Review the current decision before advancing.");
    return { staged: false };
  }
  state.mobilePendingDecisionChoice = { ...choice };
  syncMobileLoopOverlay();
  showToast("GM choice staged — choose a tactic, then commit the weekly plan.");
  return { staged: true, choice: state.mobilePendingDecisionChoice };
}

async function collectWeeklyCommandIntent({ gmDecisionChoice = null } = {}) {
  const standingTactic = standingTacticFromDashboard(state.dashboard || {});
  const proposedChoice = gmDecisionChoice || state.mobilePendingDecisionChoice;
  const presetDecisionChoice = matchingGmDecisionOption(state.dashboard?.gmDecisionQueue?.[0], proposedChoice) ? proposedChoice : null;
  return composeWeeklyPlan({
    phase: state.dashboard?.phase || "unknown",
    postseasonPlanRequired: state.dashboard?.postseasonProgress?.controlledStatus === "active",
    presetDecisionChoice,
    onBye: state.dashboard?.controlledOnBye === true,
    openingWeek: state.dashboard?.currentWeek === 1 && !state.dashboard?.seasonsSimulated,
    collectDecision: checkAndShowGmDecision,
    collectTactic: () => new Promise((resolve) => showHalftimeAdjustModal(resolve, {
      title: "Weekly Plan Composer",
      subtitle: standingTactic
        ? `Reinforce ${standingTactic.label} in one deliberate click, or choose a change that the Architect will red-team.`
        : "Choose the football identity that follows your General Manager call. A first plan receives a full Architect review.",
      confirmLabel: standingTactic ? `Reinforce ${standingTactic.label}` : "Stage Tactic",
      initialChoice: standingTactic?.id || null,
      skipLabel: "Commit With No Tactic",
      gamePlanDials: true
    })),
    collectGamePlan: async () => (await import("./lib/gamePlanDials.js")).readWeeklyGamePlan(),
    reviewPlan: (receipt) => {
      const reviewInput = {
        dashboard: state.dashboard,
        decisionChoice: receipt.plan?.gmDecision,
        tacticId: receipt.plan?.tacticId
      };
      const assessment = assessPlanRehearsalNeed(reviewInput);
      if (!assessment.required) {
        return Promise.resolve({
          status: "commit",
          mode: "standing-reinforcement",
          evidence: standingReinforcementEvidence(assessment)
        });
      }
      return new Promise((resolve) => showArchitectPlanRehearsal(
        buildArchitectPlanRehearsal(reviewInput),
        resolve
      ));
    },
    onCheckpoint: (name) => recordPlaytestJourneyCheckpoint(name)
  });
}

async function refreshAfterWeeklyCommand(response) {
  const hydration = await coordinatePostCommitHydration({
    response,
    applyDashboard,
    loaders: [{
      name: `active-tab:${state.activeTab || "overviewTab"}`,
      load: async () => {
        invalidateHydrationDomains();
        const receipt = await hydrateTab(state.activeTab || "overviewTab", { force: true });
        if (receipt.failures.length) throw new Error(receipt.failures.map((row) => `${row.name}: ${row.message}`).join(" | "));
        return receipt;
      }
    }],
    recordFailure: recordClientDiagnostic,
    resolveFailure: resolveClientDiagnostic
  });
  if (response.gmDecision?.applied) {
    const label = response.gmDecision.decision?.label || "GM decision";
    const effect = response.gmDecision.decision?.receipt?.summary || response.gmDecision.decision?.effect || "choice recorded";
    showToast(`${label}: ${effect}`);
  }
  const newsItems = state.dashboard?.newsLog || state.newsRows || [];
  ingestNewsIntoInbox(newsItems);
  renderInboxBadge();
  renderSeasonArcs().catch((error) => renderPanelError("seasonArcsContent", "Season arcs", error, {
    onRetry: () => renderSeasonArcs().catch((retryError) => renderPanelError("seasonArcsContent", "Season arcs", retryError))
  }));
  checkAndShowFranchiseMoment().catch(presentActionError);
  syncMobileLoopOverlay();
  // Reward beat + trophies: both derive from the receipted box score of the
  // week that just completed; a bye stays silent.
  try {
    const { game } = recordAchievementEvent("week-advanced", {
      completedWeek: Number(state.dashboard?.currentWeek) - 1
    });
    if (game) await (await import("./lib/rewardBeats.js")).presentWeekRecap(game);
  } catch (error) {
    recordClientDiagnostic({
      surface: "engagement",
      operation: "week-recap",
      error,
      authorityKey: dashboardAuthorityKey(state.dashboard),
      severity: "warning"
    });
  }
  installOffer?.then((install) => install?.maybeShowInstallHint());
  return hydration;
}
const deskIslands = () => import("./lib/deskIslands.js");
const recordAdvisorOutcome = (receipt) => {
  const dashboard = state.dashboard;
  return deskIslands().then((desk) => desk.recordAdvisorOutcome(receipt, dashboard));
};
const markFirstSeasonObjective = (id) => deskIslands().then((desk) => desk.markFirstSeasonObjective(id));

async function advanceOneWeek({ gmDecisionChoice = null } = {}) {
  const sourceAuthority = {
    key: dashboardAuthorityKey(state.dashboard),
    year: state.dashboard?.currentYear,
    week: state.dashboard?.currentWeek,
    phase: state.dashboard?.phase,
    teamId: state.dashboard?.controlledTeamId
  };
  const intent = await collectWeeklyCommandIntent({ gmDecisionChoice });
  intent.receipt = { ...intent.receipt, sourceAuthority };
  state.weeklyPlanReceipt = intent.receipt;
  if (intent.deferred) {
    renderOverview();
    showToast("Decision deferred — the franchise has not advanced.");
    return { actionStatus: "deferred", statusText: "GM decision deferred" };
  }
  const response = await api("/api/advance-week", { method: "POST", body: intent.body });
  state.weeklyPlanReceipt = commitWeeklyPlanReceipt(intent.receipt, response);
  await observeBackgroundTask(() => recordAdvisorOutcome(state.weeklyPlanReceipt),
    { surface: "desk-islands", operation: "score-agreement", authorityKey: dashboardAuthorityKey(state.dashboard), severity: "warning" });
  recordPlaytestJourneyCheckpoint("weekly-plan-committed");
  state.mobilePendingDecisionChoice = null;
  const postCommitReceipt = await refreshAfterWeeklyCommand(response);
  recordReturnBoundary(state.dashboard, { reason: "weekly-commit" });
  recordPlaytestJourneyCheckpoint("weekly-debrief-ready");
  await observeBackgroundTask(
    () => import("./lib/firstDebriefPulse.js").then(({ maybePromptFirstDebriefPulse }) =>
      maybePromptFirstDebriefPulse({ dashboard: state.dashboard, focusTarget: document.getElementById("advanceWeekBtn") })),
    { surface: "playtest", operation: "first-debrief-pulse", authorityKey: dashboardAuthorityKey(state.dashboard), severity: "warning" }
  );
  return { ...response, ...postCommitReceipt, postCommitReceipt };
}

function advanceFromMobileLoop() {
  return runAction(
    () => advanceOneWeek({ gmDecisionChoice: state.mobilePendingDecisionChoice }),
    "Committing weekly plan...",
    SIMULATION_ACTION
  ).then((result) => {
    if (result?.actionStatus === "failed") setSimControl({ active: false, pauseRequested: false, mode: null });
    return result;
  });
}

function syncMobileLoopOverlay() {
  const overlay = document.getElementById("mobileLoopOverlay");
  if (!overlay) return;
  const advanceFromMobile = advanceFromMobileLoop;
  if (!overlay.dataset.mobileGmChoiceBound) {
    overlay.dataset.mobileGmChoiceBound = "1";
    const openMobileExactSurface = (detail = {}) => {
      setMobileWorkspaceOpen(true);
      overlay.classList.add("hidden");
      return navigateToExactSurface(detail, {
        activateTab,
        announce: showToast,
        missingMessage: ({ targetTab, label }) => `Opened ${targetTab}; the exact ${label || "decision surface"} is unavailable.`
      });
    };
    document.getElementById("returnQuickViewBtn")?.addEventListener("click", () => {
      setMobileWorkspaceOpen(false);
      syncMobileLoopOverlay();
      document.getElementById("mlAdvanceWeekBtn")?.focus();
    });
    overlay.addEventListener("vsfgm:mobile-decision", (event) => {
      if (event.detail?.action === "choose-gm-decision") {
        checkAndShowGmDecision()
          .then((result) => {
            if (result?.status === "chosen") return submitMobileGmDecisionChoice(result.choice);
            return null;
          })
          .catch(presentActionError);
      } else if (event.detail?.action === "open-tab") {
        openMobileExactSurface(event.detail).catch(presentActionError);
      }
    });
    overlay.addEventListener("vsfgm:mobile-pressure", (event) => {
      if (event.detail?.targetTab) openMobileExactSurface(event.detail).catch(presentActionError);
    });
    overlay.addEventListener("vsfgm:mobile-gm-decision-choice", (event) => {
      submitMobileGmDecisionChoice(event.detail).catch(presentActionError);
    });
  }
  const active = syncMobileMode(state, advanceFromMobile);
  const toggle = document.getElementById("mobileLoopToggle");
  if (toggle) toggle.checked = active;
}


function exposeLocalTestHooks() {
  const host = globalThis.location?.hostname || "";
  if (host !== "localhost" && host !== "127.0.0.1") return;
  globalThis.__VS_FA_APPLY_DASHBOARD__ = applyDashboard;
}

function bindEvents() {
  document.getElementById("skipToGameWorkspace")?.addEventListener("click", (event) => {
    const workspace = document.getElementById("game-workspace");
    if (!workspace) return;
    event.preventDefault();
    workspace.focus({ preventScroll: true });
    workspace.scrollIntoView({ block: "start" });
  });
 document.addEventListener("vsfgm:dashboard-applied", () => observeBackgroundTask(
    () => deskIslands().then((desk) => Promise.all([desk.renderFrontOfficeAdvisor(), desk.renderFirstSeasonContractStrip()])),
    { surface: "desk-islands", operation: "render", authorityKey: dashboardAuthorityKey(state.dashboard), severity: "warning" }
  ));
  document.getElementById("firstSeasonContractDismissBtn")?.addEventListener("click", () =>
    runAction(() => deskIslands().then((desk) => desk.dismissFirstSeasonContract()), "Shelving the contract...")
  );
  const closeMobileNav = bindMobileNav();
  bindMenuTabs(activateTab, closeMobileNav);
  document.querySelectorAll("[data-team-mode]").forEach((button) => {
    button.addEventListener("click", async () => {
      const targetId = button.dataset.teamMode;
      if (targetId === state.activeTab) return;
      try {
        await activateTab(targetId);
        if (state.activeTab === targetId) {
          document.querySelector(`#${targetId} .team-mode-switch button[data-team-mode='${targetId}']`)?.focus();
        }
      } catch (error) {
        presentActionError(error);
      }
    });
  });
  bindUiIslandPreloads();
  queueIdleUiIslandPreloads();

  document.getElementById("backSetupBtn").addEventListener("click", async () => {
    try {
      await (await recoveryUi()).flushLocalSessionCheckpoint();
      window.location.href = new URL("./", document.baseURI).toString();
    } catch (error) { presentActionError(error); }
  });

  document.getElementById("resignGmBtn")?.addEventListener("click", () =>
    import("./lib/gmCareerUi.js").then((ui) => ui.confirmResign()).catch(presentActionError));

  document.getElementById("advanceWeekBtn").addEventListener("click", () => {
    playSound("advance-tick");
    vibrate(HAPTIC_PATTERNS.tick);
    return runAction(
      () => advanceOneWeek(),
      "Advancing week...",
      SIMULATION_ACTION
    );
  });
  document.getElementById("openingContractCard")?.addEventListener("click", (event) => {
    const action = event.target.closest?.("[data-opening-prologue-action='advance-week']");
    if (!action) return;
    document.getElementById("advanceWeekBtn")?.click();
  });

  initPressRoomPanel(({ responseId, questionId }) =>
    runAction(async () => {
      const payload = await api("/api/press-conference", {
        method: "POST",
        body: {
          teamId: state.dashboard?.controlledTeamId,
          responseId,
          questionId
        }
      });
      applyDashboard(payload.state);
      renderOverview();
      await loadNews();
    }, "Answering the room...")
  );

  document.getElementById("franchiseCommandCenter")?.addEventListener("click", (event) => {
    const action = event.target.closest?.("[data-command-action]");
    if (!action || action.disabled) return;
    if (action.dataset.commandAction === "advance-week") {
      document.getElementById("advanceWeekBtn")?.click();
    } else if (action.dataset.commandAction === "choose-gm-decision") {
      checkAndShowGmDecision()
        .then((result) => result?.status === "chosen" ? submitMobileGmDecisionChoice(result.choice) : null)
        .then(() => renderOverview())
        .catch(presentActionError);
    } else if (action.dataset.commandAction === "open-tab") {
      navigateToExactSurface({
        targetTab: action.dataset.targetTab || "overviewTab",
        targetId: action.dataset.targetId || null,
        label: action.dataset.targetLabel || "decision surface"
      }, {
        activateTab,
        announce: showToast,
        missingMessage: ({ targetTab, label }) => `Opened ${targetTab}; the exact ${label} is unavailable.`
      }).catch(presentActionError);
    }
  });
  // The brief's builder is a lazy island (lib/coGmBriefPanel.js), loaded on first use.
  const loadCoGmBrief = () => Promise.all([import("./lib/coGmBriefPanel.js"), import("./lib/coGmBriefing.js")]);
  const coGmAction = (action) => () => action().then(() => {
    resolveClientDiagnostic({ surface: "action", operation: "co-gm-export" });
    setStatus("Ready");
  }).catch((error) => presentActionError({ message: formatActionError(error), reasonCode: "co-gm-export" }));
  document.getElementById("coGmProposal")?.addEventListener("click", (event) => {
    const button = event.target.closest?.("button");
    if (!button || button.disabled) return;
    import("./lib/coGmBriefPanel.js").then(({ handleCoGmProposalClick }) =>
      handleCoGmProposalClick(button.id, async (proposal) => {
        const result = await checkAndShowGmDecision({ proposal });
        if (result.status === "chosen") {
          await submitMobileGmDecisionChoice(result.choice);
          renderOverview();
        }
      })
    ).catch(presentActionError);
  });
  document.getElementById("coGmProposalInput")?.addEventListener("input", () => {
    document.getElementById("coGmReviewBtn").hidden = true;
    document.getElementById("coGmProposalStatus").textContent = "";
  });
  document.getElementById("coGmCopyBtn")?.addEventListener("click", coGmAction(async () => {
    const [{ currentCoGmBriefingPacket }, { serializeCoGmBriefingPacket }] = await loadCoGmBrief();
    const serialized = serializeCoGmBriefingPacket(currentCoGmBriefingPacket(), { compact: true });
    try {
      await navigator.clipboard.writeText(serialized);
      showToast("Brief copied. Paste it into your AI assistant for a second opinion.");
    } catch {
      showToast("Clipboard access was unavailable. Download the briefing instead.");
    }
  }));
  document.getElementById("coGmDownloadBtn")?.addEventListener("click", coGmAction(async () => {
    const [{ currentCoGmBriefingPacket }, { serializeCoGmBriefingPacket, coGmBriefingFilename }] = await loadCoGmBrief();
    const packet = currentCoGmBriefingPacket();
    const url = URL.createObjectURL(new Blob([serializeCoGmBriefingPacket(packet)], { type: "application/json" }));
    let anchor;
    try {
      anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = coGmBriefingFilename(packet);
      document.body.append(anchor);
      anchor.click();
    } finally {
      anchor?.remove();
      URL.revokeObjectURL(url);
    }
    showToast("Assistant brief downloaded. It contains only your franchise summary, no save data.");
  }));
  document.getElementById("franchiseArchitecture")?.addEventListener("click", (event) => {
    const focusAction = event.target.closest?.("[data-architect-save-focus]");
    const adaptationAction = event.target.closest?.("[data-architect-adaptation]");
    if (focusAction || adaptationAction) {
      const expectedRevision = state.dashboard?.architectThesis?.revision || 0;
      const body = focusAction
        ? { focusPathId: document.querySelector("[data-architect-focus-select]")?.value || null, expectedRevision }
        : { adaptationMode: adaptationAction.dataset.architectAdaptation || null, expectedRevision };
      runAction(async () => {
        const response = await api("/api/architect-thesis", { method: "POST", body });
        applyDashboard(response.state);
        await renderGmLegacyScore();
        showToast(adaptationAction
          ? (body.adaptationMode ? `${response.thesis.pendingAdaptation.label} adjustment declared.` : "Adjustment cleared.")
          : "Architect mastery focus saved.");
        return response;
      }, "Saving Architect thesis...").catch(presentActionError);
      return;
    }
    const action = event.target.closest?.("[data-blueprint-target-tab]");
    if (!action) return;
    navigateToExactSurface({
      targetTab: action.dataset.blueprintTargetTab || "overviewTab",
      targetId: action.dataset.blueprintTargetId || null,
      label: action.textContent?.trim() || "Architecture Review target"
    }, {
      activateTab,
      announce: showToast,
      missingMessage: ({ targetTab, label }) => `Opened ${targetTab}; the exact ${label} is unavailable.`
    }).catch(presentActionError);
  });
  document.getElementById("advance4WeeksBtn").addEventListener("click", () =>
    runAction(
      async () => {
        const strategyPolicy = await collectAcceleratedStrategyPolicy("four-weeks");
        return advanceWeeksSequential(4, { resolveDecision: checkAndShowGmDecision, strategyPolicy });
      },
      "Advancing four weeks...",
      SIMULATION_ACTION
    ).then((result) => {
      if (result?.actionStatus === "failed") setSimControl({ active: false, pauseRequested: false, mode: null });
    })
  );

  document.getElementById("advanceSeasonBtn").addEventListener("click", () =>
    runAction(
      async () => {
        const strategyPolicy = await collectAcceleratedStrategyPolicy("season");
        return advanceSeasonSequential({ resolveDecision: checkAndShowGmDecision, strategyPolicy });
      },
      "Advancing season...",
      SIMULATION_ACTION
    ).then((result) => {
      if (result?.actionStatus === "failed") setSimControl({ active: false, pauseRequested: false, mode: null });
    })
  );

  document.getElementById("pauseSimBtn").addEventListener("click", () => {
    if (!state.simControl.active) return;
    setSimControl({ pauseRequested: true });
  });
  document.getElementById("resumeSimBtn").addEventListener("click", () => {
    runAction(
      () => resumeSimulationFromCheckpoint({
        resolveDecision: checkAndShowGmDecision,
        reviseStrategy: (policy) => collectAcceleratedStrategyPolicy(policy.scope)
      }),
      "Resuming simulation...",
      SIMULATION_ACTION
    ).then((result) => {
      if (result?.actionStatus === "failed") setSimControl({ active: false, pauseRequested: false, mode: null });
    });
  });
  document.getElementById("dismissSimCheckpointBtn").addEventListener("click", () => {
    dismissSimulationCheckpoint();
  });

  document.getElementById("refreshBtn").addEventListener("click", () => runAction(refreshEverything, "Refreshing..."));

  document.getElementById("loadRosterBtn").addEventListener("click", () => runAction(loadRoster, "Loading roster..."));
  document.getElementById("loadFaBtn").addEventListener("click", () => runAction(loadFreeAgency, "Loading pool..."));
  document.getElementById("loadStatsBtn").addEventListener("click", () => runAction(loadStats, "Loading stats..."));
  document.getElementById("rosterTeamSelect").addEventListener("change", () => runAction(loadRoster, "Loading roster..."));
  ["rosterPosFilter", "rosterMinOverallFilter", "rosterMinAgeFilter", "rosterMaxAgeFilter"].forEach((id) => {
    document.getElementById(id).addEventListener("change", () => runAction(loadRoster, "Filtering roster..."));
  });
  ["faMinOverallFilter", "faMinAgeFilter", "faMaxAgeFilter"].forEach((id) => {
    document.getElementById(id).addEventListener("change", () => runAction(loadFreeAgency, "Filtering pool..."));
  });
  document.getElementById("loadRetiredBtn").addEventListener("click", () =>
    runAction(loadRetiredPool, "Loading retired pool...")
  );
  ["retiredPosFilter", "retiredMinOverallFilter", "retiredMinAgeFilter", "retiredMaxAgeFilter"].forEach((id) => {
    document.getElementById(id).addEventListener("change", () => runAction(loadRetiredPool, "Filtering retired pool..."));
  });

  document.getElementById("faTable").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-act]");
    if (!button) return;

    runAction(async () => {
      const teamId = state.dashboard?.controlledTeamId;
      const playerId = button.dataset.id;
      if (button.dataset.act === "sign") {
        await api("/api/sign", { method: "POST", body: { teamId, playerId } });
        await markFirstSeasonObjective("sign-starter");
      } else if (button.dataset.act === 'sign-practice') {
        const result = await api('/api/sign', { method: 'POST', body: { teamId, playerId, rosterSlot: 'practice' } });
        showToast(`Practice contract signed: $${result.contract.weeklySalary.toLocaleString()}/week for ${result.contract.regularWeeks} regular-season weeks.`);
      } else if (button.dataset.act === "offer") {
        const yearsSelect = button.parentElement?.querySelector("[data-offer-years]");
        const years = Number(yearsSelect?.value || 3);
        await api("/api/free-agency/offer", { method: "POST", body: { teamId, playerId, years } });
        showToast(`Offer submitted (${years}yr) — the market resolves on the next advance.`);
      } else {
        await api("/api/waiver-claim", { method: "POST", body: { teamId, playerId } });
      }
      await Promise.all([loadState(), loadRoster(), loadFreeAgency(), loadDepthChart(), loadTransactionLog(), loadNews()]);
    }, "Processing transaction...");
  });

  document.getElementById("boxScoreTicker").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-boxscore-id]");
    if (!button) return;
    const gameId = button.dataset.boxscoreId;
    runAction(async () => {
      await loadBoxScore(gameId);
      await runSimWatch(gameId);
    }, "Loading box score...");
  });

  document.getElementById("retiredTable").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-retired-override-id]");
    if (!button) return;
    setSelectedRetirementOverridePlayer(button.dataset.retiredOverrideId || "");
    renderRetiredPool();
  });

  document.getElementById("retirementOverrideBtn").addEventListener("click", () =>
    runAction(async () => {
      const player = getSelectedRetirementOverridePlayer();
      if (!player) throw new Error("Select a retired player first.");
      const teamId = (document.getElementById("retirementOverrideTeamSelect").value || state.dashboard?.controlledTeamId || "BUF").toUpperCase();
      await api("/api/retirement/override", {
        method: "POST",
        body: {
          playerId: player.id,
          teamId,
          minWinningPct: Number(document.getElementById("retirementOverrideWinPct").value || 0.55),
          forceSign: true
        }
      });
      await Promise.all([loadState(), loadRoster(), loadRetiredPool(), loadTransactionLog(), loadNews()]);
    }, "Applying retirement override...")
  );

  document.getElementById("applyDesignationBtn").addEventListener("click", () =>
    runAction(async () => {
      const player = getSelectedDesignationPlayer();
      if (!player) throw new Error("Select a roster player first.");
      const teamId = (document.getElementById("rosterTeamSelect").value || state.dashboard?.controlledTeamId || "BUF").toUpperCase();
      await api("/api/roster/designation", {
        method: "POST",
        body: {
          teamId,
          playerId: player.id,
          designation: document.getElementById("designationType").value,
          active: true,
          returnEligible: document.getElementById('reserveReturnEligible').checked
        }
      });
      await loadState();
      await Promise.all([loadRoster(), loadTransactionLog()]);
    }, "Applying designation...")
  );

  document.getElementById('designationType').addEventListener('change', () => setSelectedDesignationPlayer(state.selectedDesignationPlayerId));

  document.getElementById("clearDesignationBtn").addEventListener("click", () =>
    runAction(async () => {
      const player = getSelectedDesignationPlayer();
      if (!player) throw new Error("Select a roster player first.");
      const teamId = (document.getElementById("rosterTeamSelect").value || state.dashboard?.controlledTeamId || "BUF").toUpperCase();
      await api("/api/roster/designation", {
        method: "POST",
        body: {
          teamId,
          playerId: player.id,
          designation: document.getElementById("designationType").value,
          active: false
        }
      });
      await loadState();
      await Promise.all([loadRoster(), loadTransactionLog()]);
    }, "Clearing designation...")
  );

  document.getElementById('beginReservePracticeBtn').addEventListener('click', () =>
    runAction(async () => {
      const player = getSelectedDesignationPlayer();
      if (!player?.reserveStatus) throw new Error('Select a player with verified reserve placement history.');
      const teamId = (document.getElementById('rosterTeamSelect').value || state.dashboard?.controlledTeamId || 'BUF').toUpperCase();
      await api('/api/roster/designation', { method: 'POST', body: {
        teamId, playerId: player.id, designation: player.reserveStatus.kind, active: false, beginPractice: true
      } });
      await loadState();
      await Promise.all([loadRoster(), loadTransactionLog()]);
    }, 'Beginning return practice...')
  );

  const buildTradePayload = ({ includeAuthority = false } = {}) => ({
    teamA: getTradeTeamId("A").toUpperCase(),
    teamB: getTradeTeamId("B").toUpperCase(),
    teamAPlayerIds: [...state.tradeAssets.teamAPlayerIds],
    teamBPlayerIds: [...state.tradeAssets.teamBPlayerIds],
    teamAPickIds: [...state.tradeAssets.teamAPickIds],
    teamBPickIds: [...state.tradeAssets.teamBPickIds],
    ...(includeAuthority && state.tradePlanFingerprint
      ? { expectedPlanFingerprint: state.tradePlanFingerprint }
      : {})
  });

  document.getElementById("tradeBtn").addEventListener("click", () =>
    runAction(async () => {
      const payload = buildTradePayload({ includeAuthority: true });
      if (payload.teamA === payload.teamB) throw new Error("Select two different teams.");
      const result = await api("/api/trade", { method: "POST", body: payload });
      const a = result.valuation?.[payload.teamA] || {};
      const b = result.valuation?.[payload.teamB] || {};
      const fairness = Math.max(0, 100 - Math.abs((a.delta || 0) - (b.delta || 0)) * 4);
      setTradeEvalText(`Trade accepted. ${payload.teamA} value swing ${a.delta || 0}, ${payload.teamB} value swing ${b.delta || 0}`);
      setTradeEvalCards({ fairness, capDeltaA: a.capDelta || 0, capDeltaB: b.capDelta || 0 });
      const controlledId = state.dashboard?.controlledTeamId;
      const mine = controlledId === payload.teamB ? b : a;
      const theirs = controlledId === payload.teamB ? a : b;
      const partner = controlledId === payload.teamB ? payload.teamA : payload.teamB;
      const tradeVerdict = (await import("./lib/rewardBeats.js")).presentTradeBeat({ myDelta: mine.delta, theirDelta: theirs.delta, partner });
      recordAchievementEvent("trade-committed", { valueEdge: tradeVerdict.edge, inbound: false });
      clearTradePackages({ keepMessage: true });
      await Promise.all([loadState(), loadRoster(), loadContractsTeam(), loadFreeAgency(), loadDepthChart(), loadTransactionLog(), loadPickAssets()]);
    }, "Executing trade...")
  );

  document.getElementById("clearTradePackageBtn").addEventListener("click", () => {
    clearTradePackages();
  });

  document.getElementById("inboundTradeOffersList")?.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-offer-action]");
    if (!button) return;
    const offerId = button.dataset.offerId;
    const action = button.dataset.offerAction;
    runAction(async () => {
      let result;
      try {
        result = await api("/api/trade-offers", { method: "POST", body: { offerId, action } });
      } catch (error) {
        // A stale offer (league changed since it was made) resolves itself
        // with an honest receipt — refresh so the resolution is visible.
        try {
          await loadTradeOffers();
        } catch {
          // The original response error below remains the surfaced failure.
        }
        throw error;
      }
      await markFirstSeasonObjective("answer-the-phone");
      if (action === "counter" && result.counterPrefill) {
        await applyCounterPrefill(result.counterPrefill);
        showToast("Counter loaded at the trade desk — reshape the package and evaluate.");
      } else if (action === "accept") {
        applyDashboard(result.state);
        const valuation = result.trade?.valuation || null;
        const myId = state.dashboard?.controlledTeamId;
        const rivalId = result.offer?.fromTeamId;
        if (valuation && valuation[myId] && valuation[rivalId]) {
          const beat = (await import("./lib/rewardBeats.js")).presentTradeBeat({
            myDelta: valuation[myId].delta,
            theirDelta: valuation[rivalId].delta,
            partner: rivalId,
            inbound: true
          });
          recordAchievementEvent("trade-committed", { valueEdge: beat.edge, inbound: true });
        } else {
          showToast("Trade completed — the rival's offer is now roster truth.");
          recordAchievementEvent("trade-committed", { valueEdge: 0, inbound: true });
        }
        await loadRoster();
      } else {
        showToast("Offer declined.");
      }
      await loadTradeOffers();
    }, "Responding to trade offer...");
  });

  ["tradeTeamA", "tradeTeamB"].forEach((id) => {
    document.getElementById(id).addEventListener("change", () =>
      runAction(async () => {
        if (id === "tradeTeamA") {
          state.tradeAssets.teamAPlayerIds = [];
          state.tradeAssets.teamAPickIds = [];
        } else {
          state.tradeAssets.teamBPlayerIds = [];
          state.tradeAssets.teamBPickIds = [];
        }
        state.tradePlanFingerprint = null;
        setTradeEvalText("Use evaluate to see cap/value impact.");
        setTradeEvalCards();
        await loadPickAssets();
      }, "Loading trade assets...")
    );
  });

  document.getElementById("evaluateTradeBtn").addEventListener("click", () =>
    runAction(async () => {
      const payload = buildTradePayload();
      if (payload.teamA === payload.teamB) throw new Error("Select two different teams.");
      // An evaluated refusal is useful feedback, not an execution receipt.
      // Clear any earlier authority before requesting a fresh read.
      state.tradePlanFingerprint = null;
      let result;
      try {
        result = await api("/api/trade/evaluate", { method: "POST", body: payload });
      } catch (error) {
        const refusal = error?.payload;
        if (!refusal || !["cap-failed", "valuation-failed"].includes(refusal.reasonCode)) throw error;
        result = refusal;
      }
      const { isDeliberateTradeEvaluation } = await import("./lib/firstSeasonContract.js");
      if (isDeliberateTradeEvaluation({ ...payload, controlledTeamId: state.dashboard?.controlledTeamId })) {
        await markFirstSeasonObjective("answer-the-phone");
      }
      if (result.ok === false) {
        const capRead = result.capAfter
          ? [payload.teamA, payload.teamB].map(team => `${team}: ${fmtMoney(result.capAfter[team])} remaining cap room`).join(" | ")
          : "Revise the package before asking the other club again.";
        setTradeEvalText(`Cannot execute: ${result.error} ${capRead}`);
        setTradeEvalCards();
        const breakdown = document.getElementById("tradeBreakdownCard");
        if (breakdown) breakdown.hidden = true;
        return;
      }
      state.tradePlanFingerprint = result.plan?.fingerprint || null;
      const a = result.valuation?.[payload.teamA] || {};
      const b = result.valuation?.[payload.teamB] || {};
      const fairness = Math.max(0, 100 - Math.abs((a.delta || 0) - (b.delta || 0)) * 4);
      setTradeEvalText(
        `${payload.teamA}: in ${Math.round(a.incomingValue ?? 0)} / out ${Math.round(a.outgoingValue ?? 0)} | ${payload.teamB}: in ${Math.round(b.incomingValue ?? 0)} / out ${Math.round(b.outgoingValue ?? 0)}`
      );
      setTradeEvalCards({ fairness, capDeltaA: a.capDelta || 0, capDeltaB: b.capDelta || 0 });
      // Show trade breakdown card (Session 8)
      renderTradeBreakdown({
        fairness,
        teamAPlayers: (state.tradeTeamARoster || []).filter((p) => (state.tradeAssets.teamAPlayerIds || []).includes(p.id)),
        teamBPlayers: (state.tradeTeamBRoster || []).filter((p) => (state.tradeAssets.teamBPlayerIds || []).includes(p.id)),
        teamAPicksValue: a.picksValue || 0,
        teamBPicksValue: b.picksValue || 0
      });
    }, "Evaluating trade...")
  );

  document.getElementById("tradeTeamARosterTable").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-trade-player-id]");
    if (!button) return;
    toggleTradeAsset("A", "player", button.dataset.tradePlayerId || "");
  });

  document.getElementById("tradeTeamBRosterTable").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-trade-player-id]");
    if (!button) return;
    toggleTradeAsset("B", "player", button.dataset.tradePlayerId || "");
  });

  document.getElementById("pickAssetsTable").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-trade-pick-id]");
    if (!button) return;
    toggleTradeAsset(button.dataset.tradePickSide || "A", "pick", button.dataset.tradePickId || "");
  });

  document.getElementById("loadContractsBtn").addEventListener("click", () =>
    runAction(loadContractsTeam, "Loading contracts...")
  );
  document.getElementById("contractsTeamSelect").addEventListener("change", () =>
    runAction(loadContractsTeam, "Loading contracts...")
  );

  document.getElementById("contractsResignBtn").addEventListener("click", () =>
    runAction(async () => {
      const player = getSelectedContractPlayer();
      if (!player) throw new Error("Select a player first.");
      await api("/api/contracts/resign", {
        method: "POST",
        body: {
          teamId: state.contractTeamId || state.dashboard?.controlledTeamId,
          playerId: player.id,
          years: Number(document.getElementById("contractYearsInput").value || 3)
        }
      });
      setContractActionText(`${player.name} re-signed successfully.`);
      await Promise.all([loadState(), loadRoster(), loadContractsTeam(), loadTransactionLog()]);
    }, "Re-signing...")
  );

  document.getElementById("contractsRestructureBtn").addEventListener("click", () =>
    runAction(async () => {
      const player = getSelectedContractPlayer();
      if (!player) throw new Error("Select a player first.");
      await api("/api/contracts/restructure", {
        method: "POST",
        body: {
          teamId: state.contractTeamId || state.dashboard?.controlledTeamId,
          playerId: player.id
        }
      });
      setContractActionText(`${player.name} restructured the current deal.`);
      await Promise.all([loadState(), loadRoster(), loadContractsTeam(), loadTransactionLog()]);
    }, "Restructuring...")
  );

  document.getElementById("franchiseTagBtn").addEventListener("click", () =>
    runAction(async () => {
      const player = getSelectedContractPlayer();
      if (!player) throw new Error("Select a player first.");
      await api("/api/contracts/franchise-tag", {
        method: "POST",
        body: {
          teamId: state.contractTeamId || state.dashboard?.controlledTeamId,
          playerId: player.id
        }
      });
      setContractActionText(`${player.name} was franchise tagged.`);
      await Promise.all([loadState(), loadRoster(), loadContractsTeam(), loadTransactionLog()]);
    }, "Applying franchise tag...")
  );

  document.getElementById("fifthOptionBtn").addEventListener("click", () =>
    runAction(async () => {
      const player = getSelectedContractPlayer();
      if (!player) throw new Error("Select a player first.");
      await api("/api/contracts/fifth-year-option", {
        method: "POST",
        body: {
          teamId: state.contractTeamId || state.dashboard?.controlledTeamId,
          playerId: player.id
        }
      });
      setContractActionText(`${player.name}'s fifth-year option was exercised.`);
      await Promise.all([loadState(), loadRoster(), loadContractsTeam(), loadTransactionLog()]);
    }, "Applying fifth-year option...")
  );

  document.getElementById("contractsNegotiateBtn").addEventListener("click", () =>
    runAction(async () => {
      const player = getSelectedContractPlayer();
      if (!player) throw new Error("Select a player first.");
      const response = await api("/api/contracts/negotiate", {
        method: "POST",
        body: {
          teamId: state.contractTeamId || state.dashboard?.controlledTeamId,
          playerId: player.id,
          years: Number(document.getElementById("contractYearsInput").value || 0) || null,
          salary: Number(document.getElementById("contractSalaryInput").value || 0) || null
        }
      });
      if (response.countered) {
        document.getElementById("contractYearsInput").value = response.counterOffer?.years || "";
        document.getElementById("contractSalaryInput").value = response.counterOffer?.salary || "";
        setContractActionText(
          `${player.name} countered at ${response.counterOffer?.years}y / ${fmtMoney(response.counterOffer?.salary || 0)}. Morale ${response.morale}, motivation ${response.motivation}.`
        );
      } else {
        // S101 — this reported "accepted the offer" unconditionally, including when
        // the engine had signed a smaller deal than the one offered. State the
        // terms that were actually signed.
        const signedYears = response.appliedYears ?? null;
        const signedSalary = response.appliedSalary ?? null;
        const adjusted = response.adjustedReason === "cap-room";
        const terms = signedYears && signedSalary ? `${signedYears}y / ${fmtMoney(signedSalary)}` : null;
        setContractActionText(
          adjusted && terms
            ? `${player.name} signed for ${terms} — below your offer, limited by cap room. Morale ${response.morale}, motivation ${response.motivation}.`
            : terms
              ? `${player.name} accepted ${terms}. Morale ${response.morale}, motivation ${response.motivation}.`
              : `${player.name} accepted the offer. Morale ${response.morale}, motivation ${response.motivation}.`
        );
      }
      await Promise.all([loadState(), loadRoster(), loadContractsTeam(), loadTransactionLog(), loadNegotiations(state.contractTeamId)]);
    }, "Negotiating contract...")
  );

  document.getElementById("negotiationTable").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-negotiate-id]");
    if (!button) return;
    setSelectedContractPlayer(button.dataset.negotiateId || "");
  });

  document.getElementById("tagEligibleTable").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-contract-fill]");
    if (!button) return;
    const playerId = button.dataset.playerId || "";
    setSelectedContractPlayer(playerId);
    updateContractPreview();
  });

  document.getElementById("optionEligibleTable").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-contract-fill]");
    if (!button) return;
    const playerId = button.dataset.playerId || "";
    setSelectedContractPlayer(playerId);
    updateContractPreview();
  });
  document.getElementById("expiringTable").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-contract-select]");
    if (!button) return;
    setSelectedContractPlayer(button.dataset.contractSelect || "");
  });
  document.getElementById("contractsRosterTable").addEventListener("click", (event) => {
    const selectButton = event.target.closest("button[data-contract-select]");
    if (selectButton) {
      setSelectedContractPlayer(selectButton.dataset.contractSelect || "");
      return;
    }
    const actionButton = event.target.closest("button[data-contract-action]");
    if (!actionButton) return;
    const playerId = actionButton.dataset.playerId || "";
    setSelectedContractPlayer(playerId, { preserveInputs: true });
    if (actionButton.dataset.contractAction === "trade") {
      queueTradePlayer(playerId);
      return;
    }
    if (actionButton.dataset.contractAction === "block") {
      toggleTradeBlockPlayer(playerId);
      setContractActionText(state.tradeBlockIds.includes(playerId) ? "Added to trade block." : "Removed from trade block.");
    }
  });
  document.getElementById("tradeBlockTable").addEventListener("click", (event) => {
    const actionButton = event.target.closest("button[data-contract-action]");
    if (!actionButton) return;
    const playerId = actionButton.dataset.playerId || "";
    if (actionButton.dataset.contractAction === "trade") {
      queueTradePlayer(playerId);
      return;
    }
    toggleTradeBlockPlayer(playerId);
    setContractActionText("Removed from trade block.");
  });
  document.getElementById("contractsTradeBtn").addEventListener("click", () => {
    const player = getSelectedContractPlayer();
    if (!player) return;
    queueTradePlayer(player.id);
  });
  document.getElementById("contractsTradeBlockBtn").addEventListener("click", () => {
    const player = getSelectedContractPlayer();
    if (!player) return;
    toggleTradeBlockPlayer(player.id);
    setContractActionText(state.tradeBlockIds.includes(player.id) ? `${player.name} added to the trade block.` : `${player.name} removed from the trade block.`);
  });

  document.getElementById("loadDepthBtn").addEventListener("click", () => runAction(loadDepthChart, "Loading depth chart..."));
  ["depthTeamSelect", "depthPositionSelect"].forEach((id) => {
    document.getElementById(id).addEventListener("change", () => runAction(loadDepthChart, "Loading depth chart..."));
  });
  document.getElementById("saveDepthBtn").addEventListener("click", () =>
    runAction(async () => {
      const board = await import("./lib/depthBoard.js");
      await board.saveDepthBoard();
    }, "Saving depth chart...")
  );
  document.getElementById("depthTable").addEventListener("depth-saved", () => markFirstSeasonObjective("depth-chart"));

  document.getElementById("prepareDraftBtn").addEventListener("click", () =>
    runAction(async () => {
      await api("/api/draft/prepare", { method: "POST", body: {} });
      await Promise.all([loadState(), loadDraftState(), loadScouting(), loadCalendar()]);
    }, "Preparing draft...")
  );

  document.getElementById("cpuDraftBtn").addEventListener("click", () =>
    runAction(async () => {
      await api("/api/draft/cpu", { method: "POST", body: { picks: 224, untilUserPick: true } });
      await Promise.all([loadState(), loadDraftState(), loadScouting(), loadRoster(), loadTransactionLog()]);
    }, "Running CPU draft...")
  );

  document.getElementById("cpuDraftAllBtn").addEventListener("click", () =>
    runAction(async () => {
      await api("/api/draft/cpu", { method: "POST", body: { picks: 224, untilUserPick: false } });
      await Promise.all([loadState(), loadDraftState(), loadScouting(), loadRoster(), loadTransactionLog()]);
    }, "Finishing draft...")
  );

  document.getElementById("cpuDraftOneBtn").addEventListener("click", () =>
    runAction(async () => {
      await api("/api/draft/cpu", { method: "POST", body: { picks: 1, untilUserPick: false } });
      await Promise.all([loadState(), loadDraftState(), loadScouting(), loadRoster(), loadTransactionLog()]);
    }, "Simulating one pick...")
  );

  document.getElementById("userPickBtn").addEventListener("click", () =>
    runAction(async () => {
      if (!state.selectedDraftProspectId) throw new Error("Select a prospect first.");
      const prospect = (state.draftState?.available || []).find((p) => p.id === state.selectedDraftProspectId);
      const draftBefore = state.draftState;
      await api("/api/draft/user-pick", {
        method: "POST",
        body: { playerId: state.selectedDraftProspectId }
      });
      const verdict = (await import("./lib/rewardBeats.js")).presentDraftPickBeat(prospect, draftBefore);
      recordAchievementEvent("draft-pick", { grade: prospect?.grade, verdict: verdict.verdict });
      await Promise.all([loadState(), loadDraftState(), loadScouting(), loadRoster(), loadTransactionLog()]);
    }, "Submitting user pick...")
  );

  document.getElementById("draftTab").addEventListener("click", async (event) => {
    const selectButton = event.target.closest("button[data-draft-select-id]");
    if (selectButton) {
      state.selectedDraftProspectId = selectButton.dataset.draftSelectId || null;
      renderDraft();
      const action = document.getElementById("userPickBtn");
      action.focus({ preventScroll: true });
      action.scrollIntoView({ block: "center" });
      return;
    }
    const button = event.target.closest("button[data-draft-player-id]");
    if (!button) return;
    const prospectId = button.dataset.draftPlayerId || null;
    state.selectedDraftProspectId = prospectId;
    // Draft Day Broadcast Reveal
    const prospect = (state.draftState?.available || []).find((p) => p.id === prospectId);
    const teamName = state.dashboard?.controlledTeam?.name || state.dashboard?.controlledTeamId || "Your Team";
    await new Promise((resolve) => showDraftPickReveal(prospect, teamName, resolve));
    const draftBefore = state.draftState;
    runAction(async () => {
      await api("/api/draft/user-pick", {
        method: "POST",
        body: { playerId: button.dataset.draftPlayerId }
      });
      const verdict = (await import("./lib/rewardBeats.js")).presentDraftPickBeat(prospect, draftBefore);
      recordAchievementEvent("draft-pick", { grade: prospect?.grade, verdict: verdict.verdict });
      await Promise.all([loadState(), loadDraftState(), loadScouting(), loadRoster(), loadTransactionLog()]);
    }, "Drafting player...");
  });

  document.getElementById("draftWarRoomPanel").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-on-clock-action]");
    if (!button) return;
    const action = button.dataset.onClockAction;
    runAction(async () => {
      const market = state.draftState?.onClockTradeMarket || null;
      const offer = market?.offers?.find((entry) => entry.id === button.dataset.offerId) || null;
      if (action !== "decline") {
        const review = await confirmOnClockTradeAction({ action, offer, marketFingerprint: button.dataset.offerFingerprint });
        if (!review) {
          showToast("Live-pick trade canceled; the selection remains yours.");
          return;
        }
      }
      const result = await api("/api/draft/on-clock-trade", {
        method: "POST",
        body: {
          action,
          offerId: button.dataset.offerId,
          expectedFingerprint: button.dataset.offerFingerprint
        }
      });
      if (action === "decline") showToast("Offer declined; the live board remains yours.");
      else if (result.accepted) showToast(`${action === "counter" ? "Counter accepted" : "Trade accepted"} — the rival made the live pick and your return is on the books.`);
      else showToast(result.error || "The rival declined the counter; no assets moved.");
      await Promise.all([loadState(), loadDraftState(), loadScouting(), loadRoster(), loadTransactionLog()]);
    }, action === "decline" ? "Declining offer..." : action === "counter" ? "Sending counter..." : "Accepting trade...");
  });

  document.getElementById("loadScoutingBtn").addEventListener("click", () =>
    runAction(loadScouting, "Loading scouting board...")
  );

  document.getElementById("lockBoardBtn").addEventListener("click", () =>
    runAction(async () => {
      await api("/api/scouting/lock-board", {
        method: "POST",
        body: {
          teamId: state.dashboard?.controlledTeamId,
          playerIds: state.scoutingBoardDraft.slice(0, 20)
        }
      });
      await loadScouting();
    }, "Locking board...")
  );
  document.getElementById("scoutingFocusSelect").addEventListener("change", () => renderScoutingSpotlight());
  document.getElementById("scoutingTab").addEventListener("click", (event) => {
    const scoutButton = event.target.closest("button[data-scout-player-id]");
    if (scoutButton) {
      const wasFocused = scoutButton === document.activeElement;
      runAction(async () => {
        await api("/api/scouting/allocate", {
          method: "POST",
          body: {
            teamId: state.dashboard?.controlledTeamId,
            playerId: scoutButton.dataset.scoutPlayerId,
            points: Number(scoutButton.dataset.scoutSpend || document.getElementById("scoutPointsInput").value || 10)
          }
        });
        await loadScouting();
      }, "Scouting prospect...", { key: "scout-visit", controls: ["scoutSpotlightBtn", "scoutingFocusSelect", "scoutPointsInput"] }).then(() => {
        if (!wasFocused || document.activeElement !== document.body || state.activeTab !== "scoutingTab") return;
        const replacement = [...document.querySelectorAll("#scoutingTab button[data-scout-player-id]")]
          .find((button) => button.id === scoutButton.id && button.dataset.scoutPlayerId === scoutButton.dataset.scoutPlayerId);
        (replacement || document.getElementById("scoutingFocusSelect"))?.focus();
      });
      return;
    }

    const toggleButton = event.target.closest("button[data-board-toggle]");
    if (toggleButton) {
      const playerId = toggleButton.dataset.playerId;
      if (toggleButton.dataset.boardToggle === "add") {
        if (!state.scoutingBoardDraft.includes(playerId) && state.scoutingBoardDraft.length < 20) {
          state.scoutingBoardDraft = [...state.scoutingBoardDraft, playerId];
        }
      } else {
        state.scoutingBoardDraft = state.scoutingBoardDraft.filter((id) => id !== playerId);
      }
      renderScouting();
      return;
    }

    const moveButton = event.target.closest("button[data-board-move]");
    if (moveButton) {
      const delta = moveButton.dataset.boardMove === "up" ? -1 : 1;
      state.scoutingBoardDraft = moveIdWithinList(state.scoutingBoardDraft, moveButton.dataset.playerId, delta);
      renderScouting();
    }
  });

  document.getElementById("scopeFilter").addEventListener("change", () =>
    runAction(async () => {
      updateStatsControls();
      await loadStats();
    }, "Loading stats...")
  );
  ["categoryFilter", "positionFilter", "statsTeamFilter", "yearFilter"].forEach((id) => {
    document.getElementById(id).addEventListener("change", () => runAction(loadStats, "Loading stats..."));
  });
  document.getElementById("statsSeasonTypeFilter").addEventListener("change", () => runAction(loadStats, "Loading stats..."));
  document.getElementById("playerSeasonTypeFilter").addEventListener("change", () => {
    if (!state.activePlayerId) return;
    runAction(() => loadPlayerModal(state.activePlayerId), "Loading player...");
  });
  document.getElementById("statsVirtualizedToggle").addEventListener("change", () => applyStatsSort());
  document.getElementById("statsColumnFilters").addEventListener("change", (event) => {
    const input = event.target.closest("input[data-stats-column]");
    if (!input) return;
    const column = input.dataset.statsColumn;
    const next = new Set(state.statsHiddenColumns);
    if (input.checked) next.delete(column);
    else next.add(column);
    saveStatsHiddenColumns([...next]);
    applyStatsSort();
  });
  document.getElementById("comparePlayersBtn").addEventListener("click", () =>
    runAction(loadComparePlayers, "Comparing players...")
  );
  document.getElementById("searchComparePlayersBtn").addEventListener("click", () =>
    runAction(searchComparePlayers, "Searching players...")
  );
  document.getElementById("comparePlayerSearchTable").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-compare-player-toggle]");
    if (!button) return;
    const playerId = button.dataset.comparePlayerToggle || "";
    const current = state.comparePlayerIds.includes(playerId)
      ? state.comparePlayerIds.filter((id) => id !== playerId)
      : uniqueIds([...state.comparePlayerIds, playerId]).slice(0, 8);
    state.comparePlayerIds = current;
    renderCompareSearchResults();
    void loadComparePlayers();
  });

  document.getElementById("leadersCategory").addEventListener("change", () => {
    renderLeaders();
  });

  document.getElementById("prevScheduleWeekBtn").addEventListener("click", () =>
    runAction(() => loadScheduleWeek((state.scheduleWeek || state.dashboard?.currentWeek || 1) - 1), "Loading schedule...")
  );

  document.getElementById("nextScheduleWeekBtn").addEventListener("click", () =>
    runAction(() => loadScheduleWeek((state.scheduleWeek || state.dashboard?.currentWeek || 1) + 1), "Loading schedule...")
  );

  document.getElementById("loadCalendarBtn").addEventListener("click", () =>
    runAction(loadCalendar, "Loading calendar...")
  );

  document.getElementById("calendarYearFilter").addEventListener("change", () =>
    runAction(loadCalendar, "Loading calendar year...")
  );

  document.getElementById("calendarWeekFilter").addEventListener("change", () => {
    state.calendarWeek = Number(document.getElementById("calendarWeekFilter").value || 1);
    callAppIsland("history", "renderCalendar");
  });

  document.getElementById("loadTxBtn").addEventListener("click", () =>
    runAction(loadTransactionLog, "Loading transaction log...")
  );
  ["txTeamFilter", "txTypeFilter", "txYearFilter"].forEach((id) => {
    document.getElementById(id).addEventListener("change", () => runAction(loadTransactionLog, "Loading transaction log..."));
  });

  document.getElementById("loadAnalyticsBtn").addEventListener("click", () =>
    runAction(loadAnalytics, "Loading analytics...")
  );

  document.getElementById("analyticsYearFilter").addEventListener("change", () =>
    runAction(loadAnalytics, "Loading analytics...")
  );
  document.getElementById("analyticsTeamFilter").addEventListener("change", () =>
    runAction(loadAnalytics, "Loading analytics...")
  );

  document.getElementById("saveSettingsBtn").addEventListener("click", () =>
    runAction(async () => {
      // A difficulty-preset change must own its levers: when the preset is
      // switching, the raw multiplier inputs (still showing old-preset values)
      // are omitted so the new preset's patch applies unclobbered.
      const nextPreset = document.getElementById("settingDifficultyPreset")?.value;
      const presetChanging = nextPreset && nextPreset !== state.leagueSettings?.difficultyPreset;
      const payload = await api("/api/settings", {
        method: "POST",
        body: {
          allowInjuries: document.getElementById("settingAllowInjuries").checked,
          autoProgressOffseason: document.getElementById("settingAutoOffseason").checked,
          enableOwnerMode: document.getElementById("settingEnableOwnerMode").checked,
          enableNarratives: document.getElementById("settingEnableNarratives").checked,
          enableCompPicks: document.getElementById("settingEnableCompPicks").checked,
          enableChemistry: document.getElementById("settingEnableChemistry").checked,
          retirementWinningRetention: document.getElementById("settingRetirementWinningRetention").checked,
          retiredNumberRequireRetiredPlayer: document.getElementById("settingRetiredNumberRequireRetiredPlayer").checked,
          retiredNumberRequireHallOfFame: document.getElementById("settingRetiredNumberRequireHallOfFame").checked,
          retirementOverrideMinWinningPct: Number(document.getElementById("settingRetirementMinWinPct").value || 0.55),
          hallOfFameInductionScoreMin: Number(document.getElementById("settingHallOfFameInductionScoreMin").value || 450),
          hallOfFameMaxClassSize: Number(document.getElementById("settingHallOfFameMaxClassSize")?.value || 6),
          hallOfFameYearsRetiredMin: Number(document.getElementById("settingHallOfFameYearsRetiredMin").value || 0),
          retiredNumberCareerAvMin: Number(document.getElementById("settingRetiredNumberCareerAvMin").value || 0),
          eraProfile: document.getElementById("settingEraProfile").value,
          difficultyPreset: nextPreset || undefined,
          adaptiveDifficulty: document.getElementById("settingAdaptiveDifficulty")?.checked ?? undefined,
          injuryRateMultiplier: presetChanging ? undefined : Number(document.getElementById("settingInjuryRate").value || 1),
          capGrowthRate: Number(document.getElementById("settingCapGrowth").value || 0.045),
          cpuTradeAggression: presetChanging ? undefined : Number(document.getElementById("settingTradeAggression").value || 0.5)
        }
      });
      state.leagueSettings = payload.settings || state.leagueSettings;
      callAppIsland("settings", "applySettingsControls");
      applyDashboard(payload.state);
    }, "Saving settings...")
  );

  document.getElementById("ownerTeamSelect").addEventListener("change", () =>
    runAction(loadOwner, "Loading owner...")
  );
  document.getElementById("loadOwnerBtn").addEventListener("click", () =>
    runAction(loadOwner, "Loading owner...")
  );
  document.getElementById("saveOwnerBtn").addEventListener("click", () =>
    runAction(async () => {
      await api("/api/owner", {
        method: "POST",
        body: {
          teamId: document.getElementById("ownerTeamSelect").value || state.dashboard?.controlledTeamId,
          ticketPrice: Number(document.getElementById("ownerTicketPriceInput").value || 0) || null,
          staffBudget: Number(document.getElementById("ownerStaffBudgetInput").value || 0) || null
        }
      });
      await Promise.all([loadState(), loadOwner(), loadTransactionLog()]);
    }, "Saving owner settings...")
  );
  // S93 — facility level is bought through the priced market, never typed in.
  document.getElementById("investFacilityBtn").addEventListener("click", () =>
    runAction(async () => {
      await api("/api/facilities/invest", {
        method: "POST",
        body: {
          teamId: document.getElementById("ownerTeamSelect").value || state.dashboard?.controlledTeamId,
          facility: document.getElementById("facilityInvestSelect").value || "training",
          points: Number(document.getElementById("facilityInvestPoints").value || 1) || 1
        }
      });
      await Promise.all([loadState(), loadOwner(), loadTransactionLog()]);
    }, "Breaking ground on facilities...")
  );

  document.getElementById("loadObservabilityBtn").addEventListener("click", () =>
    runAction(loadObservability, "Loading metrics...")
  );
  document.getElementById("retryClientDiagnosticsBtn")?.addEventListener("click", () =>
    runAction(async () => {
      const result = await retryClientDiagnostics();
      callAppIsland("settings", "renderObservability");
      showToast(`${result.recovered} client surface${result.recovered === 1 ? "" : "s"} recovered.`);
    }, "Reloading panels that failed...")
  );
  document.getElementById("clearClientDiagnosticsBtn")?.addEventListener("click", () => {
    clearClientDiagnostics();
    callAppIsland("settings", "renderObservability");
    showToast("Diagnostics cleared.");
  });
  document.getElementById("loadPersistenceBtn").addEventListener("click", () =>
    runAction(loadPersistence, "Loading persistence...")
  );
  document.getElementById("runCalibrationJobBtn").addEventListener("click", () =>
    runAction(async () => {
      await api("/api/calibration/jobs", {
        method: "POST",
        body: { year: state.dashboard?.currentYear, samples: 40, label: "ui-run" }
      });
      await loadCalibrationJobs();
    }, "Running calibration job...")
  );
  document.getElementById("runRealismVerifyBtn").addEventListener("click", () =>
    runAction(runRealismVerification, "Running 10-20 year realism verification...")
  );
  document.getElementById("loadPipelineBtn").addEventListener("click", () =>
    runAction(loadPipeline, "Loading pipeline...")
  );
  document.getElementById("advancePipelineBtn").addEventListener("click", () =>
    runAction(async () => {
      await api("/api/offseason/advance", { method: "POST", body: {} });
      await Promise.all([loadState(), loadPipeline(), loadRoster(), loadNews()]);
    }, "Advancing pipeline...")
  );

  document.getElementById("staffTeamSelect").addEventListener("change", () =>
    runAction(loadStaff, "Loading staff...")
  );

  // S63 — this button used to post four raw numbers straight into the
  // simulation. Ability is now hired through the coaching market; only the
  // cosmetic rename remains here.
  document.getElementById("updateStaffBtn").addEventListener("click", () =>
    runAction(async () => {
      const name = document.getElementById("staffNameInput").value.trim();
      if (!name) throw new Error("Enter a name to rename this staffer.");
      const payload = await api("/api/staff", {
        method: "POST",
        body: {
          teamId: document.getElementById("staffTeamSelect").value || state.dashboard?.controlledTeamId,
          role: document.getElementById("staffRoleSelect").value,
          name
        }
      });
      state.staffState = payload.team || state.staffState;
      callAppIsland("settings", "renderStaff");
      applyDashboard(payload.state);
      await loadCoachingMarket();
    }, "Renaming staff...")
  );

  document.getElementById("staffRoleSelect")?.addEventListener("change", () =>
    runAction(() => loadCoachingMarket(), "Loading coaching market...")
  );

  initCoachingMarketPanel(({ action, role, candidateId }) => {
    const teamId = document.getElementById("staffTeamSelect").value || state.dashboard?.controlledTeamId;
    return runAction(async () => {
      const { applyCoachingMarketAction } = await import("./lib/coachingMarketPanel.js");
      await applyCoachingMarketAction({ teamId, action, role, candidateId });
    }, action === "fire" ? "Parting ways..." : "Hiring...");
  });

  document.getElementById("startSimJobBtn").addEventListener("click", () =>
    runAction(async () => {
      const seasons = Number(document.getElementById("jobSeasonsInput").value || 10);
      await api("/api/jobs/simulate", { method: "POST", body: { seasons } });
      await loadSimJobs();
    }, "Starting simulation job...")
  );
  document.getElementById("refreshJobsBtn").addEventListener("click", () =>
    runAction(loadSimJobs, "Refreshing jobs...")
  );

  document.getElementById("prevStatsPageBtn").addEventListener("click", () => {
    state.statsPage = Math.max(1, state.statsPage - 1);
    applyStatsSort();
  });

  document.getElementById("nextStatsPageBtn").addEventListener("click", () => {
    const totalPages = Math.max(1, Math.ceil(state.statsRows.length / state.statsPageSize));
    state.statsPage = Math.min(totalPages, state.statsPage + 1);
    applyStatsSort();
  });

  document.getElementById("loadPlayerTimelineBtn").addEventListener("click", () =>
    runAction(loadPlayerTimeline, "Loading player history...")
  );
  document.querySelectorAll("[data-history-view]").forEach((button) => {
    button.addEventListener("click", () => {
      callAppIsland("history", "setHistoryView", button.dataset.historyView || "season-awards");
    });
  });
  document.getElementById("decisionArchiveYearSelect")?.addEventListener("change", () => {
    state.selectedDecisionArchiveYear = Number(document.getElementById("decisionArchiveYearSelect")?.value || 0) || null;
    callAppIsland("history", "renderDecisionArchive");
  });

  document.getElementById("historyAwardYearSelect").addEventListener("change", () => {
    state.selectedAwardsYear = Number(document.getElementById("historyAwardYearSelect").value || 0) || null;
    callAppIsland("history", "renderRecordsAndHistory");
  });
  document.getElementById("searchPlayerTimelineBtn").addEventListener("click", () =>
    runAction(searchHistoryPlayers, "Searching player history...")
  );
  document.getElementById("playerTimelineSearchTable").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-history-player-select]");
    if (!button) return;
    const player =
      state.historyPlayerSearchResults.find((entry) => entry.id === (button.dataset.historyPlayerSelect || "")) || null;
    callAppIsland("history", "setSelectedHistoryPlayer", player);
    callAppIsland("history", "renderPlayerTimelineSearchResults");
  });
  document.getElementById("loadTeamHistoryBtn").addEventListener("click", () => runAction(loadTeamHistory, "Loading team history..."));
  document.getElementById("retireSelectedJerseyBtn").addEventListener("click", () =>
    runAction(retireSelectedJersey, "Retiring jersey number...")
  );

  document.getElementById("saveBtn").addEventListener("click", () =>
    runAction(async () => {
      const slot = document.getElementById("saveSlotInput").value.trim();
      await api("/api/saves/save", { method: "POST", body: { slot } });
      await loadSaves();
    }, "Saving league...")
  );

  document.getElementById("loadBtn").addEventListener("click", () =>
    runAction(async () => {
      const slot = document.getElementById("saveSlotInput").value.trim();
      const payload = await api("/api/saves/load", { method: "POST", body: { slot } });
      applyDashboard(payload.state);
      await Promise.all([
        loadRoster(),
        loadFreeAgency(),
        loadStats(),
        loadDraftState(),
        loadScouting(),
        loadDepthChart(),
        loadQa(),
        loadTeamHistory(),
        loadSaves(),
        loadCalendar(),
        loadTransactionLog(),
        loadOwner(),
        loadPipeline(),
        loadObservability(),
        loadCalibrationJobs(),
        loadSimJobs()
      ]);
    }, "Loading save...")
  );

  document.getElementById("deleteSaveBtn").addEventListener("click", () =>
    runAction(async () => {
      const slot = document.getElementById("saveSlotInput").value.trim();
      await api("/api/saves/delete", { method: "POST", body: { slot } });
      await loadSaves();
    }, "Deleting save...")
  );

  document.getElementById("exportSnapshotBtn").addEventListener("click", () =>
    runAction(exportSnapshot, "Exporting snapshot...")
  );
  document.getElementById("saveTransferBtn")?.addEventListener("click", () => runAction(async () => {
    const [transfer, telemetry] = await Promise.all([import("./lib/saveTransfer.js"), import("./lib/communityTelemetry.js")]);
    transfer.openSaveTransfer({ api, runAction, endpoint: telemetry.statsEndpoint(""), afterImport: async (payload) => { applyDashboard(payload.state); await refreshEverything(); } });
  }, "Opening transfer..."));
  const snapshotInput = document.getElementById("snapshotImportInput");
  const snapshotConfirm = document.getElementById("snapshotImportConfirm");
  let snapshotFile = null;
  const closeSnapshotConfirm = () => {
    snapshotFile = null;
    snapshotConfirm.classList.add("hidden");
    closeModal(snapshotConfirm);
  };
  document.getElementById("importSnapshotBtn").addEventListener("click", () => snapshotInput.click());
  snapshotInput.addEventListener("change", () => {
    const [file] = snapshotInput.files || [];
    snapshotInput.value = "";
    if (!file) return;
    snapshotFile = file;
    document.getElementById("snapshotImportFileName").textContent = file.name;
    snapshotConfirm.classList.remove("hidden");
    openModal(snapshotConfirm, { onClose: closeSnapshotConfirm });
  });
  document.getElementById("snapshotImportCancel").addEventListener("click", closeSnapshotConfirm);
  document.getElementById("snapshotImportReplace").addEventListener("click", () => {
    const file = snapshotFile;
    closeSnapshotConfirm();
    if (!file) return;
    runAction(() => importSnapshot(file), "Importing snapshot...", {
      key: "snapshot-import",
      controls: ["importSnapshotBtn", "snapshotImportInput", "loadBtn", "gistImportBtn", "saveTransferReceiveBtn", "saveTransferConfirmBtn"]
    });
  });

  document.getElementById("loadQaBtn").addEventListener("click", () => runAction(loadQa, "Loading QA report..."));

  document.addEventListener("click", (event) => {
    const button = event.target.closest?.(".body-program-btn");
    if (button) runAction(() => import("./lib/playerFrameCard.js").then((m) => m.applyBodyProgramChoice(button, { api, applyDashboard, showToast })), "Setting offseason program...");
  });

  document.getElementById("rehabCommandCenter")?.addEventListener("click", (event) => {
    const button = event.target.closest(".rehab-plan-btn");
    if (!button) return;
    runAction(async () => {
      const payload = await api("/api/injuries/rehab-plan", {
        method: "POST",
        body: {
          teamId: state.dashboard?.controlledTeamId,
          playerId: button.dataset.playerId,
          plan: button.dataset.plan
        }
      });
      applyDashboard(payload.state);
      showToast(payload.receipt?.label + ": " + payload.receipt?.playerName);
    }, "Updating rehab plan...");
  });

  document.getElementById("gistSyncSaveTokenBtn")?.addEventListener("click", () => {
    const input = document.getElementById("gistTokenInput");
    const tok = input?.value?.trim();
    const result = saveToken(tok);
    if (!result.ok) {
      setStatus(result.error);
      return;
    }
    if (input) {
      input.value = "";
      input.placeholder = tok ? "Token available for this tab" : "Paste token for this tab";
    }
    const button = document.getElementById("gistSyncSaveTokenBtn");
    if (button) button.textContent = tok ? "Clear Token" : "Use Token This Tab";
    setStatus(tok ? "GitHub token available for this tab only." : "Token cleared.");
  });
  document.getElementById("gistExportBtn")?.addEventListener("click", () =>
    runAction(async () => {
      const token = getSavedToken();
      if (!token) { setStatus("Set your GitHub token first."); return; }
      const snap = await api("/api/snapshot/export");
      const passphraseInput = document.getElementById("gistPassphraseInput");
      const passphrase = passphraseInput?.value || "";
      const { gistId, url, protection } = await (await loadUiIsland("exports")).gist.exportToGist(
        snap,
        token,
        undefined,
        { passphrase }
      );
      if (passphraseInput) passphraseInput.value = "";
      setStatus(`Saved to Gist: ${gistId}`);
      const protectionLabel = protection === "authenticated"
        ? "passphrase-authenticated"
        : "corruption checksum added (not authenticated)";
      callAppIsland("settings", "renderGistSyncStatus", `✅ Exported (${protectionLabel}) — <a href="${url}" target="_blank" rel="noopener">Open Gist</a>`);
      callAppIsland("settings", "renderGistList");
    }, "Uploading to Gist…")
  );
  document.getElementById("gistImportBtn")?.addEventListener("click", () =>
    runAction(async () => {
      const token = getSavedToken();
      const gistId = document.getElementById("gistIdInput")?.value?.trim() || getSavedGistId();
      if (!gistId) { setStatus("Enter a Gist ID to import."); return; }
      const passphraseInput = document.getElementById("gistPassphraseInput");
      const passphrase = passphraseInput?.value || "";
      const { snapshot, integrity } = await (await loadUiIsland("exports")).gist.importFromGist(
        gistId,
        token,
        { passphrase }
      );
      if (passphraseInput) passphraseInput.value = "";
      await api("/api/snapshot/inspect", { method: "POST", body: { snapshot } });
      await api("/api/snapshot/import", { method: "POST", body: { snapshot } });
      await loadState();
      if (integrity === "legacy-unverified") {
        setStatus("Imported legacy Gist save (no integrity sidecar — unverified).");
        callAppIsland("settings", "renderGistSyncStatus", "⚠️ Imported an unverified legacy save — no integrity sidecar was present. Re-export to add one.");
      } else if (integrity === "authenticated") {
        setStatus("Imported from Gist.");
        callAppIsland("settings", "renderGistSyncStatus", "✅ Imported successfully (passphrase authentication verified).");
      } else {
        setStatus("Imported from Gist.");
        callAppIsland("settings", "renderGistSyncStatus", "✅ Imported after corruption check (checksum is not authentication).");
      }
    }, "Importing from Gist…")
  );
  document.getElementById("gistListBtn")?.addEventListener("click", () => callAppIsland("settings", "renderGistList"));

  document.getElementById("runOpeningContractBtn")?.addEventListener("click", () => {
    if (state.dashboard?.startScenarioReceipt) {
      showToast("Your Opening Contract is already declared — see the summary on Overview.");
      return;
    }
    document.dispatchEvent(new CustomEvent("vsfgm:run-opening-contract"));
  });

  document.getElementById("refreshRewindBtn")?.addEventListener("click", () =>
    observeBackgroundTask(() => invokeUiIsland("settings", "loadRewindHistory"), {
      surface: "action",
      operation: "refresh-rewind-history",
      authorityKey: dashboardAuthorityKey(state.dashboard),
      onError: presentActionError
    })
  );
  document.getElementById("manualRewindSnapshotBtn")?.addEventListener("click", async () => {
    await api("/api/rewind/snapshot", { method: "POST", body: { label: "Manual snapshot" } });
    await invokeUiIsland("settings", "loadRewindHistory");
  });

  const openCommandPalette = () => {
    const modal = document.getElementById("commandPalette");
    modal.classList.remove("hidden");
    openManagedModal("commandPalette", closeCommandPalette);
    document.getElementById("commandInput").focus();
    callAppIsland("settings", "renderCommandPalette");
  };
  const closeCommandPalette = () => {
    const modal = document.getElementById("commandPalette");
    modal.classList.add("hidden");
    closeModal(modal);
  };
  document.getElementById("closeCommandPaletteBtn")?.addEventListener("click", closeCommandPalette);
  document.getElementById("openGuideBtn")?.addEventListener("click", () => openGuideModal());
  for (const button of document.querySelectorAll("[data-guide-view]")) {
    button.addEventListener("click", () => selectGuideView(button.dataset.guideView));
  }
  document.getElementById("closeGuideModalBtn")?.addEventListener("click", closeGuideModal);

  document.addEventListener("keydown", (event) => {
    // No shortcut may act on the franchise behind an open modal.
    if (hasOpenModal()) return;
    if (event.key === "Escape") {
      closeCommandPalette();
      closePlayerModal();
      closeBoxScoreModal();
      closeGuideModal();
      return;
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      openCommandPalette();
      return;
    }
    const tag = document.activeElement?.tagName;
    const editable = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
    if (editable) return;
    if (event.key.toLowerCase() === "r" && !event.ctrlKey && !event.metaKey && !event.altKey) {
      document.getElementById("refreshBtn").click();
      return;
    }
    if (event.key === "?" || (event.key === "/" && event.shiftKey)) {
      callAppIsland("settings", "openShortcutsModal");
      return;
    }
    if (event.key.toLowerCase() === "w" && !event.ctrlKey && !event.metaKey) {
      document.getElementById("advanceWeekBtn")?.click();
      return;
    }
    if (event.key.toLowerCase() === "n" && !event.ctrlKey && !event.metaKey) {
      const ticker = document.getElementById("newsTicker");
      if (ticker?.hidden) renderNewsTicker();
      else if (ticker) ticker.hidden = true;
      return;
    }
    if (/^[1-9]$/.test(event.key) && !event.ctrlKey && !event.metaKey) {
      const idx = parseInt(event.key, 10) - 1;
      const tabs = document.querySelectorAll(".menu-btn[data-tab]");
      if (tabs[idx]) { tabs[idx].click(); }
      return;
    }
  });


  document.addEventListener("click", (event) => {
    const agentBtn = event.target.closest("button[data-agent-player-id]");
    if (agentBtn) {
      openAgentModal(agentBtn.dataset.agentPlayerId);
      return;
    }
    const agentModal = document.getElementById("agentNegotiationModal");
    if (event.target === agentModal) { closeAgentModal(); return; }
    const shortcutsModal = document.getElementById("shortcutsModal");
    if (event.target === shortcutsModal) { callAppIsland("settings", "closeShortcutsModal"); return; }
    const playerButton = event.target.closest("button.link-btn[data-player-id]");
    if (playerButton) {
      runAction(() => loadPlayerModal(playerButton.dataset.playerId), "Loading player...");
      return;
    }
    const boxScoreTabButton = event.target.closest("button[data-boxscore-tab]");
    if (boxScoreTabButton) {
      setBoxScoreTab(boxScoreTabButton.dataset.boxscoreTab);
      return;
    }
    const modal = document.getElementById("playerModal");
    if (event.target === modal) closePlayerModal();
    const boxScoreModal = document.getElementById("boxScoreModal");
    if (event.target === boxScoreModal) closeBoxScoreModal();
    const commandModal = document.getElementById("commandPalette");
    if (event.target === commandModal) closeCommandPalette();
    const guideModal = document.getElementById("guideModal");
    if (event.target === guideModal) closeGuideModal();
  });

  document.getElementById("closePlayerModalBtn").addEventListener("click", () => {
    closePlayerModal();
  });
  document.querySelectorAll("[data-player-section]").forEach(button => {
    button.addEventListener("click", () => {
      const section = document.getElementById(button.dataset.playerSection);
      if (!section) return;
      if (section.tagName === "DETAILS") section.open = true;
      section.scrollIntoView({ block: "start" });
      (section.querySelector(":scope > summary") || section).focus({ preventScroll: true });
    });
  });
  document.getElementById("closeBoxScoreModalBtn").addEventListener("click", () => {
    closeBoxScoreModal();
  });

  document.getElementById("closeNewsTickerBtn")?.addEventListener("click", () => {
    const ticker = document.getElementById("newsTicker");
    if (ticker) ticker.hidden = true;
  });

  document.getElementById("runCapCasualtyBtn")?.addEventListener("click", () =>
    runAction(async () => {
      // S101 — the dropdown beside this button was never populated and never
      // read, so the panel silently analysed whatever team the Contracts tab
      // happened to be on. Honour the selection.
      const chosen = document.getElementById("capCasualtyTeamSelect")?.value;
      const contractsSelect = document.getElementById("contractsTeamSelect");
      if (chosen && contractsSelect && contractsSelect.value !== chosen) contractsSelect.value = chosen;
      await loadContractsTeam();
      renderCapCasualtyPanel();
    }, "Analyzing cap casualties...")
  );
  document.getElementById("runCapProjectionBtn")?.addEventListener("click", () => {
    renderCapProjectionPanel();
  });

  document.getElementById("runCombineBtn")?.addEventListener("click", () =>
    runAction(async () => {
      const data = await api("/api/combine/run", { method: "POST", body: {} });
      if (data.results) {
        state.dashboard = { ...(state.dashboard || {}), combineResults: data.results };
        renderCombineResults();
      }
    }, "Running combine...")
  );
  document.getElementById("loadCombineResultsBtn")?.addEventListener("click", () =>
    runAction(async () => {
      const data = await api("/api/combine/results");
      if (data.results) {
        state.dashboard = { ...(state.dashboard || {}), combineResults: data.results };
        renderCombineResults();
      }
    }, "Loading combine results...")
  );

  document.getElementById("createLobbyBtn")?.addEventListener("click", () =>
    runAction(async () => {
      const commissionerId =
        document.getElementById("commissionerIdInput")?.value?.trim() ||
        state.dashboard?.controlledTeamId ||
        "commissioner";
      const leagueName = document.getElementById("commissionerLeagueNameInput")?.value?.trim() || "VaultSpark League";
      const maxPlayers = Number(document.getElementById("commissionerMaxPlayersSelect")?.value || 4);
      await api("/api/commissioner/create", {
        method: "POST",
        body: {
          commissionerId,
          leagueName,
          maxPlayers,
          controlledTeamId: state.dashboard?.controlledTeamId
        }
      });
      await invokeUiIsland("settings", "renderCommissionerLobby");
    }, "Creating lobby...")
  );
  document.getElementById("joinLobbyBtn")?.addEventListener("click", () =>
    runAction(async () => {
      const userId = document.getElementById("joinUserIdInput")?.value?.trim() || "guest-gm";
      const controlledTeamId =
        document.getElementById("joinTeamSelect")?.value ||
        state.dashboard?.controlledTeamId;
      if (!controlledTeamId) throw new Error("Choose a team before joining the lobby.");
      await api("/api/commissioner/join", {
        method: "POST",
        body: { userId, displayName: userId, controlledTeamId }
      });
      await invokeUiIsland("settings", "renderCommissionerLobby");
    }, "Joining lobby...")
  );
  document.getElementById("markReadyBtn")?.addEventListener("click", () =>
    runAction(async () => {
      const userId =
        document.getElementById("joinUserIdInput")?.value?.trim() ||
        document.getElementById("commissionerIdInput")?.value?.trim() ||
        "commissioner";
      await api("/api/commissioner/ready", { method: "POST", body: { userId } });
      await invokeUiIsland("settings", "renderCommissionerLobby");
    }, "Marking ready...")
  );
  document.getElementById("advanceLobbyBtn")?.addEventListener("click", () =>
    runAction(async () => {
      await api("/api/commissioner/advance", { method: "POST", body: {} });
      await Promise.all([loadState(), invokeUiIsland("settings", "renderCommissionerLobby")]);
    }, "Advancing commissioner turn...")
  );
  document.getElementById("queueIntentBtn")?.addEventListener("click", () =>
    runAction(async () => {
      const userId = document.getElementById("joinUserIdInput")?.value?.trim() || "guest-gm";
      const type = document.getElementById("intentTypeSelect")?.value;
      if (!type) throw new Error("Choose an intent type before queueing.");
      await api("/api/commissioner/intent", { method: "POST", body: { userId, type } });
      await invokeUiIsland("settings", "renderCommissionerLobby");
    }, "Queueing intent...")
  );
  document.getElementById("refreshLobbyBtn")?.addEventListener("click", () =>
    runAction(() => invokeUiIsland("settings", "renderCommissionerLobby"), "Refreshing lobby...")
  );
  document.getElementById("disbandLobbyBtn")?.addEventListener("click", () =>
    runAction(async () => {
      if (!confirm("Disband this lobby? All players will need to re-join.")) return;
      await api("/api/commissioner/lobby", { method: "DELETE" });
      await invokeUiIsland("settings", "renderCommissionerLobby");
    }, "Disbanding lobby...")
  );

  document.getElementById("closeAgentModalBtn")?.addEventListener("click", closeAgentModal);
  document.getElementById("submitAgentOfferBtn")?.addEventListener("click", submitAgentOffer);
  document.addEventListener("agent-negotiation-complete", () => {
    invalidateHydrationDomains(["roster"]);
    observeBackgroundTask(
      () => Promise.all([loadState(), loadContractsTeam(), loadNegotiations(state.contractTeamId)]),
      { surface: "contracts", operation: "agent-negotiation-refresh" }
    );
  });

  document.getElementById("closeShortcutsModalBtn")?.addEventListener("click", () => callAppIsland("settings", "closeShortcutsModal"));

  document.getElementById("mobileLoopToggle")?.addEventListener("change", (e) => {
    setMobileModeEnabled(e.target.checked);
    syncMobileLoopOverlay();
  });

  // The share buttons are bound by lib/gmProfile.js when the GM Profile opens.

  document.getElementById("closeSeasonReviewBtn")?.addEventListener("click", closeSeasonReviewModal);

  document.getElementById("applyBrandBtn")?.addEventListener("click", () => {
    const name    = document.getElementById("brandNameInput")?.value?.trim();
    const city    = document.getElementById("brandCityInput")?.value?.trim();
    const abbrev  = document.getElementById("brandAbbrevInput")?.value?.trim();
    const primary = document.getElementById("brandPrimaryInput")?.value?.trim();
    const secondary = document.getElementById("brandSecondaryInput")?.value?.trim();
    const overrides = { teamId: state.dashboard?.controlledTeamId };
    if (name)    overrides.customName = name;
    if (city)    overrides.customCity = city;
    if (abbrev)  overrides.customAbbrev = abbrev;
    if (primary) overrides.primaryColor = primary;
    if (secondary) overrides.secondaryColor = secondary;
    Promise.resolve(callAppIsland("settings", "applyBrandIdentity", overrides)).catch(presentActionError);
  });

  // Mentorship panel load on Roster tab
  document.querySelectorAll(".menu-btn[data-tab='rosterTab']").forEach((btn) => {
    btn.addEventListener("click", () => {
      Promise.resolve(callAppIsland("roster", "renderVeteranMentorshipPanel"))
        .catch((error) => renderPanelError("mentorshipPanel", "Mentorship panel", error));
    });
  });
  document.getElementById("rosterTeamSelect")?.addEventListener("change", () => {
    Promise.resolve(renderVeteranMentorshipPanel())
      .catch((error) => renderPanelError("mentorshipPanel", "Mentorship panel", error));
  });
  document.getElementById("mentorshipPanel")?.addEventListener("click", (event) => {
    const assignButton = event.target.closest("[data-mentorship-assign]");
    if (assignButton) {
      runAction(assignMentorshipFromPanel, "Saving mentorship covenant...");
      return;
    }
    const clearButton = event.target.closest("[data-mentorship-clear]");
    if (clearButton) {
      runAction(
        () => clearMentorshipFromPanel(clearButton.dataset.mentorshipClear),
        "Clearing mentorship covenant..."
      );
    }
  });

  // ── Session 8: Engagement Features ─────────────────────────────────────
  // Priority Inbox
  document.getElementById("openInboxBtn")?.addEventListener("click", openInbox);
  document.getElementById("closeInboxBtn")?.addEventListener("click", closeInbox);

  // Franchise Moment card
  document.getElementById("fmCloseBtn")?.addEventListener("click", closeFranchiseMomentModal);

  // GM Decision modal
  document.getElementById("gmDecisionDismissBtn")?.addEventListener("click", dismissGmDecision);
  document.getElementById("gmDecisionModal")?.addEventListener("click", (e) => {
    if (e.target === document.getElementById("gmDecisionModal")) dismissGmDecision();
  });

  // Sim-Watch
  document.getElementById("simWatchSkipBtn")?.addEventListener("click", skipSimWatch);
  document.getElementById("simWatchReelBtn")?.addEventListener("click", playSimWatchFinalReel);
  document.getElementById("simWatchCloseBtn")?.addEventListener("click", closeSimWatch);
  document.getElementById("simWatchPlayPauseBtn")?.addEventListener("click", toggleSimWatchPlayback);
  document.getElementById("simWatchPreviousBtn")?.addEventListener("click", () => stepSimWatch(-1));
  document.getElementById("simWatchNextBtn")?.addEventListener("click", () => stepSimWatch(1));
  document.getElementById("simWatchSpeedSelect")?.addEventListener("change", (event) => setSimWatchSpeed(event.target.value));
  document.addEventListener("keydown", handleSimWatchKeyboard);
  bindSimWatchSwipeTransport();

  // Cap War Room — load on Contracts tab activation
  document.querySelectorAll(".menu-btn[data-tab='contractsTab']").forEach((btn) => {
    btn.addEventListener("click", () => {
      renderCapWarRoom().catch((error) => renderPanelError("capWarRoomBars", "Cap War Room", error, {
        onRetry: () => renderCapWarRoom().catch((retryError) => renderPanelError("capWarRoomBars", "Cap War Room", retryError))
      }));
    });
  });

  // Dynasty Records Board
  document.getElementById("loadRecordsBoardBtn")?.addEventListener("click", () => {
    renderDynastyRecordsBoard().catch((error) => renderPanelError("dynastyRecordsBoard", "Dynasty Records Board", error));
  });

  // S94: rival front-office intel loads with the tab that shows it.
  //
  // This was a "Load Archetypes" button. Intel you have to remember to fetch is
  // intel you do not have at the moment you need it. It is also not worth a
  // request on every cold boot, which the island architecture exists to avoid —
  // so it loads once, on first activation of the tab that renders it, following
  // the same rail-button pattern the roster mentorship panel already uses.
  //
  // observeBackgroundTask records and resolves; it never rejects, so a trailing
  // .catch would be unreachable and the panel would sit blank in silence.
  // onError is the seam that actually fires.
  let rivalIntelLoaded = false;
  const loadRivalFrontOfficeIntel = () => {
    if (rivalIntelLoaded) return;
    rivalIntelLoaded = true;
    const run = () => loadTeamArchetypes().then(() => renderArchetypesTable());
    observeBackgroundTask(run, {
      surface: "rival-front-office",
      operation: "team-archetypes",
      retry: run,
      onError: (error) => {
        rivalIntelLoaded = false;
        renderPanelError("teamArchetypesTable", "League GM Archetypes", error);
      }
    });
  };
  document.querySelectorAll(".menu-btn[data-tab='scoutingTab']").forEach((btn) => {
    btn.addEventListener("click", loadRivalFrontOfficeIntel);
  });

  // Season Arcs — load on Overview activation
  document.querySelectorAll(".menu-btn[data-tab='overviewTab']").forEach((btn) => {
    btn.addEventListener("click", () => {
      renderSeasonArcs().catch((error) => renderPanelError("seasonArcsContent", "Season arcs", error, {
        onRetry: () => renderSeasonArcs().catch((retryError) => renderPanelError("seasonArcsContent", "Season arcs", retryError))
      }));
    });
  });
}

// ── Speedrun Challenge Mode ─────────────────────────────────────

function renderSpeedrunPanel() {
  const statusEl = document.getElementById("speedrunStatus");
  const actionsEl = document.getElementById("speedrunActions");
  const lbEl = document.getElementById("speedrunLeaderboard");
  if (!statusEl) return;

  const ch = state.speedrunChallenge;
  const rival = rivalTargetForLeague(loadRivalTarget(), state.speedrunLeagueMeta);
  const rivalHtml = rival?.rivalSeasons
    ? `<div class="speedrun-rival">🎯 Challenge target: beat <strong>${rival.rivalSeasons} season${rival.rivalSeasons === 1 ? "" : "s"}</strong>${rival.rivalName ? ` by ${escapeHtml(rival.rivalName)}` : ""}</div>`
    : "";
  const weekly = state.speedrunWeeklyWeek;
  const weeklyHtml = weekly
    ? `<div class="speedrun-rival">📅 This is the <strong>Week ${weekly.week}</strong> challenge league. Everyone who played it that week started from the same roster.</div>`
    : "";
  if (ch && ch.active) {
    statusEl.innerHTML = `<div class="speedrun-status-card">
      <span class="speedrun-active-badge">ACTIVE</span>
      <div class="speedrun-stat"><strong>Team:</strong> ${escapeHtml(teamCode(ch.teamId))}</div>
      <div class="speedrun-stat"><strong>Seasons:</strong> ${ch.seasonsElapsed}</div>
    </div>${weeklyHtml}${rivalHtml}`;
    actionsEl.innerHTML = `<button id="copyChallengeCodeBtn" class="btn btn-sm">Copy Challenge Code</button>
      <button id="abandonSpeedrunBtn" class="btn btn-sm btn-danger">Abandon Run</button>`;
    document.getElementById("abandonSpeedrunBtn")?.addEventListener("click", () =>
      runAction(abandonSpeedrunChallenge, "Abandoning run...")
    );
  } else {
    statusEl.innerHTML = `<p style="opacity:0.7">No active challenge. Start one to begin tracking.</p>${weeklyHtml}${rivalHtml}`;
    actionsEl.innerHTML = `<button id="startSpeedrunBtn" class="btn btn-sm btn-accent">Start Challenge</button>
      ${state.speedrunLeagueMeta?.seed != null ? `<button id="copyChallengeCodeBtn" class="btn btn-sm">Copy Challenge Code</button>` : ""}`;
    document.getElementById("startSpeedrunBtn")?.addEventListener("click", () =>
      runAction(startSpeedrunChallenge, "Starting challenge...")
    );
  }
  document.getElementById("copyChallengeCodeBtn")?.addEventListener("click", copyChallengeCode);

  const lb = state.speedrunLeaderboard || [];
  if (lb.length) {
    const rows = lb.slice(0, 20).map((e, i) => `<tr${ch && e.playerName === "You" ? ' class="speedrun-highlight"' : ""}>
      <td>${i + 1}</td><td>${escapeHtml(e.playerName)}</td>
      <td>${escapeHtml(teamCode(e.teamId))}</td><td>${e.seasons}</td>
      <td>${e.date ? new Date(e.date).toLocaleDateString() : "-"}</td></tr>`).join("");
    lbEl.innerHTML = `<table class="speedrun-lb-table"><tr><th>#</th><th>Player</th><th>Team</th><th>Seasons</th><th>Date</th></tr>${rows}</table>`;
  } else {
    lbEl.innerHTML = `<p style="opacity:0.5;font-size:0.85rem">No leaderboard entries yet.</p>`;
  }
}

// Encode this league + your best result as a shareable "beat my run" code.
async function copyChallengeCode() {
  const meta = state.speedrunLeagueMeta;
  if (!meta || meta.seed == null) { showToast("No league seed available for a challenge code"); return; }
  const lb = state.speedrunLeaderboard || [];
  const bestYou = lb
    .filter((e) => e.playerName && e.seasons > 0)
    .sort((a, b) => a.seasons - b.seasons)[0] || null;
  const code = encodeChallengeCode({
    seed: meta.seed,
    startYear: meta.startYear,
    teamId: state.speedrunChallenge?.teamId || meta.controlledTeamId,
    rivalSeasons: bestYou?.seasons ?? null,
    rivalName: bestYou?.playerName ?? null,
    archetype: state.dashboard?.settings?.franchiseArchetype ?? null
  });
  if (!code) { showToast("Could not build challenge code"); return; }
  const { challengeLink } = await import("./lib/weeklyChallenge.js");
  const link = challengeLink(code, new URL("./", location.href).href);
  try {
    await navigator.clipboard.writeText(link);
    showToast(bestYou
      ? `Challenge link copied — dare a friend to beat ${bestYou.seasons} seasons!`
      : "Challenge link copied — a friend who opens it starts your league.");
  } catch (error) {
    recordClientDiagnostic({
      surface: "action",
      operation: "copy-challenge-code",
      error,
      authorityKey: dashboardAuthorityKey(state.dashboard),
      severity: "error"
    });
    prompt("Copy your challenge link:", link);
  }
}

async function loadSpeedrunStatus() {
  try {
    const res = await api("/api/speedrun/status");
    state.speedrunChallenge = res.challenge || null;
    state.speedrunLeagueMeta = res.leagueMeta || null;
  } catch { state.speedrunChallenge = null; state.speedrunLeagueMeta = null; }
  try {
    const res = await api("/api/speedrun/leaderboard");
    state.speedrunLeaderboard = res.entries || [];
  } catch { state.speedrunLeaderboard = []; }
  renderSpeedrunPanel();
}
// The weekly challenge's goal, score and week line load after the first dashboard.
document.addEventListener("vsfgm:dashboard-applied", () => observeBackgroundTask(
  async () => (await import("./lib/weeklyChallengePanel.js")).syncWeeklyChallenge(),
  { surface: "challenge", operation: "weekly-challenge", severity: "warning" }
), { once: true });

async function startSpeedrunChallenge() {
  const teamId = state.dashboard?.controlledTeamId;
  if (!teamId) { showToast("No team selected"); return; }
  await api("/api/speedrun/start", { method: "POST", body: { teamId } });
  await loadSpeedrunStatus();
  showToast("Speedrun challenge started!");
}

async function abandonSpeedrunChallenge() {
  await api("/api/speedrun/abandon", { method: "POST" });
  await loadSpeedrunStatus();
  showToast("Challenge abandoned");
}

async function checkSpeedrunCompletion() {
  if (!state.speedrunChallenge?.active) return;
  const res = await api("/api/speedrun/check", { method: "POST" });
  if (res.complete) {
    recordAchievementEvent("speedrun-complete", { seasons: res.seasonsElapsed });
    const name = prompt("You won the Championship Game! Enter your name for the leaderboard:", "GM");
    if (name) {
      const sub = await api("/api/speedrun/submit", { method: "POST", body: { playerName: name } });
      showToast(`Ranked #${sub.rank} on the leaderboard!`);
    }
    await loadSpeedrunStatus();
  }
}

// Register speedrun hooks for gameFlow
globalThis._renderSpeedrunPanel = renderSpeedrunPanel;
globalThis._checkSpeedrunCompletion = checkSpeedrunCompletion;
globalThis._loadSpeedrunStatus = loadSpeedrunStatus;

function continueSeasonChapter(action = {}) {
  return navigateToExactSurface(action, {
    activateTab,
    announce: showToast,
    successMessage: `Continuing ${action.label || "the current Season chapter"}.`,
    missingMessage: ({ targetTab }) => `Opened ${targetTab}; the exact ${action.label || "Season chapter"} panel is unavailable.`
  });
}

async function init() {
  startPlaytestJourney();
  // The Opening Contract is the first-run Largest Contentful Paint surface. Keep
  // it lazy, but fetch it alongside dashboard authority instead of starting a
  // second network waterfall only after the dashboard and hydration queue exist.
  const firstRunSurfacesPromise = Promise.all([
    import("./lib/tutorialCampaign.js"),
    import("./lib/betaFeedback.js")
  ]);
  state.statsHiddenColumns = readStatsHiddenColumns();
  window.addEventListener("vsfgm:runtime-fallback", (event) => {
    const reason = event?.detail?.reason ? ` ${event.detail.reason}` : "";
    setStatus(`Server unreachable — switched to client-only mode.${reason}`);
  });
  exposeLocalTestHooks();
  bindEvents();
  applyShellTheme();
  activateTab("overviewTab");
  await loadCoreDashboard();
  ingestNewsIntoInbox(state.dashboard?.newsLog || state.dashboard?.news || state.newsRows || []);
  renderInboxBadge();
  queueStartupHydration();

  renderTrophyCase();
  renderTrophyRoad();
  const soundInput = document.getElementById("soundEnabledInput");
  const hapticsInput = document.getElementById("hapticsEnabledInput");
  if (soundInput) {
    soundInput.checked = isSoundEnabled();
    soundInput.addEventListener("change", () => {
      setSoundEnabled(soundInput.checked);
      if (soundInput.checked) playSound("advance-tick");
    });
  }
  if (hapticsInput) {
    hapticsInput.checked = isHapticsEnabled();
    hapticsInput.addEventListener("change", () => {
      setHapticsEnabled(hapticsInput.checked);
      if (hapticsInput.checked) vibrate(HAPTIC_PATTERNS.tick);
    });
  }
  const autoHighlightsInput = document.getElementById("autoHighlightsInput");
  if (autoHighlightsInput) {
    autoHighlightsInput.checked = isAutoHighlightsEnabled();
    autoHighlightsInput.addEventListener("change", () => setAutoHighlightsEnabled(autoHighlightsInput.checked));
  }
  const [tutorialCampaign, betaFeedback] = await firstRunSurfacesPromise;
  const { injectTutorialStyles, mountTutorial, resetTutorial } = tutorialCampaign;
  const { mountBetaFeedback } = betaFeedback;
  injectTutorialStyles();
  // One launcher owns both the first-boot mount and every later recovery path
  // (Overview CTA, Settings, command palette), so re-running a deferred
  // Opening Contract is idempotent and yields the same receipt shape.
  function launchOpeningContract({ auto }) {
    const dashboard = state.dashboard;
    if (auto && (dashboard?.phase !== "regular-season" || dashboard.currentYear !== dashboard.startYear || dashboard.currentWeek !== 1)) return;
    if (!auto) resetTutorial(dashboard);
    mountTutorial({
      scope: dashboard,
      completed: Boolean(dashboard?.startScenarioReceipt),
      onComplete: async (request) => {
        const result = await api("/api/onboarding/start-scenario", {
          method: "POST",
          body: request
        });
        applyDashboard(result.state);
        recordPlaytestJourneyCheckpoint("opening-contract-committed");
        showToast("Opening franchise contract applied.");
        syncMobileLoopOverlay();
        return result.receipt;
      },
      onSkip: () => { renderOverview(); }
    });
  }
  launchOpeningContract({ auto: true });
  document.body.classList.remove("game-booting");
  document.getElementById("gameBootOverlay")?.remove();
  setStatus("Ready");
  document.addEventListener("vsfgm:run-opening-contract", () => launchOpeningContract({ auto: false }));
  const showUpdateReady = () => {
    // S136: this was a 2.6 s toast. Missed, it left the tab running old boot
    // modules while every screen opened afterwards loaded from the new build.
    // The notice now stays until the player reloads.
    const stack = document.getElementById("toastStack");
    if (!stack || stack.querySelector("[data-update-ready]")) return;
    const item = document.createElement("div");
    item.className = "toast";
    item.dataset.updateReady = "1";
    item.setAttribute("role", "status");
    item.append("A new version of the game is ready. ");
    const reload = document.createElement("button");
    reload.type = "button";
    reload.textContent = "Reload";
    // S137: the new build waits for this click; vsfgmApplyUpdate hands it
    // control and reloads, so the next page is one build throughout.
    reload.addEventListener("click", () => (window.vsfgmApplyUpdate ? window.vsfgmApplyUpdate() : location.reload()));
    item.append(reload);
    stack.appendChild(item);
  };
  document.addEventListener("vsfgm:sw-updated", showUpdateReady);
  // The worker may have reported the update before this listener existed.
  if (window.vsfgmUpdateReady) showUpdateReady();
  mountBetaFeedback();
  // League Pulse: anonymous totals, on by default with a one-click opt-out.
  // "Returning" is read from the franchise itself, never from an identifier.
  observeBackgroundTask(
    () => import("./lib/leaguePulseNotice.js").then((pulse) => pulse.startLeaguePulse({
      returning: Boolean(state.dashboard?.startScenarioReceipt) || Number(state.dashboard?.currentWeek) > 1
    })),
    { surface: "community-telemetry", operation: "league-pulse", authorityKey: "league-pulse", severity: "degraded" }
  );
  observeBackgroundTask(
    async () => (await import("./lib/returnDigest.js")).maybeShowReturnDigest(state.dashboard, {
      getDashboard: () => state.dashboard,
      onJumpToInbox: () => openInbox(),
      onContinueChapter: continueSeasonChapter
    }),
    {
      surface: "engagement",
      operation: "return-digest",
      authorityKey: dashboardAuthorityKey(state.dashboard)
    }
  );
  initMobileLoop(state, advanceFromMobileLoop);
  syncMobileLoopOverlay();
  // Long simulation jobs are a developer surface (?dev=1); players never poll for them.
  if (new URLSearchParams(location.search).get("dev") !== "1") return;
  import("./lib/devSurfaces.js").then((module) => module.applyDeveloperSurfaceVisibility());
  setInterval(() => {
    observeBackgroundTask(loadSimJobs, {
      surface: "jobs",
      operation: "poll-simulation-jobs",
      authorityKey: dashboardAuthorityKey(state.dashboard)
    });
  }, 8000);
}

init().catch(async (error) => {
  try { (await recoveryUi()).showClientRecoveryBootError(error); }
  catch { document.querySelector(".game-boot-card").textContent = "Unable to open the franchise. Reload this page to retry."; }
});

observeBackgroundTask(
  () => import("./lib/themeCustomizer.js").then(({ initThemeCustomizer }) => initThemeCustomizer("themeToggleBtn")),
  { surface: "appearance", operation: "load-theme-customizer" }
);
