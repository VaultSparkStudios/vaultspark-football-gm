/**
 * Mobile decision deck: auto-enable at ≤ 640px, matching collapsed navigation.
 * Explicit Settings/Full View choices override viewport detection.
 * The old innerWidth <= 480 gate was overcorrected to 980px in S63,
 * swallowing tablet navigation. Wider viewports retain the full shell.
 */

import { buildFranchiseCommandStack } from "./franchiseCommandCenter.js";
import { tradeWindow } from "./tradeWindow.js";
import { gameplaySurface } from "./gameplayNavigation.js";
import { teamCodeFrom } from "./teamDisplay.js";
import { deriveTrophyRoad, readEarnedAchievements, renderTrophyRoad } from "./achievements.js";
import { buildThreeHorizonBlueprint } from "./franchiseArchitecture.js";
import { findTeamStanding, formatTeamRecord } from "./teamRecord.js";
import { browserStorage } from "./browserStorage.js";
import { describeOpeningScouting } from "./startScenarioContract.js";

const MOBILE_PREF_KEY = "vsfgm_mobile_loop";
// An explicit choice must work for this tab even when persistence is denied.
let tabPreference = null;
let workspaceOpen = false;

// Mode detection

// Kept aligned with CSS and responsive captures by tablet-decision-deck.test.js.
export const MOBILE_AUTO_MAX_WIDTH = 640;

export function isMobileModeEnabled(width = null) {
  if (workspaceOpen) return false;
  if (tabPreference !== null) return tabPreference;
  let stored = null;
  try { stored = browserStorage()?.getItem(MOBILE_PREF_KEY); } catch { /* use viewport default */ }
  if (stored === "1") return true;
  if (stored === "0") return false;
  const viewport = Number.isFinite(width) ? width : window.innerWidth;
  return viewport <= MOBILE_AUTO_MAX_WIDTH;
}

export function setMobileModeEnabled(enabled) {
  setMobileWorkspaceOpen(false);
  tabPreference = Boolean(enabled);
  try { browserStorage()?.setItem(MOBILE_PREF_KEY, tabPreference ? "1" : "0"); } catch { /* this tab keeps the choice */ }
  _applyBodyClass(tabPreference);
}

export function setMobileWorkspaceOpen(open) {
  workspaceOpen = open === true;
  const returnButton = document.getElementById("returnQuickViewBtn");
  if (returnButton) returnButton.hidden = !workspaceOpen;
  if (workspaceOpen) _applyBodyClass(false);
}

function _applyBodyClass(enabled) {
  document.body.classList.toggle("mobile-loop-active", !!enabled);
  // Do not leave an open navigation drawer underneath the full-screen deck.
  if (enabled) document.body.classList.remove("mobile-nav-open");
}

// Render the mobile overlay

