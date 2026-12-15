// The depth chart: rows you drag, the numbers you need on every row, and saving
// as you go. Loaded on first use (see renderDepthChart in tabRoster.js).
import { state, api } from "./appState.js";
import { escapeHtml, fmtMoney, formatActionError, formatHeight } from "./appCore.js";
import { loadDepthChart } from "./gameFlow.js";
import { bindDepthReorder } from "./depthReorder.js";
import { injuryStatus } from "./injuryStatus.js";
import { buildLineupBrief } from "./lineupBrief.js";
import { observeBackgroundTask } from "./clientDiagnostics.js";
import { ratingStrip } from "./ratingStrip.js";

export function depthManualShareMap(position) {
  return state.depthManualShares?.[position] || {};
}

export function depthDefaultShares(position) {
  return state.depthDefaultShares?.[position] || [];
}

export function formatDepthSharePercent(value) {
  if (value == null) return "–";
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return "-";
  return `${Math.round(numeric * 100)}%`;
}

export function roundDepthShare(value) {
  return Number(Math.max(0, Math.min(1, value || 0)).toFixed(3));
}

export function totalDepthShares(values = []) {
  return values.reduce((sum, value) => sum + value, 0);
}

export function resolveDepthShareValues(ids, defaults, manualShares) {
  const baseShares = ids.map((_, index) => roundDepthShare(defaults[index] ?? 0.02));
  const targetTotal = Number(totalDepthShares(baseShares).toFixed(3));
  const manualIndexes = [];
  const shares = baseShares.slice();

  for (const [index, playerId] of ids.entries()) {
    const manualShare = Number(manualShares?.[playerId]);
    if (!Number.isFinite(manualShare)) continue;
    manualIndexes.push(index);
    shares[index] = roundDepthShare(manualShare);
  }

  if (!manualIndexes.length) return baseShares;

  let manualTotal = totalDepthShares(manualIndexes.map((index) => shares[index]));
  if (manualTotal > targetTotal && manualTotal > 0) {
    const scale = targetTotal / manualTotal;
    for (const index of manualIndexes) shares[index] = roundDepthShare(shares[index] * scale);
    manualTotal = totalDepthShares(manualIndexes.map((index) => shares[index]));
  }

  const autoIndexes = ids.map((_, index) => index).filter((index) => !manualIndexes.includes(index));
  const autoTarget = Math.max(0, Number((targetTotal - manualTotal).toFixed(3)));
  if (autoIndexes.length) {
    const autoBaseTotal = totalDepthShares(autoIndexes.map((index) => baseShares[index]));
    const autoFallback = autoIndexes.length ? autoTarget / autoIndexes.length : 0;
    for (const index of autoIndexes) {
      shares[index] =
        autoBaseTotal > 0
          ? roundDepthShare(baseShares[index] * (autoTarget / autoBaseTotal))
          : roundDepthShare(autoFallback);
    }
  }

  if (totalDepthShares(shares) <= 0.001) return baseShares;

  const rounded = shares.map((value) => roundDepthShare(value));
  const delta = Number((targetTotal - totalDepthShares(rounded)).toFixed(3));
  if (Math.abs(delta) >= 0.001) {
    const adjustmentIndex = [...autoIndexes, ...manualIndexes].reverse().find((index) => rounded[index] + delta >= 0);
    if (Number.isInteger(adjustmentIndex)) rounded[adjustmentIndex] = roundDepthShare(rounded[adjustmentIndex] + delta);
  }
  return rounded;
}

export function updateDepthShare(position, playerId, rawValue) {
  if (!state.depthManualShares[position]) state.depthManualShares[position] = {};
  const defaultShare = depthDefaultShares(position)[state.depthOrder.indexOf(playerId)] ?? 0.02;
  if (rawValue == null || rawValue === "") {
    delete state.depthManualShares[position][playerId];
    return;
  }
  const parsed = Number(rawValue);
  if (!Number.isFinite(parsed)) return;
  const normalized = Math.max(0, Math.min(100, parsed)) / 100;
  if (Math.abs(normalized - defaultShare) < 0.001) {
    delete state.depthManualShares[position][playerId];
    return;
  }
  state.depthManualShares[position][playerId] = Number(normalized.toFixed(3));
}

