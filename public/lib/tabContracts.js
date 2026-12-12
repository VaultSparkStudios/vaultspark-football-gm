import { state, api } from "./appState.js";
import { closeModal, openModal } from "./modalManager.js";
import { createEmptyTradeAssets, decoratePlayerColumnFromRows, escapeHtml, fmtDeltaMoney, fmtMoney, formatTransactionDetails, renderPulseChips, renderTable, saveTradeBlockIds, setMetricCardValue, setTradeEvalText, teamByCode, teamCode, tradeAssetKeys, uniqueIds } from "./appCore.js";
import { activateTab, loadPickAssets } from "./gameFlow.js";
import { renderDecisionFacts } from "./decisionFacts.js";

let _agentModalPlayerId = null;

export function renderTransactionLog() {
  const rows = state.txRows.map((entry) => ({
    seq: entry.seq,
    year: entry.year,
    week: entry.week,
    phase: entry.phase,
    type: entry.type,
    team: entry.teamId ? teamCode(entry.teamId) : `${teamCode(entry.teamA || "")}${entry.teamB ? `/${teamCode(entry.teamB)}` : ""}`,
    player: entry.playerName || entry.playerId || "",
    details: formatTransactionDetails(entry)
  }));
  renderTable("txTable", rows);
}

export function renderPickAssets() {
  const rows = [
    ...(state.tradeTeamAPicks || []).map((pick) => ({ ...pick, packageSide: "A" })),
    ...(state.tradeTeamBPicks || []).map((pick) => ({ ...pick, packageSide: "B" }))
  ].map((pick) => ({ side: `Team ${pick.packageSide}`, id: pick.id, yr: pick.year, rnd: pick.round, orig: teamCode(pick.originalTeamId), owner: teamCode(pick.ownerTeamId), value: pick.value, action: "" }));
  renderTable("pickAssetsTable", rows);
  document.getElementById("pickAssetsTable")?.querySelectorAll("tr").forEach((tr, index) => {
    if (index === 0) return;
    const row = rows[index - 1];
    const cell = tr.lastElementChild;
    if (!cell || !row) return;
    const isSelected = row.side === "Team A" ? state.tradeAssets.teamAPickIds.includes(row.id) : state.tradeAssets.teamBPickIds.includes(row.id);
    cell.innerHTML = `<button data-trade-pick-side="${row.side === "Team A" ? "A" : "B"}" data-trade-pick-id="${escapeHtml(row.id)}">${isSelected ? "Remove" : "Add"}</button>`;
  });
}

export function renderNegotiationTargets(rows) {
  state.negotiationTargets = rows || [];
  const tableRows = (rows || []).map((entry) => ({
    id: entry.id,
    player: entry.name,
    pos: entry.pos,
    ovr: entry.overall,
    pot: entry.potential ?? "-",
    askYears: entry.demand?.years || "-",
    askSalary: fmtMoney(entry.demand?.salary || 0),
    askCap: fmtMoney(entry.demand?.askCapHit || 0),
    use: ""
  }));
  renderTable("negotiationTable", tableRows);
  document.getElementById("negotiationTable")?.querySelectorAll("tr").forEach((tr, index) => {
    if (index === 0) return;
    const row = tableRows[index - 1];
    const cell = tr.lastElementChild;
    if (!cell || !row) return;
    cell.innerHTML = `<button data-negotiate-id="${escapeHtml(row.id)}">Select</button> <button data-agent-player-id="${escapeHtml(row.id)}">Meet agent</button>`;
  });
  decoratePlayerColumnFromRows("negotiationTable", tableRows, { idKeys: ["id"] });
  renderContractsPage();
}

export function renderExpiringContracts() {
  const expiring = state.contractTools?.expiring || [];
  const tagEligible = state.contractTools?.tagEligible || [];
  const optionEligible = state.contractTools?.optionEligible || [];

  const expiringRows = expiring.map((player) => ({
    id: player.id,
    player: player.name,
    pos: player.pos,
    ovr: player.overall,
    pot: player.potential,
    yearsLeft: player.contract?.yearsRemaining,
    capHit: fmtMoney(player.contract?.capHit || 0),
    action: ""
  }));
  renderTable("expiringTable", expiringRows);
  document.getElementById("expiringTable")?.querySelectorAll("tr").forEach((tr, index) => {
    if (index === 0) return;
    const row = expiringRows[index - 1];
    const cell = tr.lastElementChild;
    if (!cell || !row) return;
    cell.innerHTML = `<button data-contract-select="${escapeHtml(row.id)}">Select</button>`;
  });

  const tagRows = tagEligible.map((player) => ({
    id: player.id,
    player: player.name,
    pos: player.pos,
    ovr: player.overall,
    pot: player.potential,
    currCap: fmtMoney(player.contract?.capHit || 0),
    tagCap: fmtMoney(player.projectedCapHit || 0),
    delta: fmtDeltaMoney(player.capDelta || 0),
    choose: ""
  }));
  renderTable("tagEligibleTable", tagRows);

  const tagTable = document.getElementById("tagEligibleTable");
  tagTable?.querySelectorAll("tr").forEach((tr, index) => {
    if (index === 0) return;
    const row = tagRows[index - 1];
    const cell = tr.lastElementChild;
    if (!cell || !row) return;
    cell.innerHTML = `<button data-contract-fill="tag" data-player-id="${escapeHtml(row.id)}">Select</button>`;
  });

  const optionRows = optionEligible.map((player) => ({
    id: player.id,
    player: player.name,
    pos: player.pos,
    exp: player.experience,
    ovr: player.overall,
    pot: player.potential,
    currCap: fmtMoney(player.contract?.capHit || 0),
    optionCap: fmtMoney(player.projectedCapHit || 0),
    delta: fmtDeltaMoney(player.capDelta || 0),
    choose: ""
  }));
  renderTable("optionEligibleTable", optionRows);

  const optionTable = document.getElementById("optionEligibleTable");
  optionTable?.querySelectorAll("tr").forEach((tr, index) => {
    if (index === 0) return;
    const row = optionRows[index - 1];
    const cell = tr.lastElementChild;
    if (!cell || !row) return;
    cell.innerHTML = `<button data-contract-fill="option" data-player-id="${escapeHtml(row.id)}">Select</button>`;
  });

  decoratePlayerColumnFromRows("expiringTable", expiringRows, { idKeys: ["id"] });
  decoratePlayerColumnFromRows("tagEligibleTable", tagRows, { idKeys: ["id"] });
  decoratePlayerColumnFromRows("optionEligibleTable", optionRows, { idKeys: ["id"] });
  updateContractPreview();
}