export function renderMobileOverlay(state, onAdvanceWeek) {
  const overlay = document.getElementById("mobileLoopOverlay");
  if (!overlay) return;
  const focused = document.activeElement;
  const focusId = overlay.contains(focused) ? focused.id : "";
  const focusChoice = overlay.contains(focused) ? focused.dataset.mobileDecisionChoiceOption : null;
  const focusDecision = overlay.contains(focused) ? focused.dataset.mobileDecisionChoiceIndex : null;

  const d = state.dashboard;
  if (!d) {
    overlay.innerHTML = `<div class="ml-loading">Loading franchise…</div>`;
    return;
  }

  const team        = d.controlledTeam || {};
  const standings   = d.latestStandings || [];
  const myRow       = findTeamStanding(standings, team) || {};
  const record      = formatTeamRecord(myRow);
  const capSpace    = d.cap?.capSpace ?? null;
  const phase       = d.phase || "";
  const newsHead    = (state.newsRows || [])[0]?.headline || "";
  const needs       = (d.rosterNeeds || [])
    .slice(0, 4)
    .map((need) => need?.pos || need?.position || (typeof need === "string" ? need : null))
    .filter(Boolean)
    .join(", ");

  const phaseContext = mobilePhaseContext(d);
  const openingScouting = d.openingContractProgress?.status === "active" && d.currentYear === d.startScenarioReceipt?.appliedAt?.year
    ? describeOpeningScouting(d.startScenarioReceipt) : null;

  // Injury count
  const injuredCount = (d.injuryReport || []).filter((e) => e.teamId === d.controlledTeamId).length;
  const pressureStack = buildMobilePressureStack({
    dashboard: d,
    newsRows: state.newsRows || []
  });
  const decisionDeck = buildMobileDecisionDeck({
    dashboard: d,
    newsRows: state.newsRows || [],
    pendingDecision: phase === "regular-season" ? d.gmDecisionQueue?.[0] || null : null,
    pendingChoice: state.mobilePendingDecisionChoice || null
  });
  const blockingIndex = decisionDeck.findIndex((card) => card.blocking);
  const blocker = decisionDeck[blockingIndex];
  const advance = decisionDeck.at(-1);
  const showHeadline = newsHead && ![...decisionDeck, ...pressureStack].some((card) => card.detail === newsHead);
  const primaryLabel = blocker?.action === "choose-gm-decision" ? "Review GM decision"
    : blocker?.targetTab === "draftTab" ? "Open Draft Room"
    : blocker?.title || (decisionDeck.some((card) => card.selectedChoiceId) ? "Commit Plan & Advance" : advance.title);
  const mastery = d.gmLegacy?.mastery || null;
  const objective = buildThreeHorizonBlueprint({
    dashboard: d,
    gmLegacy: d.gmLegacy || null,
    mastery,
    trophyRoad: deriveTrophyRoad({ dashboard: d, recentBoxScores: state.recentBoxScores || [], earned: readEarnedAchievements() }, 3)
  }).find((lane) => lane.id === "legacy");

  overlay.innerHTML = `
    <div class="ml-card">
      <div class="ml-header">
        <div class="ml-team">${_esc(team.name || team.abbrev || "Your Franchise")}</div>
        <div class="ml-record">${_esc(record)}</div>
      </div>
      <div class="ml-meta">
        ${_esc(phase.replace(/-/g, " "))} · Year ${d.currentYear} · Week ${d.currentWeek}
      </div>

      ${showHeadline ? `<div class="ml-news-ticker">${_esc(newsHead)}</div>` : ""}

      <div class="ml-stats-row">
        <div class="ml-stat">
          <div class="ml-stat-label">Cap Space</div>
          <div class="ml-stat-value">${_fmtMoney(capSpace)}</div>
        </div>
        <div class="ml-stat">
          <div class="ml-stat-label">${_esc(phaseContext.label)}</div>
          <div class="ml-stat-value">${_esc(phaseContext.value)}</div>
        </div>
        ${injuredCount ? `<div class="ml-stat">
          <div class="ml-stat-label">Injured</div>
          <div class="ml-stat-value negative">${injuredCount}</div>
        </div>` : ""}
      </div>

      ${needs ? `<div class="ml-needs"><strong>Roster Needs:</strong> ${_esc(needs)}</div>` : ""}

      ${openingScouting ? `<section class="ml-needs" aria-label="Opening scouting call"><strong>${_esc(openingScouting.label)}</strong> · ${_esc(openingScouting.detail)}</section>` : ""}

      <div class="ml-decision-deck" aria-label="General Manager decision deck">
        ${decisionDeck.slice(0, -1).map((card, index) => renderDecisionCard(card, index)).join("")}
      </div>

      ${objective ? `<button type="button" class="ml-architect-objective" data-mobile-objective data-target-tab="${_escAttr(objective.targetTab)}" data-target-id="${_escAttr(objective.targetId)}">
        <span class="ml-pressure-kicker">${_esc(objective.label)}</span>
        <strong>${_esc(objective.title)}</strong>
        <span>${_esc(objective.milestone)}</span>
        ${objective.evidenceBoundary ? `<small>${_esc(objective.evidenceBoundary)}</small>` : ""}
      </button>` : ""}

      <div class="ml-pressure-stack" aria-label="Franchise pressure stack">
        ${pressureStack.map((item, index) => `
          <button class="ml-pressure-card ${_escAttr(item.tone)}" data-mobile-pressure-index="${index}" data-target-tab="${_escAttr(item.targetTab || "")}" data-target-id="${_escAttr(item.targetId || "")}">
            <span class="ml-pressure-kicker">${_esc(item.kicker)}</span>
            <strong>${_esc(item.title)}</strong>
            <span>${_esc(item.detail)}</span>
          </button>
        `).join("")}
      </div>

      <section class="ml-trophy-road" aria-label="Trophy Road"><div id="mobileTrophyRoadContent"></div></section>

      <div class="ml-actions">
        <button class="ml-btn primary" id="mlAdvanceWeekBtn" type="button">${_esc(primaryLabel)}</button>
        <button class="ml-btn" id="mlFullViewBtn">Full View</button>
      </div>
    </div>
  `;

  renderTrophyRoad({ dashboard: d, recentBoxScores: state.recentBoxScores || [] });
  if (focusId) document.getElementById(focusId)?.focus({ preventScroll: true });
  else if (focusChoice != null && focusDecision != null) {
    overlay.querySelector(`[data-mobile-decision-choice-index="${focusDecision}"][data-mobile-decision-choice-option="${focusChoice}"]`)
      ?.focus({ preventScroll: true });
  }

  document.getElementById("mlAdvanceWeekBtn")?.addEventListener("click", () => {
    if (!blocker) {
      onAdvanceWeek?.();
      return;
    }
    const firstChoice = overlay.querySelector(`[data-mobile-decision-choice-index="${blockingIndex}"]`);
    if (firstChoice) {
      firstChoice.focus({ preventScroll: true });
      firstChoice.scrollIntoView({ block: "center" });
      return;
    }
    overlay.dispatchEvent(new CustomEvent("vsfgm:mobile-decision", { detail: blocker }));
  });

  overlay.querySelectorAll("[data-mobile-decision-index]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const index = Number(btn.dataset.mobileDecisionIndex || 0);
      const decision = decisionDeck[index];
      if (!decision) return;
      overlay.dispatchEvent(new CustomEvent("vsfgm:mobile-decision", { detail: decision }));
    });
  });

  overlay.querySelectorAll("[data-mobile-decision-choice-index]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const cardIndex = Number(btn.dataset.mobileDecisionChoiceIndex || 0);
      const choiceIndex = Number(btn.dataset.mobileDecisionChoiceOption || 0);
      const decision = decisionDeck[cardIndex];
      const choice = decision?.choices?.[choiceIndex];
      if (!decision || !choice) return;
      overlay.dispatchEvent(new CustomEvent("vsfgm:mobile-gm-decision-choice", {
        detail: {
          decisionId: decision.decisionId,
          choiceId: choice.id,
          type: decision.type,
          year: decision.year,
          week: decision.week,
          occurrenceKey: decision.occurrenceKey
        }
      }));
    });
  });

  overlay.querySelectorAll("[data-mobile-pressure-index]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const index = Number(btn.dataset.mobilePressureIndex || 0);
      const pressure = pressureStack[index];
      if (!pressure) return;
      overlay.dispatchEvent(new CustomEvent("vsfgm:mobile-pressure", { detail: pressure }));
    });
  });
  overlay.querySelector("[data-mobile-objective]")?.addEventListener("click", (event) => {
    overlay.dispatchEvent(new CustomEvent("vsfgm:mobile-pressure", {
      detail: {
        title: objective?.title,
        targetTab: event.currentTarget.dataset.targetTab,
        targetId: event.currentTarget.dataset.targetId
      }
    }));
  });

  // Exit mobile mode to full view
  document.getElementById("mlFullViewBtn")?.addEventListener("click", () => {
    setMobileModeEnabled(false);
    document.getElementById("mobileLoopOverlay")?.classList.add("hidden");
    document.getElementById("game-workspace")?.focus({ preventScroll: true });
  });
}