const DEPTH_CATEGORY_COLUMNS = [["athleticism", "ATH", "Athleticism"], ["technique", "TEC", "Technique"], ["footballIq", "IQ", "Football IQ"], ["instincts", "INS", "Instincts"]];
const POSITION_NAMES = Object.freeze({ QB: "Quarterbacks", RB: "Running backs", WR: "Wide receivers", TE: "Tight ends",
  OL: "Offensive line", DL: "Defensive line", LB: "Linebackers", DB: "Defensive backs", K: "Kickers", P: "Punters" });

function depthRatingTier(value) {
  return value >= 85 ? "elite" : value >= 75 ? "good" : value >= 65 ? "fair" : "low";
}

function depthRatingCell(value, label) {
  if (!Number.isFinite(value)) return `<td class="depth-num">–</td>`;
  return `<td class="depth-num" data-label="${label}"><span class="depth-rating depth-rating--${depthRatingTier(value)}">${value}</span></td>`;
}

function depthStatus(player, row) {
  const injury = injuryStatus(player?.injury);
  if (injury?.state === "out") return { out: true, text: `Injured · ${injury.weeks} wk${injury.weeks === 1 ? "" : "s"}` };
  if (player?.suspensionWeeks > 0) return { out: true, text: `Suspended · ${player.suspensionWeeks} wk` };
  const designation = player?.designations || {};
  if (designation.ir) return { out: true, text: "Injured reserve" };
  if (designation.pup) return { out: true, text: "PUP list" };
  if (designation.nfi) return { out: true, text: "NFI list" };
  if (designation.gameDayInactive) return { out: true, text: "Inactive" };
  if (player?.rosterSlot === "reserve") return { out: true, text: "Reserve" };
  if (player?.rosterSlot === "practice") return { out: true, text: "Practice squad" };
  if (row?.available === false) return { out: true, text: "Out" };
  return injury?.state === "questionable" ? { out: false, text: "Questionable" } : { out: false, text: "Ready" };
}

function depthPlayerMeta(player) {
  if (!player) return "";
  const years = Number(player.experience) || 0;
  return [
    Number.isFinite(player.age) ? `Age ${player.age}` : "",
    years ? `Yr ${years + 1}` : "Rookie",
    player.heightInches ? formatHeight(player.heightInches) : "",
    player.weightLbs ? `${player.weightLbs} lb` : ""
  ].filter(Boolean).join(" · ");
}

function depthAbilities(rows = []) {
  return rows.map(({ label, value }) => `<span class="depth-ability">${escapeHtml(label)} <b>${escapeHtml(value)}</b></span>`).join("") || "–";
}

function addOverviewCell(row, label, value = "") {
  const cell = row.insertCell();
  if (label) cell.dataset.label = label;
  cell.textContent = value;
  return cell;
}