export function lookupContractCandidate(kind, playerId = state.selectedContractPlayerId) {
  if (!playerId) return null;
  if (kind === "tag") return (state.contractTools?.tagEligible || []).find((row) => row.id === playerId) || null;
  if (kind === "option") return (state.contractTools?.optionEligible || []).find((row) => row.id === playerId) || null;
  return null;
}

export function getSelectedContractPlayer() {
  return state.contractRoster.find((player) => player.id === state.selectedContractPlayerId) || null;
}

export function setSelectedContractPlayer(playerId, { preserveInputs = false } = {}) {
  state.selectedContractPlayerId = playerId || null;
  const player = getSelectedContractPlayer();
  const label = document.getElementById("contractsSelectedPlayerText");
  if (label) {
    label.textContent = player ? `Selected: ${player.name} (${player.pos})` : "Selected: None";
  }
  if (!preserveInputs) {
    const demand = state.negotiationTargets.find((entry) => entry.id === playerId)?.demand || null;
    const yearsInput = document.getElementById("contractYearsInput");
    const salaryInput = document.getElementById("contractSalaryInput");
    if (yearsInput) yearsInput.value = String(demand?.years || player?.contract?.yearsRemaining || 3);
    if (salaryInput) salaryInput.value = demand?.salary || "";
  }
  updateContractPreview();
}

export function updateContractPreview() {
  const preview = document.getElementById("contractPreviewText");
  const player = getSelectedContractPlayer();
  const tag = lookupContractCandidate("tag");
  const option = lookupContractCandidate("option");
  const tagBtn = document.getElementById("franchiseTagBtn");
  const optionBtn = document.getElementById("fifthOptionBtn");
  const resignBtn = document.getElementById("contractsResignBtn");
  const negotiateBtn = document.getElementById("contractsNegotiateBtn");
  const restructureBtn = document.getElementById("contractsRestructureBtn");
  const tradeBtn = document.getElementById("contractsTradeBtn");
  const blockBtn = document.getElementById("contractsTradeBlockBtn");
  const capSpace = state.contractCap?.capSpace || 0;

  if (tagBtn) tagBtn.disabled = !tag;
  if (optionBtn) optionBtn.disabled = !option;
  if (resignBtn) resignBtn.disabled = !player;
  if (negotiateBtn) negotiateBtn.disabled = !player;
  if (restructureBtn) restructureBtn.disabled = !player;
  if (tradeBtn) tradeBtn.disabled = !player;
  if (blockBtn) blockBtn.disabled = !player;

  if (!preview) return;
  if (!player) {
    preview.textContent = "Select a player row to stage a contract action or queue a trade package.";
    renderContractsSpotlight();
    return;
  }

  const demand = state.negotiationTargets.find((entry) => entry.id === player.id)?.demand || null;

  if (tag) {
    const resultingCap = capSpace + (tag.contract?.capHit || 0) - (tag.projectedCapHit || 0);
    preview.textContent =
      `Tag Preview: ${tag.name} (${tag.pos}) ${fmtMoney(tag.contract?.capHit || 0)} -> ${fmtMoney(tag.projectedCapHit || 0)} (${fmtDeltaMoney(tag.capDelta || 0)}). Remaining cap: ${fmtMoney(resultingCap)}.`;
    renderContractsSpotlight();
    return;
  }

  if (option) {
    const resultingCap = capSpace + (option.contract?.capHit || 0) - (option.projectedCapHit || 0);
    preview.textContent =
      `Option Preview: ${option.name} (${option.pos}) ${fmtMoney(option.contract?.capHit || 0)} -> ${fmtMoney(option.projectedCapHit || 0)} (${fmtDeltaMoney(option.capDelta || 0)}). Remaining cap: ${fmtMoney(resultingCap)}.`;
    renderContractsSpotlight();
    return;
  }

  preview.textContent =
    `${player.name} | Salary ${fmtMoney(player.contract?.salary || 0)} | Cap ${fmtMoney(player.contract?.capHit || 0)} | Years ${player.contract?.yearsRemaining || 0}` +
    (demand ? ` | Ask ${demand.years}y / ${fmtMoney(demand.salary || 0)}` : "");
  renderContractsSpotlight();
}