// Init on load

/**
 * Apply the current gate verdict to the overlay.
 * Exported so the resize listener and the Settings toggle share one path.
 */
export function syncMobileMode(state, onAdvanceWeek) {
  const overlay = document.getElementById("mobileLoopOverlay");
  if (!overlay) return false;
  const active = isMobileModeEnabled();
  _applyBodyClass(active);
  if (active) {
    overlay.classList.remove("hidden");
    renderMobileOverlay(state, onAdvanceWeek);
  } else {
    overlay.classList.add("hidden");
  }
  return active;
}

export function initMobileLoop(state, onAdvanceWeek) {
  const overlay = document.getElementById("mobileLoopOverlay");
  if (!overlay) return;
  syncMobileMode(state, onAdvanceWeek);

  // Re-evaluate on viewport change. The gate used to run only at boot, so
  // rotating a tablet or resizing a window left the player in whichever mode
  // they happened to load in.
  if (!overlay.dataset.resizeWired && typeof window.addEventListener === "function") {
    overlay.dataset.resizeWired = "1";
    let frame = null;
    window.addEventListener("resize", () => {
      if (frame) return;
      frame = setTimeout(() => {
        frame = null;
        syncMobileMode(state, onAdvanceWeek);
      }, 150);
    });
  }
}

// Helpers