function renderAllDepthPositions(table) {
  table.classList.remove("depth-board");
  table.classList.add("depth-overview");
  bindDepthBoard(table);
  for (const id of ["depthBestLineupBtn", "saveDepthBtn", "depthUndoBtn", "depthCompare", "depthSuggestion"]) document.getElementById(id).hidden = true;
  const roster = new Map(state.depthRoster.map(player => [player.id, player]));
  const ratingsView = document.getElementById("depthRatingsView").value;
  const ratingsLabel = document.getElementById("depthRatingsView").selectedOptions[0].textContent;
  const links = document.getElementById("depthRoomLinks");
  if (!links.firstElementChild) {
    for (const [position, name] of Object.entries(POSITION_NAMES)) {
      const jump = Object.assign(document.createElement("button"), { type: "button", textContent: position });
      jump.dataset.depthJump = position;
      jump.setAttribute("aria-label", `Jump to ${name.toLowerCase()}`);
      links.append(jump);
    }
  }
  links.hidden = false;
  table.replaceChildren();
  const head = table.createTHead().insertRow();
  for (const label of ["Order", "Player", "OVR", "POT", ratingsLabel, "Status"]) {
    head.append(Object.assign(document.createElement("th"), { scope: "col", textContent: label }));
  }
  for (const [position, name] of Object.entries(POSITION_NAMES)) {
    const ordered = state.depthChart?.[position] || [];
    const ranks = new Map(ordered.map((id, index) => [id, index + 1]));
    const shares = new Map((state.depthSnapShare?.[position] || []).map(row => [row.playerId, row]));
    const ids = new Set(ordered);
    for (const player of roster.values()) if (player.pos === position) ids.add(player.id);
    const players = [...ids].map(id => roster.get(id)).filter(Boolean);
    const body = table.createTBody();
    body.dataset.depthPosition = position;
    const headingRow = body.insertRow();
    headingRow.className = "depth-position-heading";
    const heading = Object.assign(document.createElement("th"), { scope: "rowgroup", colSpan: 6 });
    const open = Object.assign(document.createElement("button"), { type: "button", textContent: name });
    open.dataset.depthOpenPosition = position;
    open.setAttribute("aria-label", `Open ${name.toLowerCase()} position room`);
    const count = Object.assign(document.createElement("span"), { textContent: `${players.length} player${players.length === 1 ? "" : "s"}` });
    heading.append(open, count);
    headingRow.append(heading);
    if (!players.length) addOverviewCell(body.insertRow(), "", "No players listed").colSpan = 6;
    for (const player of players) {
      const share = shares.get(player.id);
      const status = depthStatus(player, share);
      const rank = ranks.get(player.id);
      const role = rank ? `${rank}${share?.role ? ` · ${share.role}` : ""}` : "Outside chart";
      const row = body.insertRow();
      row.dataset.depthOverviewRow = player.id;
      row.classList.toggle("depth-row--out", status.out);
      addOverviewCell(row, "Order", role);
      const nameCell = addOverviewCell(row);
      nameCell.className = "depth-player-cell";
      const dossier = Object.assign(document.createElement("button"), { type: "button", className: "link-btn", textContent: player.name });
      dossier.dataset.playerId = player.id;
      nameCell.append(dossier);
      for (const [label, value] of [["OVR", player.overall], ["POT", player.potential]]) {
        const cell = addOverviewCell(row, label);
        cell.className = "depth-num";
        if (Number.isFinite(value)) {
          const rating = Object.assign(document.createElement("span"), { className: `depth-rating depth-rating--${depthRatingTier(value)}`, textContent: value });
          cell.append(rating);
        } else {
          cell.textContent = "–";
        }
      }
      const ratings = addOverviewCell(row, ratingsLabel);
      ratings.className = "depth-abilities";
      ratings.append(ratingStrip(player, ratingsView));
      if (player.pos !== position && ratings.firstElementChild) {
        const label = Object.assign(document.createElement("small"), { className: "depth-cross-position", textContent: `Ratings at ${player.pos}` });
        ratings.prepend(label);
      }
      addOverviewCell(row, "Status", status.text);
    }
  }
  document.getElementById("depthRoomSummary").textContent = `${roster.size} roster players. Open a position room to compare players or set the lineup.`;
  document.getElementById("depthStatusText").textContent = "Full roster depth chart";
  observeBackgroundTask(() => import("./rosterPortraits.js").then(({ mountRosterPortraits }) => mountRosterPortraits(table, state.depthRoster)),
    { surface: "ui-island", operation: "depth:player-portraits" });
}

let lineupBrief = null;

