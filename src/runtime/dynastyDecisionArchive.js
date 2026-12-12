const TRADE_TYPES = new Set(["trade", "draft-trade", "trade-offer-decision"]);

export const isDecisionTrade = (entry) => TRADE_TYPES.has(entry?.type);
export const involvesClub = (entry, teamId) => Boolean(teamId && (entry?.teamA === teamId || entry?.teamB === teamId));

function volumeFor(league, year) {
  if (!Number.isInteger(year) || year <= 0) return null;
  if (!league.archivedDecisions || typeof league.archivedDecisions !== "object" || Array.isArray(league.archivedDecisions)) {
    league.archivedDecisions = {};
  }
  let volume = league.archivedDecisions[year];
  if (!volume || typeof volume !== "object" || Array.isArray(volume)) {
    volume = league.archivedDecisions[year] = {};
  }
  if (!Array.isArray(volume.weekly)) volume.weekly = [];
  if (!Array.isArray(volume.trades)) volume.trades = [];
  return volume;
}

export function archiveWeeklyDecision(league, entry) {
  const { tactic, gmDecision, architectThesis } = entry.intent || {};
  if (!tactic && !gmDecision && !architectThesis) return;
  const volume = volumeFor(league, entry.year);
  if (!volume) return;
  const { id, teamId, year, week, outcome, nextAdaptation } = entry;
  volume.weekly.push({
    id, teamId, year, week, nextAdaptation,
    intent: { ...(tactic && { tactic }), ...(gmDecision && { gmDecision }), ...(architectThesis && { architectThesis }) },
    outcome: { result: outcome?.result, score: outcome?.score, observed: outcome?.observed, aligned: outcome?.aligned }
  });
}

export function archiveTradeDecision(league, entry, controlledTeamId) {
  if (!isDecisionTrade(entry)) return;
  const originalClub = entry.decisionTeamId === undefined ? controlledTeamId : entry.decisionTeamId;
  if (!involvesClub(entry, originalClub)) return;
  const volume = volumeFor(league, entry.year);
  if (!volume) return;
  const { id, type, year, week, teamA, teamB, details } = entry;
  volume.trades.push({ id, type, year, week, teamA, teamB, details });
}

export function archivedDecisionVolumes(league, teamId) {
  const volumes = new Map();
  for (const [year, volume] of Object.entries(league.archivedDecisions || {})) {
    const weekly = Array.isArray(volume?.weekly) ? volume.weekly : [];
    const trades = Array.isArray(volume?.trades) ? volume.trades : [];
    if (weekly.some((entry) => entry?.teamId === teamId) || trades.some((entry) => involvesClub(entry, teamId))) {
      volumes.set(Number(year), { weekly, trades });
    }
  }
  return volumes;
}