function displayWords(value) {
  return String(value).replaceAll("-", " ").replace(/^./, (letter) => letter.toUpperCase());
}

export function mobilePhaseContext(dashboard) {
  const { phase, postseasonProgress, controlledTeamId, teams } = dashboard;
  if (phase === "offseason") {
    const stage = dashboard.offseasonPipeline?.stage;
    return { label: "Offseason", value: stage ? displayWords(stage) : "Preparing next season" };
  }
  if (phase === "season-awards") return { label: "Season review", value: `${dashboard.currentYear} complete` };
  const game = phase === "postseason" ? postseasonProgress?.nextGame
    : dashboard.currentWeekSchedule?.games?.find(({ homeTeamId, awayTeamId }) => homeTeamId === controlledTeamId || awayTeamId === controlledTeamId);
  if (game) return { label: phase === "postseason" ? "Playoff game" : "Next game",
    value: `${teamCodeFrom(teams, game.homeTeamId)} vs ${teamCodeFrom(teams, game.awayTeamId)}` };
  if (phase === "postseason") return { label: "Postseason", value: "No game scheduled" };
  return { label: "Next game", value: dashboard.controlledOnBye ? "Bye week" : "No game scheduled" };
}

export function buildMobilePressureStack({ dashboard = {}, newsRows = [] } = {}) {
  const controlledTeamId = dashboard.controlledTeamId;
  const team = dashboard.controlledTeam || {};
  const expectation = team.owner?.expectation || {};
  const fan = dashboard.fanSentiment || {};
  const capSpace = dashboard.cap?.capSpace ?? null;
  const injuries = (dashboard.injuryReport || []).filter((entry) => entry.teamId === controlledTeamId);
  const week = Number(dashboard.currentWeek || 0);
  const phase = String(dashboard.phase || "").toLowerCase();
  const rosterNeeds = (dashboard.rosterNeeds || []).map((need) => need.pos || need.position || need).filter(Boolean);
  const newsHead = newsRows[0]?.headline || "";
  const cards = [];


  if (expectation.ultimatum?.active) {
    cards.push({
      kicker: "Owner mandate",
      title: displayWords(expectation.mandate || "Ultimatum active"),
      detail: `${expectation.ultimatum.weeksLeft ?? "?"} week${expectation.ultimatum.weeksLeft === 1 ? "" : "s"} left: ${expectation.ultimatum.consequence || "results required"}.`,
      targetTab: "overviewTab",
      targetId: "ownerUltimatumBanner",
      tone: "danger"
    });
  } else if (Number.isFinite(expectation.heat) || expectation.mandate) {
    const heat = Number.isFinite(expectation.heat) ? expectation.heat : null;
    cards.push({
      kicker: "Owner pressure",
      title: displayWords(expectation.mandate || "Build trust"),
      detail: heat == null
        ? "Mandate is active; keep the plan aligned before advancing."
        : `Heat ${heat}/100${expectation.trend ? `, ${expectation.trend}` : ""}.`,
      targetTab: "overviewTab",
      targetId: "overviewTeamSpotlight",
      tone: heat != null && heat >= 75 ? "danger" : heat != null && heat >= 55 ? "warning" : "neutral"
    });
  }

  if (Number.isFinite(fan.approval)) {
    cards.push({
      kicker: "Fan pulse",
      title: fan.label || "Fan approval",
      detail: `${Math.round(fan.approval)}/100${fan.trend ? `, ${fan.trend}` : ""}${fan.reasons?.[0] ? `: ${fan.reasons[0]}` : ""}.`,
      targetTab: "overviewTab",
      targetId: "fanSentimentCard",
      tone: fan.approval < 45 ? "danger" : fan.approval < 65 ? "warning" : "positive"
    });
  }

  if (capSpace != null && capSpace < 0) {
    cards.push({
      kicker: "Cap pressure",
      title: "Over the cap",
      detail: `${_fmtMoney(capSpace)} space. Fix contracts before simulating too far.`,
      targetTab: "contractsTab",
      targetId: "contractsSpotlight",
      tone: "danger"
    });
  }

  if (injuries.length) {
    cards.push({
      kicker: "Trainer report",
      title: `${injuries.length} ${injuries.length === 1 ? "injury" : "injuries"} on your roster`,
      detail: "Check depth before advancing the week.",
      targetTab: "depthTab",
      targetId: "depthTable",
      tone: injuries.length >= 3 ? "danger" : "warning"
    });
  }

  const deadline = tradeWindow(dashboard);
  if (deadline.closing) {
    const topNeed = rosterNeeds[0] || "roster";
    cards.push({
      kicker: "Deadline window",
      title: "Trade market is live",
      detail: deadline.weeksLeft === 0
        ? `Week ${week}: the window shuts at the end of this week — price ${topNeed} help or sell now.`
        : `Week ${week}: price ${topNeed} help or sell before the window shuts after Week ${deadline.deadlineWeek}.`,
      targetTab: "overviewTab",
      targetId: "tradeDeadlinePanel",
      tone: "warning"
    });
  }

  if (!cards.length && newsHead) {
    cards.push({
      kicker: "League pulse",
      title: "Latest headline",
      detail: newsHead,
      ...gameplaySurface("leagueNews"),
      tone: "neutral"
    });
  }

  if (!cards.length) {
    cards.push({
      kicker: "Franchise state",
      title: "No urgent pressure",
      detail: "Advance when the roster plan is set.",
      targetTab: null,
      tone: "positive"
    });
  }

  return cards.slice(0, 4);
}