export function renderContractsPage() {
  const roster = state.contractRoster || [];
  const deadCap = state.contractCap?.deadCap ?? state.contractCap?.deadCapCurrentYear ?? 0;
  const totalSalary = roster.reduce((sum, player) => sum + Number(player.contract?.salary || 0), 0);
  const totalYears = roster.reduce((sum, player) => sum + Number(player.contract?.yearsRemaining || 0), 0);
  setMetricCardValue(
    "contractsCapSpaceCard",
    fmtMoney(state.contractCap?.capSpace || 0),
    (state.contractCap?.capSpace || 0) >= 0 ? "positive" : "negative"
  );
  setMetricCardValue("contractsActiveCapCard", fmtMoney(state.contractCap?.usedCap || 0), "accent");
  setMetricCardValue(
    "contractsDeadCapCard",
    fmtMoney(deadCap),
    deadCap > 35_000_000 ? "negative" : "warning"
  );
  setMetricCardValue("contractsAvgSalaryCard", roster.length ? fmtMoney(totalSalary / roster.length) : "$0", "accent");
  setMetricCardValue("contractsAvgYearsCard", roster.length ? (totalYears / roster.length).toFixed(1) : "0.0", "info");
  setMetricCardValue(
    "contractsTradeBlockCard",
    `${roster.filter((player) => state.tradeBlockIds.includes(player.id)).length}`,
    state.tradeBlockIds.length ? "warning" : "accent"
  );

  const demandById = new Map((state.negotiationTargets || []).map((entry) => [entry.id, entry.demand || null]));
  const rows = roster.map((player) => ({
    id: player.id,
    player: player.name,
    pos: player.pos,
    age: player.age,
    ovr: player.overall,
    pot: player.potential,
    morale: player.morale,
    motivation: player.motivation ?? "-",
    salary: fmtMoney(player.contract?.salary || 0),
    capHit: fmtMoney(player.contract?.capHit || 0),
    guaranteed: fmtMoney(player.contract?.guaranteed || 0),
    years: player.contract?.yearsRemaining || 0,
    ask: demandById.get(player.id) ? fmtMoney(demandById.get(player.id).salary || 0) : "-",
    block: state.tradeBlockIds.includes(player.id) ? "Yes" : "",
    action: ""
  }));
  renderTable("contractsRosterTable", rows);
  decoratePlayerColumnFromRows("contractsRosterTable", rows, { idKeys: ["id"] });
  document.getElementById("contractsRosterTable")?.querySelectorAll("tr").forEach((tr, index) => {
    if (index === 0) return;
    const row = rows[index - 1];
    const cell = tr.lastElementChild;
    if (!cell || !row) return;
    const isBlocked = state.tradeBlockIds.includes(row.id);
    cell.innerHTML = [
      `<button data-contract-select="${escapeHtml(row.id)}">Select</button>`,
      `<button data-contract-action="trade" data-player-id="${escapeHtml(row.id)}">Trade</button>`,
      `<button data-contract-action="block" data-player-id="${escapeHtml(row.id)}">${isBlocked ? "Unblock" : "Block"}</button>`
    ].join(" ");
  });

  const tradeBlockRows = roster
    .filter((player) => state.tradeBlockIds.includes(player.id))
    .map((player) => ({
      id: player.id,
      player: player.name,
      pos: player.pos,
      ovr: player.overall,
      pot: player.potential,
      capHit: fmtMoney(player.contract?.capHit || 0),
      years: player.contract?.yearsRemaining || 0,
      action: ""
    }));
  renderTable("tradeBlockTable", tradeBlockRows);
  decoratePlayerColumnFromRows("tradeBlockTable", tradeBlockRows, { idKeys: ["id"] });
  document.getElementById("tradeBlockTable")?.querySelectorAll("tr").forEach((tr, index) => {
    if (index === 0) return;
    const row = tradeBlockRows[index - 1];
    const cell = tr.lastElementChild;
    if (!cell || !row) return;
    cell.innerHTML = `<button data-contract-action="trade" data-player-id="${escapeHtml(row.id)}">Trade</button> <button data-contract-action="block" data-player-id="${escapeHtml(row.id)}">Unblock</button>`;
  });

  updateContractPreview();
  renderContractsSpotlight();
}

