import { state, api } from "./appState.js";
import { decoratePlayerColumnFromRows, escapeHtml, formatHeight, renderPulseChips, renderTable, setElementTone, setMetricCardValue, setSelectOptions, teamCode, teamName } from "./appCore.js";
import { getProspectNarrative } from "./prospectNarratives.js";
import { observeBackgroundTask } from "./clientDiagnostics.js";
import { renderDecisionFacts } from "./decisionFacts.js";
import { lastFiledScoutingReport, nextScoutingVisit, scoutingGrades } from "./scoutingEvidence.js";

const MEDICAL_LABELS = { clean: "Medical: clean", monitor: "Medical: monitor", "red-flag": "Medical: RED FLAG" };
const MAKEUP_LABELS = { positive: "Makeup: positive", neutral: "Makeup: neutral", concern: "Makeup: concern" };
let onClockMarketPanelPromise = null;

function hydrateOnClockMarket(panel, market) {
  if (!market.active) return;
  const mount = panel.querySelector("[data-on-clock-market-mount]");
  if (!mount) return;
  mount.innerHTML = `<div class="narrative-empty">Verifying offers…</div>`;
  onClockMarketPanelPromise ||= import("./onClockTradeMarketPanel.js");
  observeBackgroundTask(onClockMarketPanelPromise, {
    surface: "draft",
    operation: "on-clock-market-panel",
    onSuccess(module) {
      if (mount.isConnected) mount.innerHTML = module.renderOnClockTradeMarket(market);
    },
    onError() {
      if (mount.isConnected) mount.innerHTML = `<div class="narrative-empty">Live offers are unavailable.</div>`;
    }
  });
}

// Investment-gated interview/medical reads (S29) — "-" until enough points are
// spent on this prospect to have earned the intel; never fabricated for free.
export function formatScoutingFlags(flags) {
  if (!flags || (!flags.makeup && !flags.medical)) return "-";
  const parts = [];
  if (flags.makeup) parts.push(MAKEUP_LABELS[flags.makeup.bucket] || "Makeup: unknown");
  if (flags.medical) parts.push(MEDICAL_LABELS[flags.medical.level] || "Medical: unknown");
  return parts.join(" · ");
}

