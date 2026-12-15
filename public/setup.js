import { initThemeCustomizer } from "./lib/themeCustomizer.js";
import {
  createApiClient,
  getRuntimeMode,
  isServerRuntimeAvailable,
  setRuntimeMode,
  warmLocalRuntime
} from "./lib/api/createApiClient.js";
import { saveRivalTarget } from "./lib/challengeCodes.js";
import { RANDOM_TEAM_VALUE, keepTeamChoice, resolveTeamChoice, teamOptionsHtml } from "./lib/setupTeamChoice.js";
// Weekly challenges and challenge links load after first paint; nothing on the
// start page needs them to render.
const loadWeeklyChallenge = () => import("./lib/weeklyChallenge.js");
import { observeBackgroundTask } from "./lib/clientDiagnostics.js";
import { mountClientRecoveryUi, flushLocalSessionCheckpoint } from "./lib/clientRecoveryUi.js";

const state = {
  currentYear: new Date().getFullYear(),
  hasActiveLeague: false,
  saves: [],
  savesDeferred: false,
  teams: [],
  saveSearch: "",
  backups: [],
  backupsDeferred: false,
  configCatalog: null,
  settings: null,
  setupDiagnostics: null
};

const api = createApiClient();
let setupLoadVersion = 0;
let navigationInFlight = false;
let pendingNavigation = false;

function setNavigationControlsDisabled(disabled) {
  document.querySelectorAll("#runtimeModeSelect, #instantStartBtn, #createLeagueBtn, #presetModernBtn, #presetBalancedBtn, #presetLegacyBtn, #continueActiveBtn, #resumeLatestBtn, #applyChallengeCodeBtn, #weeklyChallengeBtn, #dailyChallengeBtn, #teamSelect, #heroTeamSelect, #eraProfileInput, #franchiseArchetypeInput, #rulesPresetInput, #difficultyPresetInput, #challengeModeInput, #ownerModeInput, #narrativesInput, #compPicksInput, #chemistryInput, [data-resume], [data-backup-resume], [data-scenario]")
    .forEach((button) => { button.disabled = disabled; });
}

async function enterGame(load = null) {
  if (navigationInFlight) return;
  if (load) pendingNavigation = false;
  navigationInFlight = true;
  setNavigationControlsDisabled(true);
  try {
    if (load) await load();
    pendingNavigation = true;
    await flushLocalSessionCheckpoint({ reuseCurrentCheckpoint: true });
    window.location.href = pageUrl(getRuntimeMode() === "client" ? "game.html?resume=tab" : "game.html");
  } catch (error) {
    navigationInFlight = false;
    setNavigationControlsDisabled(false);
    throw error;
  }
}

const MODE_HELP = {
  drive: "Drive resolves games possession-by-possession. It is faster for long sims and keeps weekly progression moving.",
  play: "Play resolves more individual play outcomes. It is slower, but gives more granular stat swings and box-score detail."
};

const SETUP_GUIDE_ROWS = [
  "Choose `Drive` for faster weekly simulation or `Play` for more granular play-level outcomes.",
  "Era profiles change league tendencies: `Modern Pass` pushes more passing volume, `Balanced` stays near league-average, and `Legacy` tilts toward a lower-tempo run-heavy environment.",
  "Franchise archetypes shape your opening challenge: rebuilds buy patience, contenders raise pressure, and cap-hell/no-QB starts add immediate roster stress.",
  "Rules, difficulty, and challenge presets combine into your league settings; any checkbox choices apply on top.",
  "Every league gets one clean team identity: a real U.S. city paired with its own nickname.",
  "After you create a league, your team becomes the default roster and depth-chart focus in the franchise view."
];

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function setStatus(text) {
  const el = document.getElementById("setupStatus");
  if (el) el.textContent = text;
}

function setupStatusText(base = "Ready") {
  const diag = state.setupDiagnostics || {};
  const parts = [base];
  if (Number.isFinite(diag.clientInitMs)) parts.push(`client ${diag.clientInitMs}ms`);
  if (Number.isFinite(diag.totalMs)) parts.push(`api ${diag.totalMs}ms`);
  if (Number.isFinite(diag.savesMs) && !diag.savesDeferred) parts.push(`saves ${diag.savesMs}ms`);
  if (diag.savesDeferred) parts.push("saves deferred");
  // Load timings are a developer diagnostic: shown only with ?dev=1 (or on the
  // dev server), never as part of the player-facing status chip.
  // The full line stays machine-readable for diagnostics and the browser suite.
  globalThis.document?.getElementById?.("setupStatus")?.setAttribute("data-diagnostics", parts.join(" | "));
  const devView = /[?&]dev=1\b/.test(globalThis.location?.search || "") || isServerRuntimeAvailable();
  return devView ? parts.join(" | ") : base;
}

function pageUrl(page) {
  return new URL(`./${page}`, document.baseURI).toString();
}

function teamCode(team) {
  return team?.abbrev || team?.id || "-";
}