function renderDepthComparison() {
  const compare = document.getElementById("depthCompare");
  const first = document.getElementById("depthCompareFirst");
  const second = document.getElementById("depthCompareSecond");
  const output = document.getElementById("depthCompareResult");
  const room = state.depthOrder.map(id => state.depthRoster.find(player => player.id === id)).filter(Boolean);
  compare.hidden = room.length < 2;
  lineupBrief = null;
  document.getElementById("lineupBriefFallback").hidden = true;
  document.getElementById("lineupBriefStatus").textContent = "";
  if (compare.hidden) return;
  const defaults = [room[0].id, room[1].id];
  for (const [index, select] of [first, second].entries()) {
    const selected = select.value;
    select.replaceChildren(...room.map(player => new Option(player.name, player.id)));
    select.value = room.some(player => player.id === selected) ? selected : defaults[index];
  }
  const { position } = depthSelection();
  const shares = state.depthSnapShare?.[position] || [];
  const exclusive = ["QB", "K", "P"].includes(position);
  const options = [first, second].map(select => {
    const player = room.find(row => row.id === select.value);
    const snapshot = shares.find(row => row.playerId === player.id);
    return { player, status: depthStatus(player, snapshot), share: exclusive ? null : snapshot?.snapShare };
  });
  const dashboard = state.dashboard;
  lineupBrief = buildLineupBrief({ year: dashboard.currentYear, week: dashboard.currentWeek,
    team: document.getElementById("depthTeamSelect").selectedOptions[0]?.textContent || "", position, options });
  const table = document.createElement("table");
  table.setAttribute("aria-label", "Player comparison");
  const headings = table.createTHead().insertRow();
  headings.insertCell();
  for (const option of lineupBrief.options) {
    const header = document.createElement("th");
    header.scope = "col";
    const button = Object.assign(document.createElement("button"), { type: "button", className: "link-btn", textContent: option.name });
    button.dataset.playerId = option.id;
    header.append(button);
    headings.append(header);
  }
  const body = table.createTBody();
  const addRow = (label, value) => {
    const row = body.insertRow();
    row.append(Object.assign(document.createElement("th"), { scope: "row", textContent: label }));
    for (const option of lineupBrief.options) row.insertCell().textContent = value(option) ?? "–";
  };
  addRow("Availability", option => option.status);
  addRow("Cap hit", option => option.capHit == null ? null : fmtMoney(option.capHit));
  if (!exclusive) addRow("Saved snap share", option => formatDepthSharePercent(option.snapShare));
  lineupBrief.ratingLabels.forEach((label, index) => addRow(label, option => option.grades[index]));
  output.replaceChildren(table);
}