export function buildDraftPressureModel({ draft = null, scoutingBoard = [], rosterNeeds = [], controlledTeamId = null } = {}) {
  if (!draft) {
    return {
      status: "No active draft",
      tone: "neutral",
      isUserPick: false,
      chips: ["Prepare board"],
      targets: [],
      insight: "Prepare the board before draft day so team-fit targets are already staged."
    };
  }

  const currentTeam = draft.order?.[draft.currentPick - 1] || null;
  const currentSlot = draft.slots?.[draft.currentPick - 1] || null;
  const isUserPick = Boolean(controlledTeamId && currentTeam === controlledTeamId && !draft.completed);
  const picksUntilUser = draft.completed
    ? 0
    : Math.max(0, (draft.order || []).slice(Math.max(0, draft.currentPick - 1)).findIndex((teamId) => teamId === controlledTeamId));
  const needByPosition = new Map(
    (rosterNeeds || []).map((need) => [String(need.position || "").toUpperCase(), Number(need.delta || 0)])
  );
  const boardRank = new Map((scoutingBoard || []).map((id, index) => [id, index + 1]));
  const candidates = (draft.available || [])
    .slice(0, 40)
    .map((prospect, index) => {
      const position = String(prospect.position || prospect.pos || "").toUpperCase();
      const board = boardRank.get(prospect.id) || null;
      const needGap = needByPosition.get(position) || 0;
      const rank = Number(prospect.scouting?.rank || index + 1);
      const projectedRound = Number(prospect.scouting?.projectedRound || 9);
          const currentRound = currentSlot?.round || Math.max(1, Math.ceil((draft.currentPick || 1) / 32));
      const value = (100 - rank) + (board ? 35 - board : 0) + (needGap < 0 ? Math.abs(needGap) * 8 : 0) + Math.max(0, projectedRound - currentRound) * 4;
      const boardPressure = board ? Math.max(0, 22 - board) : 0;
      const waitWindow = isUserPick ? 0 : picksUntilUser;
      const urgency = Math.max(0, boardPressure + (needGap < 0 ? 8 : 0) + Math.max(0, currentRound - projectedRound + 1) * 6 - waitWindow * 2);
      const stealRisk = urgency >= 24 ? "critical" : urgency >= 14 ? "high" : urgency >= 6 ? "watch" : "low";
      const narrative = getProspectNarrative(prospect);
      return {
        id: prospect.id,
        player: prospect.name,
        pos: position,
        rank,
        board,
        needGap,
        label: needGap < 0 ? `Need ${Math.abs(needGap)}` : board ? `Board ${board}` : `Rank ${rank}`,
        stealRisk,
        urgency,
        value,
        story: narrative.backstory,
        pressureTrait: narrative.pressureTrait,
        grades: scoutingGrades(prospect.scouting?.scoutedOverall, prospect.scouting?.clubOverall),
        measurables: [
          Number.isFinite(Number(prospect.workout?.forty)) ? `${Number(prospect.workout.forty).toFixed(2)} forty` : null,
          Number.isFinite(Number(prospect.measurements?.wingspanInches)) ? `${Number(prospect.measurements.wingspanInches).toFixed(1)}″ wingspan` : null,
          Number.isFinite(Number(prospect.workout?.vertical)) ? `${Number(prospect.workout.vertical).toFixed(1)}″ vertical` : null
        ].filter(Boolean).join(" · ")
      };
    })
    .sort((a, b) => b.value - a.value)
    .slice(0, 3);

  const status = draft.completed
    ? "Draft complete"
    : isUserPick
      ? "You are on the clock"
      : picksUntilUser > 0
        ? `${picksUntilUser} picks until your room`
        : "CPU pick in progress";
  const tone = isUserPick ? "danger" : picksUntilUser <= 5 ? "warning" : "accent";
  const provenance = currentSlot?.compensatory
    ? `Compensatory pick (${teamCode(currentSlot.teamId)})`
    : currentSlot?.acquired
      ? `Acquired from ${teamCode(currentSlot.originalTeamId)}`
      : null;
  const chips = [
    ...(provenance ? [provenance] : []),
    `${(draft.available || []).length} prospects left`,
    candidates[0] ? `Steal risk ${candidates[0].stealRisk}` : "Steal risk none",
    candidates[0]?.needGap < 0 ? `Top need ${candidates[0].pos}` : "Best value watch",
    scoutingBoard.length ? `${scoutingBoard.length} board targets` : "No board targets"
  ];
  const top = candidates[0];
  const insight = top
    ? `${top.player} is the room's pressure target at ${top.pos}: ${top.label.toLowerCase()}, rank ${top.rank}, ${top.stealRisk} steal risk. ${isUserPick ? "Pick or pass now; the model sees this as the highest-leverage board decision." : "Watch the board until the user window arrives."}`
    : "No available prospects are loaded yet.";

  return { status, tone, isUserPick, chips, targets: candidates, insight };
}