export function renderContractsSpotlight() {
  const spotlight = document.getElementById("contractsSpotlight");
  if (!spotlight) return;
  const teamId = state.contractTeamId || state.dashboard?.controlledTeamId || null;
  const team = teamByCode(teamId) || null;
  const selected = getSelectedContractPlayer();
  const demand = selected ? state.negotiationTargets.find((entry) => entry.id === selected.id)?.demand || null : null;
  const roster = state.contractRoster || [];
  const expiring = state.contractTools?.expiring || [];
  const cap = state.contractCap || {};
  const deadCap = cap.deadCap ?? cap.deadCapCurrentYear;
  const loadedCap = Number.isFinite(cap.capSpace);
  const carryoverEstimate = Number.isFinite(cap.rolloverNextYearEstimate)
    ? fmtMoney(cap.rolloverNextYearEstimate) : 'Load cap sheet';
  const blockCount = roster.filter((player) => state.tradeBlockIds.includes(player.id)).length;
  const currentContract = [
    Number.isFinite(selected?.contract?.capHit) ? `${fmtMoney(selected.contract.capHit)} cap` : null,
    Number.isFinite(selected?.contract?.yearsRemaining) ? `${selected.contract.yearsRemaining} years left` : null
  ].filter(Boolean).join(" · ");
  const contractAsk = [
    Number.isFinite(demand?.years) ? `${demand.years} years` : null,
    Number.isFinite(demand?.salary) ? `${fmtMoney(demand.salary)} per year` : null,
    Number.isFinite(demand?.askCapHit) ? `${fmtMoney(demand.askCapHit)} cap` : null
  ].filter(Boolean).join(" · ");

  spotlight.innerHTML = `
    <div class="overview-team-mark">
      <div class="overview-team-label">${escapeHtml(team?.name || teamId || "Contracts")}</div>
      <div class="overview-team-meta">
        ${escapeHtml(team?.abbrev || teamId || "-")} | ${escapeHtml(selected ? `Selected ${selected.name} (${selected.pos})` : `${roster.length} players on contract board`)}
      </div>
    </div>
    <div class="control-spotlight-grid">
      ${selected ? renderDecisionFacts([
        ["Current contract", currentContract || "No contract details"],
        ["Negotiation ask", contractAsk || "No active ask"]
      ]) : '<p class="small">Select a player to compare their contract with the current ask.</p>'}
      <div class="control-spotlight-card">
        <strong>Cap Posture</strong>
        <div>${escapeHtml(loadedCap ? `${fmtMoney(cap.capSpace)} space` : "Load the cap sheet")}</div>
        ${loadedCap ? `<div class="small">${escapeHtml(`${expiring.length} expiring · ${blockCount} on trade block`)}</div>` : ""}
        ${loadedCap && Number.isFinite(deadCap) && deadCap > cap.capSpace ? '<div class="small">Dead cap exceeds available room.</div>' : ""}
      </div>
      <div id="contractsCarryoverEstimate" class="control-spotlight-card">
        <strong>Next-year carryover</strong>
        <div>${escapeHtml(`Estimate: ${carryoverEstimate}`)}</div>
        ${Number.isFinite(cap.rolloverCurrentYear) ? `<div class="small">${escapeHtml(`Current-year carryover ${fmtMoney(cap.rolloverCurrentYear)}`)}</div>` : ""}
        ${loadedCap ? `<div class="small">${escapeHtml(cap.rolloverPolicy === 'legacy-fractional-carryover-v1'
          ? 'Legacy policy: 48% of unused room, up to $35M. Future moves change this estimate.'
          : 'Assumes full unused-room election. Future moves change this estimate.')}</div>` : ""}
      </div>
    </div>
  `;

  renderPulseChips(
    "contractsPulseBar",
    [
      selected ? `Morale ${selected.morale ?? "-"}` : null,
      selected ? `Motivation ${selected.motivation ?? "-"}` : null,
      selected && state.tradeBlockIds.includes(selected.id) ? "Trade block active" : null,
      expiring.length ? `${expiring.length} expiring deals` : null,
      state.contractTools?.tagEligible?.length ? `${state.contractTools.tagEligible.length} tag candidates` : null,
      state.contractTools?.optionEligible?.length ? `${state.contractTools.optionEligible.length} option candidates` : null
    ],
    "Load a contract board to see cap and leverage signals"
  );
}

export function setContractActionText(text) {
  const el = document.getElementById("contractActionText");
  if (el) el.textContent = text;
}

export function toggleTradeBlockPlayer(playerId) {
  const next = state.tradeBlockIds.includes(playerId)
    ? state.tradeBlockIds.filter((id) => id !== playerId)
    : [...state.tradeBlockIds, playerId];
  saveTradeBlockIds(next);
  renderContractsPage();
}

export function getTradeTeamId(side) {
  const selectId = side === "A" ? "tradeTeamA" : "tradeTeamB";
  return document.getElementById(selectId)?.value || state.dashboard?.controlledTeamId || "BUF";
}

export function setTradeEvalCards({ fairness = null, capDeltaA = null, capDeltaB = null } = {}) {
  document.getElementById("tradeFairnessScore").textContent = fairness == null ? "-" : `${fairness.toFixed(0)} / 100`;
  document.getElementById("tradeCapDeltaA").textContent = capDeltaA == null ? "-" : fmtDeltaMoney(capDeltaA);
  document.getElementById("tradeCapDeltaB").textContent = capDeltaB == null ? "-" : fmtDeltaMoney(capDeltaB);
}

export function clearTradePackages({ keepMessage = false } = {}) {
  state.tradePlanFingerprint = null;
  state.tradeAssets = createEmptyTradeAssets();
  renderTradeWorkspace();
  if (!keepMessage) {
    setTradeEvalText("Use evaluate to see cap/value impact.");
    setTradeEvalCards();
  }
}

export function getTradePlayersForSide(side) {
  const { playerKey, rosterKey } = tradeAssetKeys(side);
  const roster = state[rosterKey] || [];
  const rosterById = new Map(roster.map((player) => [player.id, player]));
  return state.tradeAssets[playerKey]
    .map((id) => rosterById.get(id))
    .filter(Boolean);
}

