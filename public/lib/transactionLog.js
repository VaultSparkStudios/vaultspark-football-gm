import { fmtMoney, humanizeId, renderTable, teamCode } from "./appCore.js";
import { orientWinnerFirst } from "./scoreline.js";
import { getStartScenarioPlan } from "./startScenarioContract.js";

function formatTradeList(rows = []) {
  if (!rows.length) return "none";
  return rows.map((row) => `${row.player || row.playerId} (${fmtMoney(row.capHit || 0)})`).join(", ");
}

function tradePickLabels(picks) {
  return (Array.isArray(picks) ? picks : []).filter((pick) => Number.isInteger(pick?.year) && Number.isInteger(pick.round))
    .map((pick) => `${pick.year} Round ${pick.round}${pick.originalTeamId ? ` (${teamCode(pick.originalTeamId)})` : ""}`);
}

function transactionTradeAssets(players, picks) {
  const assets = tradePickLabels(picks);
  if (Array.isArray(players) && players.length) assets.unshift(formatTradeList(players));
  return assets.join(", ") || "none";
}

export function formatTransactionDetails(entry) {
  const d = entry.details || {};
  if (entry.type === "opening-contract") {
    const plan = getStartScenarioPlan(d);
    return [plan.identity.label, plan.pressure.label, plan.scouting.label].filter(Boolean).join(" · ") || "Opening choices recorded";
  }
  if (entry.type === "signing") return `from ${teamCode(d.from || "FA")} | cap ${fmtMoney(d.capHit)} | ${d.yearsRemaining || 0}y`;
  if (entry.type === "release") {
    const wire = d.toWaivers ? "waivers" : teamCode(d.destination || "FA");
    return `to ${wire} | dead now ${fmtMoney(d.deadCapCurrentYear)} | dead next ${fmtMoney(d.deadCapNextYear)}`;
  }
  if (entry.type === "trade") {
    return `${teamCode(entry.teamA || "A")} sent ${transactionTradeAssets(d.fromA, d.picksFromA)} · ${teamCode(entry.teamB || "B")} sent ${transactionTradeAssets(d.fromB, d.picksFromB)}`;
  }
  if (entry.type === "draft-trade") {
    const outgoing = Number.isInteger(d.livePick?.overall) ? `pick No. ${d.livePick.overall}` : tradePickLabels(d.livePick ? [d.livePick] : [])[0] || "its draft slot";
    const incoming = tradePickLabels(d.picksToControlledTeam).join(", ");
    return `${teamCode(entry.teamA || "A")} sent ${outgoing} to ${teamCode(entry.teamB || "B")}${incoming ? ` for ${incoming}` : ""}`;
  }
  if (entry.type === "trade-offer-decision" && typeof d.offerDecision?.action === "string") {
    return [humanizeId(d.offerDecision.action), d.offerDecision.rationale].filter((text) => typeof text === "string" && text).join(" · ");
  }
  if (entry.type === "waiver-claim") return d.status || "submitted";
  if (entry.type === "waiver-award") return `cap ${fmtMoney(d.capHit)} | ${d.yearsRemaining || 0}y`;
  if (entry.type === "re-sign") return `${d.yearsRemaining ?? d.years ?? 0}y | cap ${fmtMoney(d.capHit)} | salary ${fmtMoney(d.salary)}`;
  if (entry.type === "restructure") return `${fmtMoney(d.capHitBefore)} -> ${fmtMoney(d.capHitAfter)} | ${d.yearsRemaining || 0}y`;
  if (entry.type === "franchise-tag") return `tag cap ${fmtMoney(d.capHit)}`;
  if (entry.type === "fifth-year-option") return `option cap ${fmtMoney(d.capHit)} | ${d.yearsRemaining || 0}y`;
  if (entry.type === "negotiation") return `${d.outcome || ""} | offer ${d.offerYears || 0}y ${fmtMoney(d.offerSalary || 0)}`;
  if (entry.type === "designation") return `${d.designation || ""} -> ${d.active ? "ON" : "OFF"}`;
  if (entry.type === "fa-offer") return `${d.years || 0}y ${fmtMoney(d.salary || 0)}`;
  if (entry.type === "fa-signing") return `${d.years || 0}y ${fmtMoney(d.salary || 0)}`;
  if (["staff-update", "coach-hire", "coach-fire"].includes(entry.type)) return [d.name, humanizeId(d.role)].filter(Boolean).join(" · ");
  if (entry.type === "owner-update") return `ticket ${d.ticketPrice || "-"} | staff budget ${fmtMoney(d.staffBudget || 0)}`;
  if (entry.type === "practice-squad-move") return `${d.from || "active"} -> ${d.to || "active"}`;
  if (entry.type === 'standard-elevation') return `Game elevation · ${d.round || `Week ${d.week}`} · ${d.remainingRegular} regular uses left`;
  if (entry.type === "retirement-override") return `team ${teamCode(d.teamId || "FA")} | min win ${Math.round((d.minWinningPct || 0.55) * 100)}%`;
  if (entry.type === "championship") return `beat ${teamCode(d.runnerUp || "-")} | ${orientWinnerFirst(d.score || "")}`;
  if (entry.type === "facility-investment" && d.facility && Number.isFinite(d.from) && Number.isFinite(d.to) && Number.isFinite(d.cost)) {
    return `${humanizeId(d.facility)} · level ${d.from} to ${d.to} · ${fmtMoney(d.cost)}`;
  }
  if (entry.type === "retired-number" && Number.isInteger(d.number)) return `Retired No. ${d.number}`;
  if (["body-program", "rehab-plan"].includes(entry.type) && typeof d.label === "string") {
    return [d.label, d.summary].filter((text) => typeof text === "string" && text).join(" · ");
  }
  if (typeof entry.type === "string" && entry.type.startsWith("gm-decision-") && typeof d.label === "string") {
    return [d.label, typeof d.effect === "string" ? d.effect : null].filter(Boolean).join(" · ");
  }
  if (Number.isInteger(d.count)) {
    if (entry.type === "undrafted-free-agent-admission") return `${d.count} undrafted players entered free agency`;
    if (entry.type === "roster-legality-signings") return `${d.count} players signed to fill roster gaps`;
    if (["camp-cut-releases", "cap-compliance-releases"].includes(entry.type)) {
      return `${d.count} players released${Number.isFinite(d.deadMoney) ? ` · ${fmtMoney(d.deadMoney)} dead cap` : ""}`;
    }
  }
  return "Summary unavailable";
}

export function renderTransactionLog(rows) {
  renderTable("txTable", rows.map((entry) => ({
    details: formatTransactionDetails(entry),
    type: humanizeId(entry.type),
    team: [entry.teamId || entry.teamA, entry.teamB].filter(Boolean).map(teamCode).join(" / "),
    year: entry.year,
    week: entry.week,
    phase: humanizeId(entry.phase),
    player: entry.playerName || (entry.playerId ? "Name unavailable" : "")
  })));
}