export function renderDepthBoard() {
  const position = document.getElementById("depthPositionSelect")?.value;
  const table = document.getElementById("depthTable");
  if (!table) return;
  document.getElementById("depthRatingsViewLabel").hidden = position !== "ALL";
  document.getElementById("depthRoomLinks").hidden = position !== "ALL";
  if (position === "ALL") return renderAllDepthPositions(table);
  table.classList.remove("depth-overview");
  const exclusiveRole = ["QB", "K", "P"].includes(position);
  const ids = state.depthOrder?.length ? state.depthOrder : state.depthChart?.[position] || [];
  const shareRows = state.depthSnapShare?.[position] || [];
  const shareRowById = new Map(shareRows.map((row) => [row.playerId, row]));
  const rosterById = new Map(state.depthRoster.map((player) => [player.id, player]));
  const defaults = depthDefaultShares(position);
  const manualShares = depthManualShareMap(position);
  const resolvedShares = resolveDepthShareValues(ids, defaults, manualShares);
  const canEdit = canEditDepthChart();
  for (const id of ["depthBestLineupBtn", "saveDepthBtn"]) document.getElementById(id).hidden = !canEdit;
  if (!canEdit || !ids.length) document.getElementById("depthUndoBtn").hidden = true;
  const ready = ids.filter(id => !depthStatus(rosterById.get(id), shareRowById.get(id)).out);
  const firstReady = rosterById.get(ready[0])?.name || shareRowById.get(ready[0])?.player;
  const access = canEdit ? "Changes save automatically." : "Viewing another club’s lineup.";
  document.getElementById("depthRoomSummary").textContent = `${firstReady ? `${firstReady} leads available ${position} players. ` : "No eligible player is listed. "}${ready.length} of ${ids.length} available. ${access}`;
  renderDepthComparison();
  if (!ids.length) {
    table.innerHTML = "<tr><td>No players loaded for this position</td></tr>";
    document.getElementById("depthStatusText").textContent = "No players loaded for this position";
    return;
  }
  bindDepthBoard(table);
  const headers = ["", "#", "Player", "OVR", "POT", ...DEPTH_CATEGORY_COLUMNS.map(([, short, label]) => `<abbr title="${label}">${short}</abbr>`), "Best at", "Status", "Contract", "Snap share"];
  table.classList.add("depth-board");
  table.innerHTML = `
  <tr>${headers.map((label) => `<th>${label}</th>`).join("")}</tr>
  ${ids
  .map((playerId, index) => {
  const player = rosterById.get(playerId);
  const shareRow = shareRowById.get(playerId) || shareRows[index];
  const name = player?.name || shareRow?.player || "Unknown";
  const defaultShare = defaults[index] ?? shareRows[index]?.defaultSnapShare ?? shareRows[index]?.snapShare ?? 0.02;
  const manualShare = manualShares[playerId];
  const effectiveShare = resolvedShares[index] ?? shareRows[index]?.snapShare ?? defaultShare;
  const categories = player?.attributes?.categories || {};
  const abilities = player?.attributes?.topAbilities || [];
  const status = depthStatus(player, shareRow);
  const contract = player?.contract;
  const id = escapeHtml(playerId);
  return `
  <tr data-depth-row="${id}" class="${status.out ? "depth-row--out" : ""}">
  <td class="depth-grip-cell">
  <div class="depth-action-group">
  <button type="button" class="depth-grip" data-depth-grip="${id}" aria-label="Move ${escapeHtml(name)}. Drag, or press the up and down arrow keys." title="Drag to reorder" ${canEdit ? "" : "disabled"}>⠿</button>
  <span class="depth-steps">
  <button type="button" class="depth-step" data-depth-move="up" data-depth-player-id="${id}" aria-label="Move ${escapeHtml(name)} up" ${!canEdit || index === 0 ? "disabled" : ""}>▲</button>
  <button type="button" class="depth-step" data-depth-move="down" data-depth-player-id="${id}" aria-label="Move ${escapeHtml(name)} down" ${!canEdit || index === ids.length - 1 ? "disabled" : ""}>▼</button>
  </span>
  </div>
  </td>
  <td class="depth-num" data-label="Rank"><strong>${index + 1}</strong><span class="depth-role">${escapeHtml(shareRows[index]?.role || `${position}${index + 1}`)}</span></td>
  <td class="depth-player-cell" data-depth-player-name>
  <button class="link-btn" data-player-id="${id}">${escapeHtml(name)}</button>
  <span class="depth-meta">${escapeHtml(depthPlayerMeta(player))}</span>
  </td>
  ${depthRatingCell(player?.overall, "OVR")}
  ${depthRatingCell(player?.potential ?? shareRow?.potential, "POT")}
  ${DEPTH_CATEGORY_COLUMNS.map(([key, short]) => depthRatingCell(categories[key], short)).join("")}
  <td class="depth-abilities" data-label="Best at">${depthAbilities(abilities)}</td>
  <td data-label="Status"><span class="depth-status ${status.out ? "depth-status--out" : status.text === "Questionable" ? "depth-status--questionable" : ""}">${escapeHtml(status.text)}</span></td>
  <td data-label="Contract">${contract?.yearsRemaining ? `${contract.yearsRemaining} yr · ${escapeHtml(fmtMoney(contract.capHit || contract.salary || 0))}` : "–"}</td>
  <td data-label="Snap share">
  <div class="depth-share-cell">
  <input class="depth-share-input" type="number" min="0" max="100" step="1" aria-label="Snap share for ${escapeHtml(name)}"
  value="${escapeHtml(Math.round(effectiveShare * 100))}" data-depth-share-input="${id}" ${exclusiveRole || !canEdit ? "disabled" : ""} />
  <span class="small">%</span>
  <button data-depth-share-reset="${id}" title="Use the automatic share (${escapeHtml(formatDepthSharePercent(defaultShare))})" ${exclusiveRole || !canEdit || !Number.isFinite(manualShare) ? "disabled" : ""}>Auto</button>
  </div>
  </td>
  </tr>`;
  })
  .join("")}
  `;
  observeBackgroundTask(() => import("./rosterPortraits.js").then(({ mountRosterPortraits }) => mountRosterPortraits(table, state.depthRoster)),
    { surface: "ui-island", operation: "depth:player-portraits" });
  // A reload after saving re-renders on a later tick (the chart is loaded on
  // demand), so the save confirmation is handed to the render that follows it.
  const savedStatus = statusAfterReload?.key === state.depthLoadedKey ? statusAfterReload.text : null;
  document.getElementById("depthStatusText").textContent = savedStatus || (exclusiveRole
    ? `The healthy ${position}1 plays every snap. The next ready player steps in if he is hurt.`
    : `Drag a row to reorder. Snap shares set themselves from the order unless you type one.`);
  if (savedStatus) statusAfterReload = null;
}