export function getTradePicksForSide(side) {
  const { pickKey, picksKey } = tradeAssetKeys(side);
  const picks = state[picksKey] || [];
  const picksById = new Map(picks.map((pick) => [pick.id, pick]));
  return state.tradeAssets[pickKey]
    .map((id) => picksById.get(id))
    .filter(Boolean);
}

export function setTradePackageText(side) {
  const el = document.getElementById(side === "A" ? "tradeSelectedAText" : "tradeSelectedBText");
  if (!el) return;
  const players = getTradePlayersForSide(side).map((player) => `${player.name} (${player.pos})`);
  const picks = getTradePicksForSide(side).map((pick) => `${pick.year} R${pick.round} (${teamCode(pick.originalTeamId)})`);
  const assets = [...players, ...picks];
  el.textContent = `Team ${side} Assets: ${assets.length ? assets.join(", ") : "None"}`;
}

export function toggleTradeAsset(side, type, id) {
  state.tradePlanFingerprint = null;
  const { playerKey, pickKey } = tradeAssetKeys(side);
  const key = type === "pick" ? pickKey : playerKey;
  const current = state.tradeAssets[key] || [];
  state.tradeAssets[key] = current.includes(id) ? current.filter((value) => value !== id) : uniqueIds([...current, id]);
  renderTradeWorkspace();
}

export async function queueTradePlayer(playerId) {
  const teamId = state.contractTeamId || state.dashboard?.controlledTeamId || "BUF";
  const previousTeamA = getTradeTeamId("A");
  document.getElementById("tradeTeamA").value = teamId;
  if (previousTeamA !== teamId) {
    clearTradePackages({ keepMessage: true });
  }
  state.tradeAssets.teamAPlayerIds = uniqueIds([...state.tradeAssets.teamAPlayerIds, playerId]);
  activateTab("transactionsTab");
  const player = state.contractRoster.find((entry) => entry.id === playerId);
  renderTradeWorkspace();
  setTradeEvalText(`${player?.name || playerId} queued for Team A. Add more assets, then evaluate or execute.`);
  // S101: was `void loadPickAssets()`. Team A is already switched above, so a
  // rejected reload left the previous team's assets on screen, unreported.
  try {
    await loadPickAssets();
  } catch (error) {
    setTradeEvalText(`${player?.name || playerId} queued, but the pick assets could not be refreshed: ${error?.message || error}. Re-open the trade desk before evaluating.`);
  }
}

export function renderTradeRosterTable(tableId, roster, side) {
  const selectedIds = new Set(side === "A" ? state.tradeAssets.teamAPlayerIds : state.tradeAssets.teamBPlayerIds);
  const rows = (roster || []).map((player) => ({
    id: player.id,
    player: player.name,
    pos: player.pos,
    age: player.age,
    ovr: player.overall,
    pot: player.potential,
    capHit: fmtMoney(player.contract?.capHit || 0),
    action: ""
  }));
  renderTable(tableId, rows);
  decoratePlayerColumnFromRows(tableId, rows, { idKeys: ["id"] });
  document.getElementById(tableId)?.querySelectorAll("tr").forEach((tr, index) => {
    if (index === 0) return;
    const row = rows[index - 1];
    const cell = tr.lastElementChild;
    if (!cell || !row) return;
    const isSelected = selectedIds.has(row.id);
    cell.innerHTML = `<button data-trade-roster-side="${side}" data-trade-player-id="${escapeHtml(row.id)}">${isSelected ? "Remove" : "Add"}</button>`;
  });
}

export function renderTradeWorkspace() {
  renderTradeRosterTable("tradeTeamARosterTable", state.tradeTeamARoster, "A");
  renderTradeRosterTable("tradeTeamBRosterTable", state.tradeTeamBRoster, "B");
  setTradePackageText("A");
  setTradePackageText("B");
}

export function deriveContractToolsFromRoster(roster, expiringPlayers) {
  const expiringMap = new Map((expiringPlayers || []).map((player) => [player.id, player]));
  const expiring = roster
    .filter((player) => expiringMap.has(player.id) || (player.contract?.yearsRemaining || 0) <= 1)
    .map((player) => ({
      id: player.id,
      name: player.name,
      pos: player.pos,
      overall: player.overall,
      contract: player.contract || {}
    }));

  const tagEligible = roster
    .filter((player) => (player.contract?.yearsRemaining || 0) <= 1)
    .map((player) => {
      const capHit = Number(player.contract?.capHit || 0);
      const salary = Number(player.contract?.salary || capHit);
      const projectedCapHit = Math.max(salary * 1.2, capHit * 1.35, 18_000_000);
      return {
        id: player.id,
        name: player.name,
        pos: player.pos,
        overall: player.overall,
        contract: player.contract || {},
        projectedCapHit,
        capDelta: projectedCapHit - capHit
      };
    })
    .sort((a, b) => b.overall - a.overall || a.capDelta - b.capDelta);

  const optionEligible = roster
    .filter((player) => {
      const exp = Number(player.experience || 0);
      return exp >= 3 && exp <= 5 && (player.contract?.yearsRemaining || 0) <= 2 && player.contract?.optionYear !== true;
    })
    .map((player) => {
      const capHit = Number(player.contract?.capHit || 0);
      const salary = Number(player.contract?.salary || capHit);
      const projectedCapHit = Math.max(salary * 1.15, capHit * 1.2, 7_500_000);
      return {
        id: player.id,
        name: player.name,
        pos: player.pos,
        overall: player.overall,
        experience: player.experience || 0,
        contract: player.contract || {},
        projectedCapHit,
        capDelta: projectedCapHit - capHit
      };
    })
    .sort((a, b) => b.overall - a.overall || a.capDelta - b.capDelta);

  return { expiring, tagEligible, optionEligible };
}