function applyRuntimeModeUi() {
  const select = document.getElementById("runtimeModeSelect");
  if (!select) return;
  const serverAvailable = isServerRuntimeAvailable();
  const mode = getRuntimeMode();
  select.value = mode;
  const serverOption = select.querySelector('option[value="server"]');
  if (serverOption) serverOption.disabled = !serverAvailable;
  // With only one place a league can run there is nothing to choose; keep the
  // explanation and hide the one-option picker.
  const runtimeLabel = select.closest(".setup-runtime-label");
  if (runtimeLabel) runtimeLabel.hidden = !serverAvailable;
  // Filesystem data paths only exist on the dev server; hide the whole section
  // on the deployed client-only build instead of showing inert inputs.
  const dataPaths = document.getElementById("dataPathsSection");
  if (dataPaths) dataPaths.hidden = !serverAvailable;
  const pathInput = document.getElementById("pfrPathInput");
  const profileInput = document.getElementById("profilePathInput");
  const description = document.getElementById("runtimeModeDescription");
  const disabled = mode === "client";
  if (pathInput) pathInput.disabled = disabled;
  if (profileInput) profileInput.disabled = disabled;
  if (description) {
    description.textContent = serverAvailable
      ? "Browser mode stores leagues in this browser and does not use filesystem path imports."
      : "Your league runs and saves in this browser. No account, no install.";
  }
}

function renderSetupGuide() {
  const box = document.getElementById("setupGuideContent");
  if (!box) return;
  box.innerHTML = SETUP_GUIDE_ROWS.map((row) => `<div class="record">${escapeHtml(row)}</div>`).join("");
}

function updateModeHelp() {
  const mode = document.getElementById("modeInput")?.value || "drive";
  const text = document.getElementById("modeHelpText");
  const tip = document.getElementById("modeHelpTip");
  if (text) text.textContent = MODE_HELP[mode] || MODE_HELP.drive;
  if (tip) tip.title = MODE_HELP[mode] || MODE_HELP.drive;
}

function renderTeams() {
  const select = document.getElementById("teamSelect");
  if (!select) return;
  const chosen = keepTeamChoice(select.value, state.teams);
  select.innerHTML = teamOptionsHtml(state.teams, "🎲 Surprise me — random team");
  select.value = chosen;
  // The hero picker offers the same clubs and always mirrors this one.
  const hero = document.getElementById("heroTeamSelect");
  if (hero) hero.innerHTML = teamOptionsHtml(state.teams, "Team: Surprise me");
  syncHeroTeam();
}

function syncHeroTeam() {
  const hero = document.getElementById("heroTeamSelect");
  if (hero) hero.value = document.getElementById("teamSelect")?.value || RANDOM_TEAM_VALUE;
}

function resolveControlledTeamId() {
  return resolveTeamChoice(document.getElementById("teamSelect")?.value, state.teams);
}

function updateHeroActions() {
  // First-time visitors get one primary "start" action; returning players get
  // Continue/Resume instead. Nothing renders disabled-with-no-context.
  const hasActive = state.hasActiveLeague === true;
  const hasSaves = state.saves.length > 0 && !state.savesDeferred;
  const returning = hasActive || hasSaves;
  const instantBtn = document.getElementById("instantStartBtn");
  const continueBtn = document.getElementById("continueActiveBtn");
  const resumeBtn = document.getElementById("resumeLatestBtn");
  if (instantBtn) instantBtn.hidden = returning;
  const heroTeam = document.getElementById("heroTeamSelect");
  if (heroTeam) heroTeam.hidden = returning;
  if (continueBtn) continueBtn.hidden = !hasActive;
  if (resumeBtn) resumeBtn.hidden = hasActive || !hasSaves;
  prepareShareChoice();
  const savedSection = document.getElementById("savedLeaguesSection");
  const manage = document.getElementById("manageSavesBtn");
  if (manage) manage.hidden = !returning;
  if (savedSection && hasSaves) {
    // S136: a returning player's leagues sat below the feature tour, the
    // presets and the Census. They come first now, directly under the hero.
    const hero = document.querySelector(".setup-hero");
    if (hero && hero.nextElementSibling !== savedSection) hero.after(savedSection);
  }
  // A browser known to be new (saves loaded, none, no active league) sees no
  // saves panel; while saves are still loading it stays in place. Backups stay
  // visible for everyone: they load on demand, and they are the way back when
  // the slots and the active league are gone.
  const knownNew = !hasActive && !state.savesDeferred && state.saves.length === 0;
  document.querySelectorAll("[data-returning-only]").forEach((node) => { node.hidden = knownNew; });
}

function renderActiveLeague(activeLeague) {
  const text = document.getElementById("activeLeagueText");
  const button = document.getElementById("continueActiveBtn");
  state.hasActiveLeague = Boolean(activeLeague && activeLeague.currentYear);
  updateHeroActions();
  if (!activeLeague || !activeLeague.currentYear) {
    text.textContent = state.saves.length
      ? "Resume your latest save or pick another under Manage saves."
      : "Choose a team or let us surprise you.";
    button.disabled = true;
    return;
  }

  const team = activeLeague.controlledTeamAbbrev || activeLeague.controlledTeamId || "-";
  text.textContent = "Your franchise is ready on this device.";
  // S133: the button says where you left off, so a returning player sees their
  // club and week before they click.
  const club = activeLeague.controlledTeamName || team;
  button.textContent = `Continue: ${club} · ${activeLeague.currentYear} · Week ${activeLeague.currentWeek}`;
  button.disabled = false;
}

function renderConfigSelect(selectId, options = [], selectedId = null) {
  const select = document.getElementById(selectId);
  if (!select || !Array.isArray(options) || !options.length) return;
  select.innerHTML = options
    .map((option) => `<option value="${escapeHtml(option.id)}">${escapeHtml(option.label || option.id)}</option>`)
    .join("");
  select.value = selectedId && options.some((entry) => entry.id === selectedId) ? selectedId : options[0].id;
}