let statusAfterReload = null;

function depthSelection() {
  return {
    teamId: document.getElementById("depthTeamSelect").value,
    position: document.getElementById("depthPositionSelect").value
  };
}

function selectionKey({ teamId, position }) {
  return `${teamId}:${position}`;
}

function canEditDepthChart() {
  const selection = depthSelection();
  return selection.position !== "ALL" && selection.teamId === state.dashboard?.controlledTeamId && selectionKey(selection) === state.depthLoadedKey;
}

function setDepthStatus(text) {
  const status = document.getElementById("depthStatusText");
  if (status) status.textContent = text;
}

// Snap shares typed since the last save started. A reload replaces the chart
// from the saved league, so anything typed while one is in flight is put back
// afterwards instead of being lost.
const pendingSharesByRoom = new Map();

function restorePendingShares(selection) {
  const { teamId, position } = depthSelection();
  if (teamId !== selection.teamId || position !== selection.position || !canEditDepthChart()) return false;
  const pendingShares = pendingSharesByRoom.get(selectionKey(selection));
  if (!pendingShares?.size) return false;
  for (const [playerId, value] of pendingShares) updateDepthShare(position, playerId, value);
  renderDepthBoard();
  queueDepthAutosave();
  return true;
}

function postDepthChart({ teamId, position }) {
  // Everything typed so far is in this payload.
  const key = selectionKey({ teamId, position });
  if (state.depthLoadedKey !== key) return Promise.reject(new Error("This position is still loading. Try again when its players appear."));
  pendingSharesByRoom.delete(key);
  const playerIds = [...state.depthOrder];
  return api("/api/depth-chart", {
    method: "POST",
    body: {
      teamId,
      position,
      playerIds,
      snapShares: playerIds.reduce((acc, playerId) => {
        const manualShare = state.depthManualShares?.[position]?.[playerId];
        if (Number.isFinite(manualShare)) acc[playerId] = manualShare;
        return acc;
      }, {})
    }
  });
}

let autosaveTimer = null;
let autosaveRun = 0;

function notifySaved() {
  document.getElementById("depthTable")?.dispatchEvent(new CustomEvent("depth-saved"));
}

/** The explicit Save button retries or commits the controlled club's order. */
export async function saveDepthBoard() {
  if (!canEditDepthChart()) return;
  const selection = depthSelection();
  clearTimeout(autosaveTimer);
  queuedSelection = null;
  autosaveRun += 1;
  await postDepthChart(selection);
  const current = depthSelection();
  if (current.teamId !== selection.teamId || current.position !== selection.position) return;
  await loadDepthChart();
  restorePendingShares(selection);
  notifySaved();
}

// Only the club you run saves on its own. Looking at a rival's chart never
// writes anything; the Save button stays the explicit path everywhere.
// The club and position a queued save belongs to, or null when none is queued.
let queuedSelection = null;

// Leaving the chart (another position, another club, a manual reload) must not
// drop a change that is still waiting to save. Send it now, for the group it
// was made in, and let the navigation carry on.
function flushDepthAutosave() {
  if (!queuedSelection) return;
  const selection = queuedSelection;
  queuedSelection = null;
  clearTimeout(autosaveTimer);
  autosaveRun += 1;
  postDepthChart(selection)
    .then(notifySaved)
    .catch((error) => setDepthStatus(`Depth chart not saved: ${formatActionError(error)}`));
}

function queueDepthAutosave() {
  const selection = depthSelection();
  if (!canEditDepthChart()) return;
  clearTimeout(autosaveTimer);
  const run = ++autosaveRun;
  queuedSelection = selection;
  autosaveTimer = setTimeout(async () => {
    queuedSelection = null;
    try {
      await postDepthChart(selection);
      if (run !== autosaveRun) return;
      const current = depthSelection();
      if (current.teamId !== selection.teamId || current.position !== selection.position) return;
      if (document.activeElement?.matches?.("input[data-depth-share-input]")) {
        setDepthStatus("Depth chart saved.");
        notifySaved();
        return;
      }
      statusAfterReload = { key: selectionKey(selection), text: "Depth chart saved." };
      await loadDepthChart();
      restorePendingShares(selection);
      notifySaved();
    } catch (error) {
      setDepthStatus(`Depth chart not saved: ${formatActionError(error)}`);
    }
  }, 700);
}