export function renderCapCasualtyPanel() {
  const content = document.getElementById("capCasualtyContent");
  if (!content) return;
  const roster = state.contractRoster || [];
  if (!roster.length) {
    content.innerHTML = `<div class="narrative-empty">Load contracts to see cut risk analysis.</div>`;
    return;
  }
  const d = state.dashboard;
  const salaryCap = d?.cap?.salaryCap || 200_000_000;
  const candidates = roster
    .filter((p) => (p.yearsLeft || p.yearsRemaining || 0) > 0)
    .map((p) => {
      const salary = p.salary || 0;
      const ovr = p.overall || 75;
      const pct = salary / Math.max(1, salaryCap);
      let risk = "low";
      if (ovr < 65 || pct > 0.08) risk = "high";
      else if (ovr < 72 || pct > 0.05) risk = "medium";
      return { name: p.name || p.playerId, pos: p.pos, salary, ovr, risk, barPct: Math.min(100, Math.round(pct * 400)) };
    })
    .filter((p) => p.risk !== "low")
    .sort((a, b) => (b.risk === "high" ? 1 : 0) - (a.risk === "high" ? 1 : 0))
    .slice(0, 10);
  if (!candidates.length) {
    content.innerHTML = `<div class="narrative-empty">No high-risk contracts detected.</div>`;
    return;
  }
  content.innerHTML = candidates.map((p) => `
    <div class="cap-casualty-row">
      <div class="cap-casualty-name">${escapeHtml(p.name)}</div>
      <div class="cap-casualty-pos">${escapeHtml(p.pos || "")}</div>
      <div class="cap-casualty-ovr">OVR ${escapeHtml(String(p.ovr))}</div>
      <div class="cap-casualty-salary">${fmtMoney(p.salary)}</div>
      <div class="cut-risk-bar"><div class="cut-risk-fill ${escapeHtml(p.risk)}" style="width:${p.barPct}%"></div></div>
      <span class="cut-risk-label ${escapeHtml(p.risk)}">${p.risk.toUpperCase()}</span>
    </div>`).join("");
}

export function renderCapProjectionPanel() {
  const content = document.getElementById("capProjectionContent");
  if (!content) return;
  const d = state.dashboard;
  if (!d?.cap) { content.innerHTML = `<div class="narrative-empty">Cap data unavailable.</div>`; return; }
  const baseCap = d.cap.salaryCap || 200_000_000;
  const baseSpace = d.cap.capSpace || 0;
  const growthRate = state.leagueSettings?.capGrowthRate ?? 0.045;
  const years = [0, 1, 2].map((offset) => {
    const yr = (d.currentYear || 2024) + offset;
    const projCap = Math.round(baseCap * Math.pow(1 + growthRate, offset));
    const projSpace = offset === 0 ? baseSpace : Math.round(projCap * 0.18);
    const pct = Math.max(0, Math.min(100, Math.round((Math.max(0, projSpace) / projCap) * 100)));
    return { yr, projCap, projSpace, pct };
  });
  content.innerHTML = `<div class="cap-projection-bars">` + years.map(({ yr, projCap, projSpace, pct }) => `
    <div class="cap-proj-year-row">
      <div class="cap-proj-year-label">${yr}</div>
      <div class="cap-proj-bar-wrap"><div class="cap-proj-bar-fill" style="width:${pct}%"></div></div>
      <div class="cap-proj-space">${fmtMoney(projSpace)} free / ${fmtMoney(projCap)} cap</div>
    </div>`).join("") + `</div>`;
}

export function openAgentModal(playerId) {
  _agentModalPlayerId = playerId;
  const modal = document.getElementById("agentNegotiationModal");
  if (!modal) return;
  modal.classList.remove("hidden");
  openModal(modal, { onClose: closeAgentModal });
  renderAgentModal(playerId);
}

export function closeAgentModal() {
  _agentModalPlayerId = null;
  const modal = document.getElementById("agentNegotiationModal");
  if (!modal) return;
  closeModal(modal);
  modal.classList.add("hidden");
}