export function renderDraft() {
  const draft = state.draftState;
  if (!draft) {
    state.selectedDraftProspectId = null;
    document.getElementById("draftStatusText").textContent = "No active draft";
    document.getElementById("draftStageText").textContent = "-";
    document.getElementById("draftOnClockText").textContent = "-";
    document.getElementById("draftUserWindowText").textContent = "-";
    document.getElementById("draftSelectedText").textContent = "Selected Prospect: None";
    renderTable("draftTable", []);
    renderTable("draftAvailableTable", []);
    renderDraftWarRoom();
    return;
  }

  const currentTeam = draft.order?.[draft.currentPick - 1] || "-";
  const isUserPick = currentTeam === state.dashboard?.controlledTeamId;
  const availableProspects = (draft.available || []).slice(0, 60);
  if (state.selectedDraftProspectId && !availableProspects.some((prospect) => prospect.id === state.selectedDraftProspectId)) {
    state.selectedDraftProspectId = null;
  }
  document.getElementById("draftStatusText").textContent = draft.completed
    ? "Draft Complete"
    : `Pick ${draft.currentPick} / ${draft.totalPicks}`;
  document.getElementById("draftStageText").textContent = draft.completed ? "Completed" : "Draft In Progress";
  document.getElementById("draftOnClockText").textContent = currentTeam;
  document.getElementById("draftUserWindowText").textContent = isUserPick ? "User On Clock" : "CPU On Clock";

  const latestSelections = (draft.selections || []).slice(-50).reverse();
  const rows = latestSelections.length
    ? latestSelections.map((selection) => ({
        pick: selection.pick,
        round: selection.round,
        team: selection.teamId,
        player: selection.player,
        pos: selection.pos
      }))
    : (draft.mockDraft || []).map((selection) => ({
        pick: selection.pick,
        round: Math.floor((selection.pick - 1) / 32) + 1,
        team: selection.teamId,
        player: selection.player,
        pos: selection.pos
      }));

  renderTable("draftTable", rows);

  const availableRows = availableProspects.map((prospect, index) => ({
    id: prospect.id,
    rank: prospect.scouting?.rank || index + 1,
    player: prospect.name,
    pos: prospect.position,
    age: prospect.age,
    height: formatHeight(prospect.heightInches),
    weight: prospect.weightLbs || "-",
    // S133: draft-day measurables. Size and workouts are public, and the
    // games now read them (Frame Matters), so the board shows them.
    wingspan: Number.isFinite(Number(prospect.measurements?.wingspanInches)) ? `${Number(prospect.measurements.wingspanInches).toFixed(1)}″` : "-",
    forty: Number.isFinite(Number(prospect.workout?.forty)) ? Number(prospect.workout.forty).toFixed(2) : "-",
    // S108 — the scout's read, not the answer key. True OVR/POT stay with the
    // engine; the board sells the reveal and this table no longer undercuts it.
    publicOvr: prospect.scouting?.scoutedOverall ?? "-",
    clubOvr: prospect.scouting?.clubOverall ?? "-",
    scoutPot: prospect.scouting?.scoutedPotential ?? "-",
    // S137: how sure the room is. The potential read is within this many points.
    scoutRead: prospect.scouting?.scoutSplit ? `${prospect.scouting.scoutSplit.label.replace("Scouts ", "")} ±${prospect.scouting.scoutSplit.band}` : "-",
    projRnd: prospect.scouting?.projectedRound || "-",
    board: state.scoutingBoardDraft.indexOf(prospect.id) >= 0 ? state.scoutingBoardDraft.indexOf(prospect.id) + 1 : "-",
    action: isUserPick && !draft.completed ? "Select / Draft" : ""
  }));
  renderTable("draftAvailableTable", availableRows);
  decoratePlayerColumnFromRows("draftAvailableTable", availableRows, { idKeys: ["id"] });
  const selectedProspect = availableProspects.find((prospect) => prospect.id === state.selectedDraftProspectId) || null;
  document.getElementById("draftSelectedText").textContent = selectedProspect
    ? `Selected Prospect: ${selectedProspect.name} (${selectedProspect.position})`
    : "Selected Prospect: None";
  document.getElementById("draftAvailableTable")?.querySelectorAll("tr").forEach((tr, index) => {
    if (index === 0) return;
    const prospect = availableRows[index - 1];
    const cell = tr.lastElementChild;
    if (!prospect || !cell) return;
    cell.innerHTML = isUserPick && !draft.completed
      ? `<button data-draft-select-id="${escapeHtml(prospect.id)}">Select</button> <button data-draft-player-id="${escapeHtml(prospect.id)}">Draft</button>`
      : "";
  });
  renderDraftWarRoom();
}