function moveWithinList(ids, id, delta) {
  const next = [...ids];
  const from = next.indexOf(id);
  if (from < 0) return next;
  const to = Math.max(0, Math.min(next.length - 1, from + delta));
  if (to === from) return next;
  next.splice(from, 1);
  next.splice(to, 0, id);
  return next;
}

function applyDepthOrder(ids, { focusId = null, announce = null } = {}) {
  if (!canEditDepthChart()) return;
  const table = document.getElementById("depthTable");
  const undo = document.getElementById("depthUndoBtn");
  if (ids.join("|") === state.depthOrder.join("|")) {
    renderDepthBoard();
    return;
  }
  state.depthUndoOrder = [...state.depthOrder];
  state.depthOrder = ids;
  state.depthEditEpoch = (state.depthEditEpoch || 0) + 1;
  renderDepthBoard();
  if (undo) undo.hidden = false;
  if (focusId) table?.querySelector(`[data-depth-grip="${CSS.escape(focusId)}"]`)?.focus({ preventScroll: true });
  if (announce) setDepthStatus(announce);
  queueDepthAutosave();
}

function announceMove(playerId) {
  const { position } = depthSelection();
  const name = state.depthRoster.find((player) => player.id === playerId)?.name || "Player";
  setDepthStatus(`${name} is now ${position}${state.depthOrder.indexOf(playerId) + 1}.`);
}

function stepDepthPlayer(playerId, delta) {
  applyDepthOrder(moveWithinList(state.depthOrder, playerId, delta), { focusId: playerId });
  announceMove(playerId);
}

