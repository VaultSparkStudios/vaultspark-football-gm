const TRADE_TYPES = new Set(["trade", "draft-trade", "trade-offer-decision"]);

export const isDecisionTrade = (entry) => TRADE_TYPES.has(entry?.type);
export const isCoachingDecision = (entry) => entry?.type === "coach-hire" || entry?.type === "coach-fire";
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
  const { id, type, year, week, teamA, teamB, teamAName, teamBName, details } = entry;
  volume.trades.push({ id, type, year, week, teamA, teamB, ...(teamAName && { teamAName }), ...(teamBName && { teamBName }), details });
}

export function archiveLineupDecision(league, entry) {
  if (entry?.type !== "lineup-order") return;
  const volume = volumeFor(league, entry.year);
  if (!volume) return;
  if (!Array.isArray(volume.lineups)) volume.lineups = [];
  volume.lineups.push(entry);
}

export function archiveCoachingDecision(league, entry, controlledTeamId) {
  if (!isCoachingDecision(entry) || entry.teamId !== (entry.decisionTeamId ?? controlledTeamId)) return;
  const volume = volumeFor(league, entry.year);
  if (!volume) return;
  if (!Array.isArray(volume.coaching)) volume.coaching = [];
  const { id, seq, type, year, week, teamId, details } = entry;
  volume.coaching.push({ id, seq, type, year, week, teamId, details });
}

export function lineupGameUsage(game, teamId, playerId) {
  const side = game?.homeTeamId === teamId ? "home" : "away";
  const snaps = game?.boxScore?.playerStats?.[side]?.snaps;
  return Array.isArray(snaps) ? { gameId: game.gameId, snaps: snaps.find(row => row.playerId === playerId)?.totalSn ?? 0 } : null;
}

export function recordLineupGameUsage(league, game, teamId) {
  if (game.seasonType !== "regular" || (game.homeTeamId !== teamId && game.awayTeamId !== teamId)) return;
  const settled = new Set();
  const current = league.transactionLog;
  const older = league.archivedDecisions?.[game.year]?.lineups || [];
  for (const entries of [current, older]) {
    for (let i = entries.length - 1; i >= 0; i -= 1) {
      const entry = entries[i];
      if (entry.type !== "lineup-order" || entry.teamId !== teamId || entry.year !== game.year || entry.week !== game.week || entry.phase !== "regular-season") continue;
      const position = entry.details?.position;
      if (settled.has(position)) continue;
      settled.add(position);
      const usage = lineupGameUsage(game, teamId, entry.playerId);
      if (usage) entry.usage = usage;
    }
  }
}

export function archivedDecisionVolumes(league, teamId) {
  const volumes = new Map();
  for (const [year, volume] of Object.entries(league.archivedDecisions || {})) {
    const weekly = Array.isArray(volume?.weekly) ? volume.weekly : [];
    const trades = Array.isArray(volume?.trades) ? volume.trades : [];
    const lineups = Array.isArray(volume?.lineups) ? volume.lineups : [];
    const coaching = Array.isArray(volume?.coaching) ? volume.coaching : [];
    if ([...weekly, ...lineups, ...coaching].some(entry => entry?.teamId === teamId) || trades.some(entry => involvesClub(entry, teamId))) {
      volumes.set(Number(year), { weekly, trades, lineups, coaching });
    }
  }
  return volumes;
}