export function renderAgentModal(playerId, responseAgent = null) {
  const target = (state.negotiationTargets || []).find((entry) => entry.id === playerId) || null;
  const agent = responseAgent || target?.agent || null;
  const header = document.getElementById("agentModalHeader");
  const personality = document.getElementById("agentPersonalityBox");
  const demandBar = document.getElementById("agentDemandBar");
  const history = document.getElementById("agentHistoryBox");
  const salaryInput = document.getElementById("agentOfferSalaryInput");
  const yearsInput = document.getElementById("agentOfferYearsInput");
  const submit = document.getElementById("submitAgentOfferBtn");
  if (!header || !personality || !demandBar || !history) return;
  if (!agent) {
    header.textContent = "No active contract-year agent profile is available.";
    personality.textContent = "";
    demandBar.textContent = "";
    history.innerHTML = `<div class="small">Select an expiring player from the negotiation board.</div>`;
    if (submit) submit.disabled = true;
    return;
  }
  const salary = Number(agent.askingSalary || target?.demand?.salary || 0);
  const market = Math.max(1, Number(agent.marketSalary || salary));
  const barPct = Math.min(100, Math.round((salary / Math.max(market * 1.25, salary)) * 100));
  header.innerHTML = `<strong>${escapeHtml(agent.name || target?.name || playerId)}</strong><span>${escapeHtml(agent.pos || target?.pos || "")} · OVR ${escapeHtml(String(agent.overall ?? target?.overall ?? "—"))}</span>`;
  personality.innerHTML = `<strong>${escapeHtml(agent.personality || "Balanced")}</strong><span>${escapeHtml(agent.flavor || "")}</span><span>Leverage: ${escapeHtml(agent.leverageReason || "Market posture unavailable.")}</span><span>Deadline: ${escapeHtml(agent.deadline || "Before free agency")}</span>`;
  demandBar.innerHTML = `<div class="agent-demand-copy"><span>Ask ${fmtMoney(salary)}/yr</span><span>Guaranteed ${fmtMoney(agent.guaranteed || 0)}</span></div><div class="agent-demand-track" aria-label="Agent ask compared with market"><span style="width:${barPct}%"></span></div>`;
  history.innerHTML = `<strong>Negotiation history</strong>` + (agent.negotiationHistory || agent.history || [])
    .map((entry) => `<div class="agent-history-entry">${escapeHtml(entry.label || entry.outcome || "Negotiation update")}</div>`)
    .join("");
  if (salaryInput) salaryInput.value = String(salary);
  if (yearsInput) yearsInput.value = String(agent.askingYears || target?.demand?.years || 3);
  if (submit) submit.disabled = agent.status !== "active";
}

export async function submitAgentOffer() {
  if (!_agentModalPlayerId) return;
  const salary = Number(document.getElementById("agentOfferSalaryInput")?.value || 0);
  const years = Number(document.getElementById("agentOfferYearsInput")?.value || 3);
  const box = document.getElementById("agentResponseBox");
  if (box) box.textContent = "Processing offer…";
  try {
    const data = await api("/api/contracts/negotiate", {
      method: "POST",
      body: {
        teamId: state.contractTeamId || state.dashboard?.controlledTeamId,
        playerId: _agentModalPlayerId,
        salary,
        years
      }
    });
    if (box) {
      box.classList.remove("hidden");
      box.className = `agent-response-box ${data.countered ? "counter" : "accepted"}`;
      box.textContent = data.countered
        ? `Counter: ${data.counterOffer?.years} years at ${fmtMoney(data.counterOffer?.salary || 0)} per year.`
        : `Accepted. His contract is now ${data.contract?.yearsRemaining || years} years at ${fmtMoney(data.contract?.salary || salary)} per year.`;
    }
    renderAgentModal(_agentModalPlayerId, data.agent);
    document.dispatchEvent(new CustomEvent("agent-negotiation-complete", { detail: data }));
  } catch (error) {
    if (box) {
      box.classList.remove("hidden");
      box.className = "agent-response-box walked";
      box.textContent = error?.message || "The agent ended this round of talks.";
    }
  }
}

// ── Inbound trade offers (S62) — rival GMs act on the player ─────────────────

export function renderInboundTradeOffers() {
  const list = document.getElementById("inboundTradeOffersList");
  if (!list) return;
  const payload = state.tradeOffers || {};
  const offers = payload.offers || [];
  const kicker = document.getElementById("inboundTradeOffersKicker");
  if (kicker && payload.deadlineWindow) {
    kicker.textContent = "Deadline window — rival urgency is spiking. Offers expire fast.";
  }
  if (!offers.length) {
    list.innerHTML = `<div class="narrative-empty">No rival offers on the table this week.</div>`;
    return;
  }
  list.innerHTML = offers.slice(0, 6).map((offer) => {
    const playerLabel = (row) => `${row.name} (${row.pos} · ${row.ovr} OVR)`;
    const wanted = (offer.requestedPlayers || []).map(playerLabel).join(", ") || "No listed players";
    const given = [
      ...(offer.offeredPlayers || []).map(playerLabel),
      ...(offer.offeredPicks || []).map((row) => `${row.year} Round ${row.round} pick`)
    ].join(" + ") || "—";
    const pending = offer.status === "pending";
    const statusChip = pending
      ? `<span class="chip">expires after Week ${offer.expiresWeek}</span>`
      : `<span class="chip">${escapeHtml(offer.status)}${offer.resolution ? ` — ${escapeHtml(offer.resolution)}` : ""}</span>`;
    const actions = pending
      ? `<div class="row inbound-offer-actions">
           <button data-offer-action="accept" data-offer-id="${escapeHtml(offer.id)}">Accept</button>
           <button data-offer-action="counter" data-offer-id="${escapeHtml(offer.id)}" class="secondary">Counter at Trade Desk</button>
           <button data-offer-action="decline" data-offer-id="${escapeHtml(offer.id)}" class="secondary">Decline</button>
         </div>`
      : "";
    return `
      <div class="inbound-offer-card ${pending ? "pending" : "resolved"}">
        <div class="inbound-offer-head">
          <strong>Offer from ${escapeHtml(offer.fromTeamId)}</strong>
          ${statusChip}
        </div>
        ${offer.gmName ? `<p class="small inbound-offer-gm"><strong>${escapeHtml(offer.gmName)}</strong>, ${escapeHtml(offer.fromTeamId)} GM${offer.gmLine ? ` — ${escapeHtml(offer.gmLine)}` : ""}</p>` : ""}
        <p class="small">${escapeHtml(offer.rationale || "")}</p>
        ${Number.isFinite(offer.acquisitionPlan?.throughYear) ? `<p class="small">Planning through ${escapeHtml(offer.acquisitionPlan.throughYear)}</p>` : ""}
        ${renderDecisionFacts([["You send", wanted], ["You receive", given]])}
        ${Number.isFinite(offer.offeredCapSpace) ? `<p class="small"><strong>Cap room at the offer:</strong> ${escapeHtml(fmtMoney(offer.offeredCapSpace))} after the deal. Updated on acceptance.</p>` : ""}
        ${actions}
      </div>`;
  }).join("");
}