function findCatalogEntry(collection, id) {
  return (collection || []).find((entry) => entry.id === id) || null;
}

function renderConfigSummary() {
  const box = document.getElementById("configSummaryContent");
  if (!box || !state.configCatalog) return;
  const entries = [
    findCatalogEntry(state.configCatalog.eraProfiles, document.getElementById("eraProfileInput")?.value),
    findCatalogEntry(state.configCatalog.franchiseArchetypes, document.getElementById("franchiseArchetypeInput")?.value),
    findCatalogEntry(state.configCatalog.rulesPresets, document.getElementById("rulesPresetInput")?.value),
    findCatalogEntry(state.configCatalog.difficultyPresets, document.getElementById("difficultyPresetInput")?.value),
    findCatalogEntry(state.configCatalog.challengeModes, document.getElementById("challengeModeInput")?.value)
  ].filter(Boolean);
  box.innerHTML = entries
    .map((entry) => `<div class="record"><strong>${escapeHtml(entry.label || entry.id)}</strong>: ${escapeHtml(entry.summary || "")}</div>`)
    .join("");
}

function applySettingsToForm(settings = {}) {
  state.settings = settings;
  if (settings.eraProfile) document.getElementById("eraProfileInput").value = settings.eraProfile;
  if (settings.franchiseArchetype) document.getElementById("franchiseArchetypeInput").value = settings.franchiseArchetype;
  if (settings.rulesPreset) document.getElementById("rulesPresetInput").value = settings.rulesPreset;
  if (settings.difficultyPreset) document.getElementById("difficultyPresetInput").value = settings.difficultyPreset;
  if (settings.challengeMode) document.getElementById("challengeModeInput").value = settings.challengeMode;
  if (settings.enableOwnerMode != null) document.getElementById("ownerModeInput").checked = settings.enableOwnerMode === true;
  if (settings.enableNarratives != null) document.getElementById("narrativesInput").checked = settings.enableNarratives === true;
  if (settings.enableCompPicks != null) document.getElementById("compPicksInput").checked = settings.enableCompPicks === true;
  if (settings.enableChemistry != null) document.getElementById("chemistryInput").checked = settings.enableChemistry === true;
  renderConfigSummary();
}

function renderConfigCatalog(catalog = null, settings = {}) {
  // Reloading runtime data must not reset a user's already available choices.
  if (state.configCatalog) {
    settings = { ...settings };
    for (const key of ["eraProfile", "franchiseArchetype", "rulesPreset", "difficultyPreset", "challengeMode"])
      settings[key] = document.getElementById(`${key}Input`).value;
    for (const [key, id] of [["enableOwnerMode", "ownerModeInput"], ["enableNarratives", "narrativesInput"], ["enableCompPicks", "compPicksInput"], ["enableChemistry", "chemistryInput"]])
      settings[key] = document.getElementById(id).checked;
  }
  state.configCatalog = catalog;
  if (!catalog) return;
  renderConfigSelect("eraProfileInput", catalog.eraProfiles, settings.eraProfile);
  renderConfigSelect("franchiseArchetypeInput", catalog.franchiseArchetypes, settings.franchiseArchetype);
  renderConfigSelect("rulesPresetInput", catalog.rulesPresets, settings.rulesPreset);
  renderConfigSelect("difficultyPresetInput", catalog.difficultyPresets, settings.difficultyPreset);
  renderConfigSelect("challengeModeInput", catalog.challengeModes, settings.challengeMode);
  applySettingsToForm(settings);
}