export function renderDraftWarRoom() {
  const panel = document.getElementById("draftWarRoomPanel");
  if (!panel) return;
  const model = buildDraftPressureModel({
    draft: state.draftState,
    scoutingBoard: state.scoutingBoardDraft,
    rosterNeeds: state.dashboard?.rosterNeeds || [],
    controlledTeamId: state.dashboard?.controlledTeamId || null
  });
  const market = state.draftState?.onClockTradeMarket || { active: false, offers: [] };
  panel.hidden = false;
  panel.innerHTML = `
    <h3>${escapeHtml(model.status)}</h3>
    <div class="draft-pressure-chips">
      ${model.chips.map((chip) => `<span>${escapeHtml(chip)}</span>`).join("")}
    </div>
    <div class="draft-target-grid">
      ${model.targets.length ? model.targets.map((target) => `
        <div class="draft-target-card">
          <strong>${escapeHtml(target.player || target.id)}</strong>
          <div>${escapeHtml(target.pos)}${target.board || target.needGap < 0 ? ` · ${escapeHtml(target.label)}` : ""}</div>
          ${renderDecisionFacts([["Public grade", target.grades.publicOverall ?? "—"], ["Club report", target.grades.clubOverall ?? "—"], ["Scout rank", target.rank], ["Board urgency", target.stealRisk]])}
          ${target.measurables ? `<div class="draft-target-measurables small">${escapeHtml(target.measurables)}</div>` : ""}
          <div class="draft-target-story">${escapeHtml(target.story || "The room has no background read yet.")}</div>
          ${model.isUserPick ? `<button type="button" data-draft-select-id="${escapeHtml(target.id)}">Select ${escapeHtml(target.player || target.id)}</button>` : ""}
        </div>`).join("") : `<div class="narrative-empty">No draft targets loaded yet.</div>`}
    </div>
    ${market.active ? `<div data-on-clock-market-mount></div>` : ""}
    <div class="small">${escapeHtml(model.insight)}</div>
  `;
  hydrateOnClockMarket(panel, market);
}