export function buildMobileDecisionDeck(input = {}) {
  return buildFranchiseCommandStack(input);
}
function renderDecisionCard(card, index) {
  const common = `
    <span class="ml-decision-kicker">${_esc(card.kicker)}</span>
    <strong>${_esc(card.title)}</strong>
    <span>${_esc(card.detail)}</span>
  `;
  if (card.action === "choose-gm-decision" && card.choices?.length) {
    return `
      <article class="ml-decision-card ${_escAttr(card.tone)} ml-decision-card-with-options" data-action="${_escAttr(card.action)}">
        ${common}
        <div class="ml-decision-options" aria-label="GM decision options">
          ${card.choices.map((choice, choiceIndex) => `
            <button class="ml-decision-option-btn ${card.selectedChoiceId === choice.id ? "selected" : ""}" aria-pressed="${card.selectedChoiceId === choice.id}" data-mobile-decision-choice-index="${index}" data-mobile-decision-choice-option="${choiceIndex}">
              <span>${_esc(choice.label)}</span>
              ${choice.effect ? `<small>${_esc(choice.effect)}</small>` : ""}
              ${renderChoiceBoundary(choice.preview || choice.boundary)}
            </button>
          `).join("")}
        </div>
      </article>
    `;
  }
  return `
    <button class="ml-decision-card ${_escAttr(card.tone)}" data-mobile-decision-index="${index}" data-action="${_escAttr(card.action)}" data-target-tab="${_escAttr(card.targetTab || "")}">
      ${common}
    </button>
  `;
}

function renderChoiceBoundary(preview = null) {
  if (!preview) return "";
  const rows = [
    preview.subject?.name ? `Who: ${preview.subject.name}${preview.subject.position ? ` (${preview.subject.position})` : ""}` : null,
    preview.timing ? `When: ${preview.timing}` : null,
    preview.exactAction ? `Action: ${preview.exactAction}` : null,
    preview.successRule ? `Success: ${preview.successRule}` : null
  ].filter(Boolean);
  if (preview.availability === "unavailable") rows.push("Availability: no eligible immediate candidate; fails closed or becomes the declared promise.");
  return rows.length
    ? `<span class="ml-decision-boundary">${rows.map((row) => `<small>${_esc(row)}</small>`).join("")}</span>`
    : "";
}

function _esc(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function _escAttr(s) {
  return _esc(s).replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function _fmtMoney(value) {
  if (value == null) return "—";
  const abs = Math.abs(value);
  const prefix = value < 0 ? "-" : "";
  if (abs >= 1_000_000) return `${prefix}$${(abs / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000)     return `${prefix}$${(abs / 1_000).toFixed(0)}K`;
  return `${prefix}$${abs}`;
}