function renderSaves() {
  const table = document.getElementById("savesTable");
  const latestBtn = document.getElementById("resumeLatestBtn");
  if (!table) return;
  if (state.savesDeferred) {
    table.innerHTML = "<tr><td>Saved leagues are loading in the background. Click Refresh Saves if this takes too long.</td></tr>";
    if (latestBtn) latestBtn.disabled = true;
    updateHeroActions();
    return;
  }

  const needle = state.saveSearch.trim().toLowerCase();
  const filtered = !needle
    ? state.saves
    : state.saves.filter((save) => {
        const meta = save.meta || {};
        const haystack = [
          save.slot,
          meta.currentYear,
          meta.phase,
          meta.controlledTeamAbbrev,
          meta.controlledTeamId,
          meta.controlledTeamName
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return haystack.includes(needle);
      });

  if (!filtered.length) {
    table.innerHTML = "<tr><td>No saved leagues yet.</td></tr>";
    if (latestBtn) latestBtn.disabled = state.saves.length === 0;
    updateHeroActions();
    return;
  }

  const rows = filtered
    .map((save) => {
      const meta = save.meta || {};
      const season = meta.currentYear ? `${meta.currentYear} W${meta.currentWeek || 1}` : "-";
      const teamCodeValue = meta.controlledTeamAbbrev || meta.controlledTeamId || "-";
      const team = meta.controlledTeamId
        ? `${teamCodeValue}${meta.controlledTeamName ? ` - ${meta.controlledTeamName}` : ""}`
        : "-";
      return (
        `<tr>` +
        `<td>${escapeHtml(save.slot)}</td>` +
        `<td>${escapeHtml(season)}</td>` +
        `<td>${escapeHtml(meta.phase || "-")}</td>` +
        `<td>${escapeHtml(team)}</td>` +
        `<td>${escapeHtml(String(meta.seasonsSimulated ?? 0))}</td>` +
        `<td>${escapeHtml(new Date(save.updatedAt).toLocaleString())}</td>` +
        `<td>${escapeHtml((save.sizeBytes / 1024).toFixed(1))} KB</td>` +
        `<td><button data-resume="${escapeHtml(save.slot)}">Resume</button></td>` +
        `<td><button data-slot="${escapeHtml(save.slot)}">Use Slot</button></td>` +
        `</tr>`
      );
    })
    .join("");

  table.innerHTML =
    "<tr><th>Slot</th><th>Season</th><th>Phase</th><th>Team</th><th>Seasons</th><th>Updated</th><th>Size</th><th>Resume</th><th>Save Slot</th></tr>" +
    rows;
  if (latestBtn) latestBtn.disabled = state.saves.length === 0;
  updateHeroActions();
}

async function refreshSaves({ preserveStatus = false, loadVersion = setupLoadVersion } = {}) {
  const started = performance.now();
  const payload = await api("/api/saves");
  if (loadVersion !== setupLoadVersion) return;
  state.saves = payload.slots || [];
  state.savesDeferred = false;
  state.setupDiagnostics = {
    ...(state.setupDiagnostics || {}),
    savesMs: Math.round(performance.now() - started),
    savesDeferred: false
  };
  renderSaves();
  if (!preserveStatus) setStatus(setupStatusText("Ready"));
}

function renderBackups() {
  const table = document.getElementById("backupsTable");
  if (!table) return;
  if (state.backupsDeferred) {
    table.innerHTML = "<tr><td>Backups are not loaded on first open. Click Refresh Backups to load them.</td></tr>";
    return;
  }
  if (!state.backups.length) {
    table.innerHTML = "<tr><td>No backups yet.</td></tr>";
    return;
  }

  const rows = state.backups
    .map((save) => {
      const meta = save.meta || {};
      const season = meta.currentYear ? `${meta.currentYear} W${meta.currentWeek || 1}` : "-";
      const reason = save.slot.replace(/^auto-/, "").split("-y")[0] || "auto";
      return (
        `<tr>` +
        `<td>${escapeHtml(save.slot)}</td>` +
        `<td>${escapeHtml(reason)}</td>` +
        `<td>${escapeHtml(season)}</td>` +
        `<td>${escapeHtml(meta.phase || "-")}</td>` +
        `<td>${escapeHtml(new Date(save.updatedAt).toLocaleString())}</td>` +
        `<td>${escapeHtml((save.sizeBytes / 1024).toFixed(1))} KB</td>` +
        `<td><button data-backup-resume="${escapeHtml(save.slot)}">Restore</button></td>` +
        `<td><button data-backup-slot="${escapeHtml(save.slot)}">Use Slot</button></td>` +
        `</tr>`
      );
    })
    .join("");

  table.innerHTML =
    "<tr><th>Slot</th><th>Reason</th><th>Season</th><th>Phase</th><th>Updated</th><th>Size</th><th>Restore</th><th>Delete Slot</th></tr>" +
    rows;
}

async function loadSetup(retryCount = 0) {
  const MAX_RETRIES = 2;
  const loadVersion = ++setupLoadVersion;
  const started = performance.now();
  setNavigationControlsDisabled(true);
  setStatus(retryCount > 0 ? 'Retrying league data...' : 'Loading league data...');
  applyRuntimeModeUi();
  if (getRuntimeMode() === "client") {
    observeBackgroundTask(warmLocalRuntime, {
      surface: "setup",
      operation: "warm-local-runtime",
      authorityKey: getRuntimeMode()
    });
  }

  const clientMode = getRuntimeMode() === "client";
  const activeText = document.getElementById("activeLeagueText");
  if (activeText) {
    activeText.textContent = retryCount > 0
      ? `Retrying (${retryCount}/${MAX_RETRIES})...`
      : clientMode
        ? "Checking this browser for saved franchises..."
        : "Connecting to dev server...";
  }

  let init;
  try {
    init = await api("/api/setup/init?includeSaves=0&includeBackups=0", { timeoutMs: 4000 });
  } catch (err) {
    if (loadVersion !== setupLoadVersion) return;
    if (retryCount < MAX_RETRIES) {
      const delayMs = (retryCount + 1) * 2000;
      if (activeText) activeText.textContent = clientMode ? "Still loading your local league data..." : `Dev server not ready — retrying in ${delayMs / 1000}s...`;
      await new Promise((r) => setTimeout(r, delayMs));
      if (loadVersion !== setupLoadVersion) return;
      return loadSetup(retryCount + 1);
    }
    if (activeText) activeText.textContent = clientMode ? `Could not load league data. ${err.message}` : `Could not reach the dev server. ${err.message}`;
    setStatus(clientMode ? "Local runtime failed to load — refresh the page to retry." : "Dev server unavailable — start it or switch to browser mode.");
    // Allow changing runtime after failure; league creation still requires a
    // successful initialization rather than stale team/catalog data.
    document.getElementById('runtimeModeSelect').disabled = false;
    // Nothing is known about this browser, so keep every recovery panel reachable.
    document.querySelectorAll("[data-returning-only]").forEach((node) => { node.hidden = false; });
    return;
  }

  if (loadVersion !== setupLoadVersion) return;
  state.currentYear = init.currentYear;
  state.saves = init.saves || [];
  state.savesDeferred = init.savesDeferred === true;
  state.teams = init.teams || [];
  state.backups = init.backups || [];
  state.backupsDeferred = init.backupsDeferred === true;
  state.settings = init.settings || state.settings || {};
  state.setupDiagnostics = {
    ...(init.diagnostics?.setup || {}),
    clientInitMs: Math.round(performance.now() - started)
  };

  const seedInput = document.getElementById("seedInput");
  const startYearInput = document.getElementById("startYearInput");
  if (!seedInput.value) seedInput.value = Date.now();
  if (!startYearInput.value) startYearInput.value = init.currentYear;

  renderTeams();
  observeBackgroundTask(renderWeeklyChallenge, { surface: "setup", operation: "render-weekly-challenge", authorityKey: getRuntimeMode() });
  renderActiveLeague(init.activeLeague);
  renderConfigCatalog(init.configCatalog || null, init.settings || {});
  renderSaves();
  renderBackups();
  renderSetupGuide();
  updateModeHelp();
  setStatus(setupStatusText("Ready"));
  setNavigationControlsDisabled(navigationInFlight);

  if (state.savesDeferred) {
    queueMicrotask(() => {
      observeBackgroundTask(
        () => refreshSaves({ preserveStatus: true, loadVersion }),
        {
          surface: "setup",
          operation: "refresh-deferred-saves",
          authorityKey: getRuntimeMode(),
          onError: () => {
            if (loadVersion !== setupLoadVersion) return;
            state.savesDeferred = false;
            renderSaves();
            setStatus(setupStatusText("Ready"));
          }
        }
      );
    });
  }
}

// S133: the detailed Community Stats choice is offered before setup, beside
// the start button, as an unticked box. It counts as the offer only when the
// visitor saw it for certain: they started from that button or touched the
// box. Anyone else (a Quick Start or scenario card further down) keeps the
// in-game card after season 1. It is applied after the league exists, inside
// the navigation guard, so a failed start loses nothing and a second click
// cannot rewrite the form mid-start. The anonymous Census is separate.
const COMMUNITY_OFFER_KEY = "fa:community-offer:v1";
const COMMUNITY_CONSENT_KEY = "fa:community-participation:v1";

function prepareShareChoice() {
  const choice = document.getElementById("heroShareChoice");
  if (!choice) return;
  try {
    const storage = window.localStorage;
    choice.hidden = state.hasActiveLeague || !storage || Boolean(storage.getItem(COMMUNITY_OFFER_KEY) || storage.getItem(COMMUNITY_CONSENT_KEY));
  } catch { choice.hidden = true; }
}

async function applyShareChoice({ fromHero = false } = {}) {
  const choice = document.getElementById("heroShareChoice");
  const box = document.getElementById("shareDetailedStatsInput");
  if (!choice || choice.hidden || !box) return;
  if (!fromHero && box.dataset.touched !== "1") return;
  try { window.localStorage.setItem(COMMUNITY_OFFER_KEY, "offered"); } catch { return; }
  if (!box.checked) return;
  try {
    const { setCommunityParticipation } = await import("./lib/communityTelemetry.js");
    await setCommunityParticipation(true);
  } catch (error) {
    console.error("Community Stats could not be turned on", error);
  }
}

function hasOpenBrowserLeague() {
  return getRuntimeMode() === "client" && state.hasActiveLeague;
}

async function confirmLeagueReplacement(title, confirmLabel) {
  const dialog = document.getElementById("replaceOpenLeague");
  if (dialog.open) return false;
  document.getElementById("replaceOpenLeagueTitle").textContent = title;
  document.getElementById("replaceOpenLeagueConfirm").textContent = confirmLabel;
  dialog.returnValue = "cancel";
  const answer = new Promise(resolve => dialog.addEventListener("close", () => resolve(dialog.returnValue), { once: true }));
  dialog.showModal();
  return await answer === "replace";
}

async function createLeague({ fromHero = false } = {}) {
  const preserveOpenLeague = hasOpenBrowserLeague();
  if (preserveOpenLeague && !await confirmLeagueReplacement("Start a different franchise?", "Start the new franchise")) return;
  return enterGame(async () => {
    setStatus("Creating league...");
    await api("/api/new-league", {
      method: "POST",
      timeoutMs: 60_000,
      beforeCommunityReceipt: () => applyShareChoice({ fromHero }),
      body: {
        ...(preserveOpenLeague && { preserveOpenLeague }),
        seed: Number(document.getElementById("seedInput").value || Date.now()),
        startYear: Number(document.getElementById("startYearInput").value || state.currentYear),
        mode: document.getElementById("modeInput").value,
        eraProfile: document.getElementById("eraProfileInput").value || "modern",
        franchiseArchetype: document.getElementById("franchiseArchetypeInput").value || "balanced",
        rulesPreset: document.getElementById("rulesPresetInput").value || "standard",
        difficultyPreset: document.getElementById("difficultyPresetInput").value || "standard",
        challengeMode: document.getElementById("challengeModeInput").value || "open",
        enableOwnerMode: document.getElementById("ownerModeInput").checked,
        enableNarratives: document.getElementById("narrativesInput").checked,
        enableCompPicks: document.getElementById("compPicksInput").checked,
        enableChemistry: document.getElementById("chemistryInput").checked,
        controlledTeamId: resolveControlledTeamId(),
        // The Pages build ships without these developer-only inputs.
        pfrPath: document.getElementById("pfrPathInput")?.value.trim() || null,
        realismProfilePath: document.getElementById("profilePathInput")?.value.trim() || null
      }
    });
  });
}

async function resumeSlot(slot) {
  const preserveOpenLeague = hasOpenBrowserLeague();
  if (preserveOpenLeague && !await confirmLeagueReplacement(`Open saved franchise “${slot}”?`, "Open this save")) return;
  return enterGame(async () => {
    setStatus(`Loading ${slot}...`);
    await api("/api/saves/load", { method: "POST", body: { slot, ...(preserveOpenLeague && { preserveOpenLeague }) } });
  });
}

async function resumeBackup(slot) {
  const preserveOpenLeague = hasOpenBrowserLeague();
  if (preserveOpenLeague && !await confirmLeagueReplacement("Restore this backup?", "Restore this backup")) return;
  return enterGame(async () => {
    setStatus(`Restoring backup ${slot}...`);
    await api("/api/backups/load", { method: "POST", body: { slot, ...(preserveOpenLeague && { preserveOpenLeague }) } });
  });
}

async function deleteSlot() {
  const slot = document.getElementById("deleteSlotInput").value.trim();
  if (!slot) return;
  setStatus(`Deleting ${slot}...`);
  const response = await api("/api/saves/delete", { method: "POST", body: { slot } });
  state.saves = response.slots || [];
  renderSaves();
  setStatus("Ready");
}

async function deleteBackupSlot() {
  const slot = document.getElementById("deleteBackupInput").value.trim();
  if (!slot) return;
  setStatus(`Deleting backup ${slot}...`);
  const response = await api("/api/backups/delete", { method: "POST", body: { slot } });
  state.backups = response.slots || [];
  renderBackups();
  setStatus("Ready");
}

function bindEvents() {
  const openOptions = (buttonId, detailsId) => {
    document.getElementById(buttonId)?.addEventListener("click", () => {
      const details = document.getElementById(detailsId);
      details.hidden = false;
      details.open = true;
      details.scrollIntoView({ block: "start" });
      details.querySelector("summary")?.focus({ preventScroll: true });
    });
  };
  openOptions("manageSavesBtn", "savedLeaguesSection");
  openOptions("openScenariosBtn", "moreWaysToStart");
  openOptions("openLeagueOptionsBtn", "advanced");
  window.addEventListener("vsfgm:runtime-fallback", (event) => {
    const reason = event?.detail?.reason ? ` ${event.detail.reason}` : "";
    setStatus(`Server unreachable — switched to client-only mode.${reason}`);
    applyRuntimeModeUi();
  });

  document.getElementById("runtimeModeSelect")?.addEventListener("change", (event) => {
    if (navigationInFlight) {
      event.target.value = getRuntimeMode();
      return;
    }
    pendingNavigation = false;
    const mode = setRuntimeMode(event.target.value);
    event.target.value = mode;
    const statusText = mode === "client" ? "Loading client-only menu..." : "Loading server-backed menu...";
    // Saves belong to one runtime. Clear the previous runtime's rows before
    // the asynchronous reload so a user can never resume a stale cross-runtime
    // slot during the transition window.
    state.saves = [];
    state.savesDeferred = true;
    renderSaves();
    setStatus(statusText);
    if (mode === "client") {
      observeBackgroundTask(warmLocalRuntime, {
        surface: "setup",
        operation: "warm-local-runtime",
        authorityKey: mode
      });
    }
    loadSetup()
      .catch((error) => {
        setStatus(`Error: ${error.message}`);
      });
  });
  document.getElementById("modeInput")?.addEventListener("change", updateModeHelp);
  ["eraProfileInput", "franchiseArchetypeInput", "rulesPresetInput", "difficultyPresetInput", "challengeModeInput"].forEach((id) => {
    document.getElementById(id)?.addEventListener("change", renderConfigSummary);
  });

  const applyPreset = (preset) => {
    const quickStart = (state.configCatalog?.quickStarts || []).find((entry) => entry.id === preset)?.selections;
    if (!quickStart) return;
    document.getElementById("modeInput").value = quickStart.mode || "drive";
    applySettingsToForm({
      ...state.settings,
      ...quickStart
    });
  };

  // Quick Start cards honor their "Play now" promise: apply the era preset and
  // create the league in the same click (random team unless one was chosen).
  const quickStartLeague = async (preset, options = {}) => {
    try {
      applyPreset(preset);
      await createLeague(options);
    } catch (error) {
      setStatus(`Error: ${error.message}`);
    }
  };

  document.getElementById("presetModernBtn").addEventListener("click", () => quickStartLeague("modern"));
  document.getElementById("presetBalancedBtn").addEventListener("click", () => quickStartLeague("balanced"));
  document.getElementById("presetLegacyBtn").addEventListener("click", () => quickStartLeague("legacy"));
  document.getElementById("instantStartBtn")?.addEventListener("click", () => quickStartLeague("balanced", { fromHero: true }));
  document.getElementById("shareDetailedStatsInput")?.addEventListener("change", (event) => { event.target.dataset.touched = "1"; });
  // The Census panel on this page can change the choice too; keep the box in step.
  window.addEventListener("fa:community-participation", prepareShareChoice);
  // S133: franchise scenarios. One click takes a job with a built-in problem:
  // the balanced era with the scenario's franchise archetype.
  for (const card of document.querySelectorAll("[data-scenario]")) {
    card.addEventListener("click", async () => {
      try {
        applyPreset("balanced");
        const archetype = document.getElementById("franchiseArchetypeInput");
        if (archetype && [...archetype.options].some((option) => option.value === card.dataset.scenario)) archetype.value = card.dataset.scenario;
        await createLeague();
      } catch (error) {
        setStatus(`Error: ${error.message}`);
      }
    });
  }
  // One team choice, two pickers: whichever the visitor touches sets both.
  document.getElementById("heroTeamSelect")?.addEventListener("change", (event) => {
    const teamSelect = document.getElementById("teamSelect");
    if (teamSelect) teamSelect.value = keepTeamChoice(event.target.value, state.teams);
  });
  document.getElementById("teamSelect")?.addEventListener("change", syncHeroTeam);

  document.getElementById("createLeagueBtn").addEventListener("click", async () => {
    try {
      await createLeague();
    } catch (error) {
      setStatus(`Error: ${error.message}`);
    }
  });

  // Challenge code redemption: prefill the exact league a rival played.
  document.getElementById("applyChallengeCodeBtn")?.addEventListener("click", async () => {
    const { challengeFromSearch, decodeChallengeInput, isWeeklyChallengeCode } = await loadWeeklyChallenge();
    const input = document.getElementById("challengeCodeInput");
    const text = input?.value || "";
    // A pasted weekly link means this week's league, not a fixed code.
    try {
      const pasted = challengeFromSearch(new URL(text.trim()).search);
      if (pasted?.weekly) {
        await applyWeeklyChallenge();
        return;
      }
      if (pasted?.daily) {
        await applyDailyChallenge();
        return;
      }
    } catch { /* not a link — read it as a code */ }
    const decoded = decodeChallengeInput(text);
    if (!decoded) {
      setStatus("Invalid challenge code — check for typos and try again.");
      return;
    }
    applyChallenge(decoded, null, { weekly: isWeeklyChallengeCode(decoded, state.teams.map((team) => team.id)) });
  });
  document.getElementById("weeklyChallengeBtn")?.addEventListener("click", () => applyWeeklyChallenge());
  document.getElementById("dailyChallengeBtn")?.addEventListener("click", () => applyDailyChallenge());
  document.getElementById("copyWeeklyChallengeLinkBtn")?.addEventListener("click", async () => {
    const { challengeLink, WEEKLY_CHALLENGE_VALUE } = await loadWeeklyChallenge();
    const link = challengeLink(WEEKLY_CHALLENGE_VALUE, location.href);
    try {
      await navigator.clipboard.writeText(link);
      setStatus("Link copied. Anyone who opens it this week gets the same league.");
    } catch {
      prompt("Copy this week's challenge link:", link);
    }
  });

  document.getElementById("continueActiveBtn").addEventListener("click", async () => {
    try { await enterGame(); }
    catch (error) { setStatus(`Error: ${error.message}`); }
  });

  document.getElementById("resumeLatestBtn").addEventListener("click", async () => {
    try {
      const latest = state.saves[0];
      if (!latest) {
        setStatus("No save slots available.");
        return;
      }
      await resumeSlot(latest.slot);
    } catch (error) {
      setStatus(`Error: ${error.message}`);
    }
  });

  document.getElementById("refreshSavesBtn").addEventListener("click", async () => {
    try {
      await refreshSaves();
    } catch (error) {
      setStatus(`Error: ${error.message}`);
    }
  });

  document.getElementById("deleteSlotBtn").addEventListener("click", async () => {
    try {
      await deleteSlot();
    } catch (error) {
      setStatus(`Error: ${error.message}`);
    }
  });

  document.getElementById("refreshBackupsBtn").addEventListener("click", async () => {
    try {
      const payload = await api("/api/backups");
      state.backups = payload.slots || [];
      state.backupsDeferred = false;
      renderBackups();
      setStatus("Ready");
    } catch (error) {
      setStatus(`Error: ${error.message}`);
    }
  });

  document.getElementById("deleteBackupBtn").addEventListener("click", async () => {
    try {
      await deleteBackupSlot();
    } catch (error) {
      setStatus(`Error: ${error.message}`);
    }
  });

  document.getElementById("savesTable").addEventListener("click", async (event) => {
    const resumeBtn = event.target.closest("button[data-resume]");
    const useSlotBtn = event.target.closest("button[data-slot]");

    try {
      if (resumeBtn) {
        await resumeSlot(resumeBtn.dataset.resume);
        return;
      }
      if (useSlotBtn) {
        document.getElementById("deleteSlotInput").value = useSlotBtn.dataset.slot;
      }
    } catch (error) {
      setStatus(`Error: ${error.message}`);
    }
  });

  document.getElementById("backupsTable").addEventListener("click", async (event) => {
    const resumeBtn = event.target.closest("button[data-backup-resume]");
    const useSlotBtn = event.target.closest("button[data-backup-slot]");

    try {
      if (resumeBtn) {
        await resumeBackup(resumeBtn.dataset.backupResume);
        return;
      }
      if (useSlotBtn) {
        document.getElementById("deleteBackupInput").value = useSlotBtn.dataset.backupSlot;
      }
    } catch (error) {
      setStatus(`Error: ${error.message}`);
    }
  });

  document.getElementById("saveSearchInput").addEventListener("input", (event) => {
    state.saveSearch = event.target.value || "";
    renderSaves();
  });
}

function applyChallenge(decoded, message = null, { weekly = false } = {}) {
  // The challenge controls live under "More ways to start"; a link or code
  // that lands here opens it so the result is visible.
  const moreWays = document.getElementById("moreWaysToStart");
  if (moreWays) moreWays.open = true;
  // A weekly league starts from one complete preset, never whichever league
  // this browser last played. Ordinary challenge codes retain their scenario.
  if (weekly) {
    const selections = state.configCatalog?.quickStarts?.find((entry) => entry.id === "balanced")?.selections;
    if (!selections) throw new Error("The weekly challenge settings are not ready. Try again.");
    document.getElementById("modeInput").value = selections.mode;
    applySettingsToForm({ ...selections });
    for (const id of ["pfrPathInput", "profilePathInput"]) {
      const input = document.getElementById(id);
      if (input) input.value = "";
    }
  }
  document.getElementById("seedInput").value = decoded.seed;
  document.getElementById("startYearInput").value = decoded.startYear;
  const teamSelect = document.getElementById("teamSelect");
  if (teamSelect && [...teamSelect.options].some((o) => o.value === decoded.teamId)) {
    teamSelect.value = decoded.teamId;
    syncHeroTeam();
  }
  const archetype = document.getElementById("franchiseArchetypeInput");
  if (!weekly && archetype && [...archetype.options].some((o) => o.value === (decoded.archetype || "balanced"))) archetype.value = decoded.archetype || "balanced";
  saveRivalTarget(decoded.rivalSeasons ? decoded : null);
  setStatus(
    message ||
      (decoded.rivalSeasons
        ? `Challenge accepted — beat ${decoded.rivalSeasons} season${decoded.rivalSeasons === 1 ? "" : "s"}${decoded.rivalName ? ` set by ${decoded.rivalName}` : ""}. Create the league to begin.`
        : "Challenge league loaded — create the league to begin.")
  );
  document.getElementById("advanced").open = true;
  document.getElementById("createLeagueBtn")?.scrollIntoView?.({ block: "center", behavior: "smooth" });
}

async function currentWeeklyChallenge() {
  const { weeklyChallenge } = await loadWeeklyChallenge();
  return weeklyChallenge(state.teams.map((team) => team.id));
}

function weeklyClubLabel(challenge) {
  const team = state.teams.find((entry) => String(entry.id).toUpperCase() === challenge.teamId);
  return team ? `${teamCode(team)} ${team.name}` : challenge.teamId;
}

async function renderWeeklyChallenge() {
  const text = document.getElementById("weeklyChallengeText");
  const challenge = await currentWeeklyChallenge();
  if (!text || !challenge) return;
  const { weeklyObjective } = await import("./lib/weeklyChallengeScoreContract.js");
  const goal = weeklyObjective(challenge.key)?.goal || "Win a title in as few seasons as you can.";
  text.textContent = `Week ${challenge.week}: take over the ${weeklyClubLabel(challenge)}. This week's goal: ${goal} Your first season is scored. Everyone who plays this week starts the same league.`;
}

async function applyWeeklyChallenge() {
  const challenge = await currentWeeklyChallenge();
  if (!challenge) {
    setStatus("League data is still loading. Try again in a moment.");
    return;
  }
  applyChallenge(challenge, `Week ${challenge.week} challenge loaded: the ${weeklyClubLabel(challenge)}. Create the league to begin.`, { weekly: true });
}

// Today's league: same seed and club for everyone on the same UTC day, from the
// same complete preset as the weekly league so scores compare. The first
// season is scored for the day's board (public/lib/dailyChallengeContract.js).
async function applyDailyChallenge() {
  const { dailyChallenge } = await loadWeeklyChallenge();
  const challenge = dailyChallenge(state.teams.map((team) => team.id));
  if (!challenge) {
    setStatus("League data is still loading. Try again in a moment.");
    return;
  }
  const { dailyObjective } = await import("./lib/dailyChallengeContract.js");
  applyChallenge(challenge, `Today's league loaded: the ${weeklyClubLabel(challenge)}. Today's goal: ${dailyObjective(challenge.key)?.goal || ""} Your first season is scored. Create the league to begin.`, { weekly: true });
}

// A shared link (?challenge=weekly or ?challenge=<code>) sets up its league as
// soon as the club list is ready, so the person who opens it is one click away.
async function applyChallengeFromUrl() {
  if (!new URLSearchParams(location.search).has("challenge")) return;
  const moreWays = document.getElementById("moreWaysToStart");
  if (moreWays) moreWays.open = true;
  const { challengeFromSearch, isWeeklyChallengeCode } = await loadWeeklyChallenge();
  const request = challengeFromSearch(location.search);
  if (!request) return;
  if (request.weekly) await applyWeeklyChallenge();
  else if (request.daily) await applyDailyChallenge();
  else if (request.decoded) applyChallenge(request.decoded, null, { weekly: isWeeklyChallengeCode(request.decoded, state.teams.map((team) => team.id)) });
  else setStatus("That challenge link is damaged. Ask for the link again, or paste the code below.");
}

async function init() {
  mountClientRecoveryUi({
    onCheckpointReady: async () => {
      if (pendingNavigation) await enterGame();
    }
  });
  bindEvents();
  prepareShareChoice();
  setNavigationControlsDisabled(true);
  await loadSetup();
  observeBackgroundTask(applyChallengeFromUrl, { surface: "setup", operation: "apply-challenge-link", authorityKey: getRuntimeMode() });
}

init();

initThemeCustomizer("setupThemeToggleBtn");