function bindDepthBoard(table) {
  if (table.dataset.depthBoard) return;
  table.dataset.depthBoard = "ready";
  document.getElementById("depthRatingsView").addEventListener("change", renderDepthBoard);
  document.getElementById("depthRoomLinks").addEventListener("click", (event) => {
    const position = event.target.closest("[data-depth-jump]")?.dataset.depthJump;
    const heading = table.querySelector(`[data-depth-open-position="${position}"]`);
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView({ block: "center" });
  });
  const preview = document.getElementById("depthSuggestion");
  const suggest = document.getElementById("depthBestLineupBtn");
  let suggestion = null;
  function closeSuggestion() {
    suggestion = null;
    preview.hidden = true;
  }
  // Capture phase, so the pending save is sent before the handlers that load
  // the next chart run. The selects have already changed value by then, which
  // is why the queued save remembers its own club and position.
  for (const [id, type] of [["depthTeamSelect", "change"], ["depthPositionSelect", "change"], ["loadDepthBtn", "click"]]) {
    document.getElementById(id)?.addEventListener(type, () => {
      closeSuggestion();
      if (type === "change") state.depthUndoOrder = null;
      if (type === "change") document.getElementById("depthUndoBtn").hidden = true;
      flushDepthAutosave();
    }, true);
  }
  for (const id of ["depthCompareFirst", "depthCompareSecond"]) document.getElementById(id).addEventListener("change", renderDepthComparison);
  document.getElementById("copyLineupBrief").addEventListener("click", async () => {
    if (!lineupBrief || lineupBrief.options[0].id === lineupBrief.options[1].id) {
      document.getElementById("lineupBriefStatus").textContent = "Choose two different players first.";
      return;
    }
    const payload = JSON.stringify(lineupBrief);
    const status = document.getElementById("lineupBriefStatus");
    try {
      await navigator.clipboard.writeText(payload);
      status.textContent = "Copied the visible comparison. You choose whether to share it.";
    } catch {
      const text = document.getElementById("lineupBriefText");
      document.getElementById("lineupBriefFallback").hidden = false;
      text.value = payload;
      text.focus();
      text.select();
      status.textContent = "Select and copy the brief above.";
    }
  });
  bindDepthReorder(table, {
    onReorder: (ids, movedId) => {
      applyDepthOrder(ids, { focusId: movedId });
      announceMove(movedId);
    },
    onStep: stepDepthPlayer
  });
  table.addEventListener("click", (event) => {
    const position = event.target.closest("button[data-depth-open-position]");
    if (position) {
      const select = document.getElementById("depthPositionSelect");
      select.value = position.dataset.depthOpenPosition;
      select.dispatchEvent(new Event("change", { bubbles: true }));
      select.focus();
      return;
    }
    const move = event.target.closest("button[data-depth-move]");
    if (move) {
      stepDepthPlayer(move.dataset.depthPlayerId, move.dataset.depthMove === "up" ? -1 : 1);
      return;
    }
    const reset = event.target.closest("button[data-depth-share-reset]");
    if (!reset) return;
    state.depthEditEpoch = (state.depthEditEpoch || 0) + 1;
    delete state.depthManualShares?.[depthSelection().position]?.[reset.dataset.depthShareReset];
    renderDepthBoard();
    queueDepthAutosave();
  });
  table.addEventListener("input", (event) => {
    const input = event.target.closest("input[data-depth-share-input]");
    if (!input) return;
    // Typing is an edit in progress. Cancel the pending save and its reload so
    // neither replaces the box under the cursor; leaving the box saves it all.
    // The order change it was waiting to save is still unsaved, so the queued
    // save stays remembered for flushing; only its timer and reload are held.
    clearTimeout(autosaveTimer);
    autosaveRun += 1;
    state.depthEditEpoch = (state.depthEditEpoch || 0) + 1;
    const selection = depthSelection();
    const key = selectionKey(selection);
    if (!pendingSharesByRoom.has(key)) pendingSharesByRoom.set(key, new Map());
    pendingSharesByRoom.get(key).set(input.dataset.depthShareInput, input.value);
    updateDepthShare(selection.position, input.dataset.depthShareInput, input.value);
  });
  table.addEventListener("change", (event) => {
    const input = event.target.closest("input[data-depth-share-input]");
    if (!input) return;
    updateDepthShare(depthSelection().position, input.dataset.depthShareInput, input.value);
    renderDepthBoard();
    queueDepthAutosave();
  });
  suggest?.addEventListener("click", () => {
    if (!canEditDepthChart()) return;
    const rows = new Map((state.depthSnapShare?.[depthSelection().position] || []).map((row) => [row.playerId, row]));
    const score = (playerId) => {
      const row = rows.get(playerId);
      return (row?.available === false ? -1000 : 0) + Number(row?.meritScore || 0);
    };
    // A stable sort keeps your order between players the staff grade equally.
    const order = [...state.depthOrder].sort((a, b) => score(b) - score(a));
    suggestion = { order, previous: state.depthOrder.join("|") };
    const players = new Map(state.depthRoster.map(row => [row.id, row]));
    const suggestionList = order.map(id => {
      const row = rows.get(id);
      const player = players.get(id);
      return Object.assign(document.createElement("li"), { textContent: `${player?.name || row?.player || "Player"} · ${depthStatus(player, row).text}` });
    });
    document.getElementById("depthSuggestionOrder").replaceChildren(...suggestionList);
    preview.hidden = false;
    document.getElementById("depthApplySuggestion").focus();
  });
  document.getElementById("depthApplySuggestion").addEventListener("click", () => {
    const selected = suggestion;
    closeSuggestion();
    suggest.focus();
    if (!selected || state.depthOrder.join("|") !== selected.previous) {
      setDepthStatus("The chart changed. Request a new suggestion.");
      return;
    }
    applyDepthOrder(selected.order, { announce: "Best lineup set: eligible players ordered by the staff’s grade." });
    if (selected.order.join("|") === selected.previous) setDepthStatus("Your lineup already matches the staff’s suggestion.");
  });
  document.getElementById("depthCancelSuggestion").addEventListener("click", () => { closeSuggestion(); suggest.focus(); });
  document.getElementById("depthUndoBtn")?.addEventListener("click", (event) => {
    if (!state.depthUndoOrder) return;
    applyDepthOrder(state.depthUndoOrder, { announce: "Last change undone." });
    state.depthUndoOrder = null;
    event.currentTarget.hidden = true;
  });
}