export function renderScouting() {
  const scouting = state.scouting;
  const focus = document.getElementById("scoutingFocusSelect");
  if (!scouting?.active && !scouting?.prospects?.length) {
    state.scoutingBoardDraft = [];
    setSelectOptions("scoutingFocusSelect", [{ value: "", label: "No draft class loaded" }]);
    if (focus) focus.disabled = true;
    document.getElementById("scoutingPointsText").textContent = "Points: 0";
    document.getElementById("scoutingLockText").textContent = "Board: Unlocked";
    document.getElementById("scoutingBoardText").textContent = "Board: 0 / 20";
    setElementTone("scoutingPointsText", null);
    setElementTone("scoutingLockText", null);
    setElementTone("scoutingBoardText", null);
    setMetricCardValue("scoutingPointsCard", "-", "accent");
    setMetricCardValue("scoutingBoardCard", "-", "accent");
    setMetricCardValue("scoutingLockCard", "-", "warning");
    renderScoutingSpotlight(false);
    renderPulseChips("scoutingPulseBar", [], "Scouting signals will appear here");
    const insight = document.getElementById("scoutingInsightText");
    if (insight) insight.textContent = "Use the table to scout prospects and build a top-20 board.";
    renderTable("scoutingTable", []);
    renderTable("scoutingReportTable", []);
    return;
  }

  const availableSet = new Set((scouting.prospects || []).map((prospect) => prospect.playerId));
  state.scoutingBoardDraft = (scouting.locked ? scouting.board || [] : state.scoutingBoardDraft || [])
    .filter((playerId) => availableSet.has(playerId))
    .slice(0, 20);
  if (!scouting.locked && !state.scoutingBoardDraft.length && Array.isArray(scouting.board) && scouting.board.length) {
    state.scoutingBoardDraft = scouting.board.filter((playerId) => availableSet.has(playerId)).slice(0, 20);
  }

  document.getElementById("scoutingPointsText").textContent = `Points: ${scouting.points || 0}`;
  document.getElementById("scoutingLockText").textContent = scouting.locked ? "Board: Locked" : "Board: Unlocked";
  document.getElementById("scoutingBoardText").textContent = `Board: ${state.scoutingBoardDraft.length} / 20`;
  setElementTone("scoutingPointsText", (scouting.points || 0) > 0 ? "positive" : "warning");
  setElementTone("scoutingLockText", scouting.locked ? "warning" : "positive");
  setElementTone("scoutingBoardText", state.scoutingBoardDraft.length >= 20 ? "warning" : "accent");
  const rows = (scouting.prospects || []).slice(0, 140).map((prospect) => ({
    id: prospect.playerId,
    playerId: prospect.playerId,
    player: prospect.player,
    pos: prospect.pos,
    age: prospect.age,
    rank: prospect.rank,
    projRnd: prospect.projectedRound,
    forty: prospect.combine40,
    publicOvr: prospect.baselineScout ?? "-",
    clubOvr: prospect.scoutedOverall ?? "-",
    fit: prospect.fitLabel ? `${prospect.fitLabel} (${prospect.schemeFit ?? "-"})` : prospect.schemeFit ?? "-",
    coverage: Number.isFinite(prospect.confidence) ? `${prospect.confidence}/100` : "-",
    intel: formatScoutingFlags(prospect.flags),
    board: state.scoutingBoardDraft.indexOf(prospect.playerId) >= 0 ? state.scoutingBoardDraft.indexOf(prospect.playerId) + 1 : "-",
    action: "Scout / Board"
  }));
  renderTable("scoutingTable", rows);
  decoratePlayerColumnFromRows("scoutingTable", rows, { idKeys: ["playerId"] });
  document.getElementById("scoutingTable")?.querySelectorAll("tr").forEach((tr, index) => {
    if (index === 0) return;
    const prospect = rows[index - 1];
    const cell = tr.lastElementChild;
    if (!prospect || !cell) return;
    const onBoard = state.scoutingBoardDraft.includes(prospect.playerId);
    const boardButtons = scouting.locked ? [] : onBoard
      ? [
          `<button data-board-move="up" data-player-id="${escapeHtml(prospect.playerId)}">Up</button>`,
          `<button data-board-move="down" data-player-id="${escapeHtml(prospect.playerId)}">Down</button>`,
          `<button data-board-toggle="remove" data-player-id="${escapeHtml(prospect.playerId)}">Remove</button>`
        ]
      : [`<button data-board-toggle="add" data-player-id="${escapeHtml(prospect.playerId)}">Add To Board</button>`];
    cell.innerHTML = [
      `<button data-scout-player-id="${escapeHtml(prospect.playerId)}">Scout</button>`,
      ...boardButtons
    ].join(" ");
  });

  const reportRows = (scouting.weeklyReports || [])
    .slice(0, 20)
    .flatMap((report) =>
      (report.evaluations || []).map((evaluation) => ({
        year: report.year,
        week: report.week,
        playerId: evaluation.playerId,
        player: evaluation.player,
        pos: evaluation.pos,
        revealed: evaluation.revealed,
        delta: evaluation.delta,
        coverage: Number.isFinite(evaluation.confidence) ? `${evaluation.confidence}/100` : "-",
        points: evaluation.pointsSpent
      }))
    )
    .slice(0, 120);
  renderTable("scoutingReportTable", reportRows);
  decoratePlayerColumnFromRows("scoutingReportTable", reportRows, { idKeys: ["playerId"] });
  const insight = document.getElementById("scoutingInsightText");
  if (insight) {
    const boardLead = state.scoutingBoardDraft[0] || scouting.prospects?.[0]?.playerId;
    const options = rows.map((prospect) => ({ value: prospect.playerId, label: `${prospect.player} (${prospect.pos})` }));
    setSelectOptions("scoutingFocusSelect", options, availableSet.has(focus?.value) ? focus.value : boardLead);
    if (focus) focus.disabled = options.length === 0;
    insight.textContent = scouting.locked ? "Scouting updates reports while the board order stays locked." : "Add prospects to build your draft board.";
    setMetricCardValue("scoutingPointsCard", String(scouting.points || 0), (scouting.points || 0) > 0 ? "positive" : "warning");
    setMetricCardValue("scoutingBoardCard", `${state.scoutingBoardDraft.length} / 20`, state.scoutingBoardDraft.length >= 20 ? "warning" : "accent");
    setMetricCardValue("scoutingLockCard", scouting.locked ? "Locked" : "Open", scouting.locked ? "warning" : "positive");
    renderScoutingSpotlight();
  }
}