export async function applyCounterPrefill(prefill) {
  if (!prefill) return;
  const teamASelect = document.getElementById("tradeTeamA");
  const teamBSelect = document.getElementById("tradeTeamB");
  if (teamASelect) teamASelect.value = prefill.teamA;
  if (teamBSelect) teamBSelect.value = prefill.teamB;
  state.tradeAssets = {
    ...createEmptyTradeAssets(),
    teamAPlayerIds: [...(prefill.teamAPlayerIds || [])],
    teamBPlayerIds: [...(prefill.teamBPlayerIds || [])],
    teamBPickIds: [...(prefill.teamBPickIds || [])]
  };
  state.tradePlanFingerprint = null;
  await loadPickAssets();
  setTradeEvalText("Counter loaded from the rival's offer — adjust the packages, then evaluate.");
}

export function renderFreeAgency() {
  const market = state.faMarket || {};
  const pursuit = market.pursuit || {};
  const myOffers = new Set((market.offers || []).map((offer) => offer.playerId));
  const premiumOverall = Number(market.premiumOverall || 74);
  const banner = document.getElementById("faMarketBanner");
  if (banner) {
    const pending = (market.offers || []).length;
    banner.textContent = `Market stage: ${market.stage || "open-market"} · resolves on advance · ${pending} live offer${pending === 1 ? "" : "s"} out`;
    banner.hidden = false;
  }
  const rows = state.freeAgents.map((player) => ({
    id: player.id,
    player: player.name,
    pos: player.pos,
    age: player.age,
    ovr: player.overall,
    pot: player.potential,
    fit: player.schemeFit ?? "-",
    dev: player.devTrait,
    market: pursuit[player.id]
      ? `🔥 ${pursuit[player.id]} rival${pursuit[player.id] === 1 ? "" : "s"} in pursuit`
      : myOffers.has(player.id)
        ? "📨 your offer pending"
        : (player.overall || 0) >= premiumOverall && player.source !== "waiver"
          ? "open market"
          : "—",
    source: player.source,
    action: ""
  }));
  renderTable("faTable", rows);

  const table = document.getElementById("faTable");
  const tr = table.querySelectorAll("tr");
  for (let i = 1; i < tr.length; i += 1) {
    const row = rows[i - 1];
    const premium = (row.ovr || 0) >= premiumOverall;
    const practiceRate = Number(state.freeAgents[i - 1].practiceWeeklySalary);
    const yearsSelect = `<select data-offer-years aria-label="Offer years">${[1, 2, 3, 4, 5]
      .map((year) => `<option value="${year}" ${year === 3 ? "selected" : ""}>${year}yr</option>`)
      .join("")}</select>`;
    tr[i].lastElementChild.innerHTML =
      row.source === "waiver"
        ? `<button data-act="claim" data-id="${escapeHtml(row.id)}">Claim</button>`
        : premium
          ? `${yearsSelect} <button data-act="offer" data-id="${escapeHtml(row.id)}">${myOffers.has(row.id) ? "Re-bid" : "Offer"}</button>`
          : `<button data-act="sign" data-id="${escapeHtml(row.id)}">Sign</button> ${yearsSelect} <button data-act="offer" data-id="${escapeHtml(row.id)}">Offer</button>`;
    if (row.source !== 'waiver' && !premium) tr[i].lastElementChild.innerHTML +=
      ` <button data-act="sign-practice" data-id="${escapeHtml(row.id)}">Sign to practice${Number.isFinite(practiceRate) && practiceRate > 0 ? `<br><small>$${practiceRate.toLocaleString()}/week</small>` : ''}</button>`;
  }

  const waiverRows = (state.dashboard?.waiverWire || []).map((entry) => ({
    id: entry.id || entry.playerId,
    playerId: entry.playerId,
    player: entry.player || "Unavailable player",
    pos: entry.pos || "—",
    ovr: entry.overall ?? "—",
    pot: entry.potential ?? "—",
    releasedBy: entry.releasedBy,
    week: entry.week,
    expires: entry.expiresWeek
  }));
  renderTable("waiverTable", waiverRows);
  decoratePlayerColumnFromRows("waiverTable", waiverRows, { idKeys: ["id", "playerId"] });
  decoratePlayerColumnFromRows("faTable", rows, { idKeys: ["id"] });
}