export function renderScoutingSpotlight(boardLoaded = true) {
  const spotlight = document.getElementById("scoutingSpotlight");
  if (!spotlight) return;
  const scouting = state.scouting;
  const selectedId = document.getElementById("scoutingFocusSelect")?.value;
  const featured = boardLoaded && scouting?.prospects?.find((prospect) => prospect.playerId === selectedId);
  if (!featured) {
    const message = document.createElement(boardLoaded ? "p" : "div");
    message.className = "small";
    message.textContent = boardLoaded
      ? "Prospect reports will appear when the next draft class is available."
      : "Load the board to compare the public grade and your club's report.";
    spotlight.replaceChildren(message);
    return;
  }
  const { publicOverall, clubOverall, difference } = scoutingGrades(featured.baselineScout, featured.scoutedOverall);
  const report = lastFiledScoutingReport(scouting.weeklyReports, featured.playerId);
  const visit = nextScoutingVisit(featured, scouting);
  const differenceLabel = difference === null ? "No comparison yet" : difference === 0 ? "Same grade" : `${difference > 0 ? "+" : ""}${difference} OVR`;
  const visitDetail = visit.spend === 0 ? "Earn more scouting points to file another report."
    : visit.milestone && visit.spend >= visit.required ? `Unlock the ${visit.milestone} and update the club report.`
      : visit.milestone ? `Put ${visit.spend} points toward the ${visit.milestone}. It needs ${visit.required} more.`
        : "File another club report before setting the draft board.";
  const notes = [featured.flags?.makeup?.note, featured.flags?.medical?.note].filter(Boolean);

  spotlight.innerHTML = `
    ${renderDecisionFacts([
      ["Public grade", publicOverall ?? "—"], ["Club report", clubOverall ?? "Awaiting report"], ["Grade difference", differenceLabel],
      ["Staff coverage", Number.isFinite(featured.confidence) ? `${featured.confidence}/100` : "—"],
      ["Points invested", featured.pointsSpent ?? 0], ["Last filed report", report ? `${report.year} · Week ${report.week}` : "—"]
    ])}
    <div class="control-spotlight-card scouting-visit">
      <strong>Next visit</strong>
      <p class="small">${escapeHtml(visitDetail)}</p>
      ${visit.spend > 0 ? `<button id="scoutSpotlightBtn" type="button" data-scout-player-id="${escapeHtml(featured.playerId)}" data-scout-spend="${visit.spend}">Spend ${visit.spend} scouting point${visit.spend === 1 ? "" : "s"}</button>` : ""}
    </div>
    ${notes.length ? `<ul class="scouting-intel-notes">${notes.map((note) => `<li>${escapeHtml(note)}</li>`).join("")}</ul>` : ""}
  `;

  renderPulseChips(
    "scoutingPulseBar",
    [
      featured.fitLabel ? `Scheme fit ${featured.fitLabel}` : null,
      featured.projectedRound ? `Projected round ${featured.projectedRound}` : null,
      notes.length ? formatScoutingFlags(featured.flags) : null
    ],
    "Scouting signals will appear here"
  );
}

// The combine table loads when the combine is shown, not with the draft screen
// (S133 moved it out to keep the draft island's declared headroom).
export function renderCombineResults() {
  return import("./draftCombineTable.js").then((table) => table.renderCombineResults());
}

// S86 [audit #2] — the reveal body lives in ./draftPickReveal.js and is loaded
// on demand. If the modal is absent OR the module fails to load, the pick still
// proceeds: the reveal is flavour and must never cost the player their pick.
export async function showDraftPickReveal(prospect, teamName, onConfirm) {
  const modal = document.getElementById("draftPickRevealModal");
  if (!modal) { onConfirm(); return; }
  try {
    const draft = state.draftState;
    const round = draft?.slots?.[draft.currentPick - 1]?.round || Math.max(1, Math.ceil((draft?.currentPick || 1) / 32));
    const module = await import("./draftPickReveal.js");
    module.renderDraftPickReveal(modal, prospect, teamName, onConfirm, { round });
  } catch {
    onConfirm();
  }
}
