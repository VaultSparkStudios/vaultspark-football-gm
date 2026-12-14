const setup = Object.freeze({ seed: 1452026, startYear: 2026, controlledTeamId: "KC", mode: "drive" });
const branches = new Set(["next", "young"]);
const results = new WeakMap();

export function runLineupPractice(createSession, choice = null) {
  if (choice !== null && !branches.has(choice)) return { ok: false, error: "Choose one of the two quarterbacks." };
  if (!results.has(createSession)) results.set(createSession, new Map());
  const cache = results.get(createSession);
  if (!cache.has(choice)) {
    const result = calculateLineupPractice(createSession, choice);
    if (!result.ok) return result;
    cache.set(choice, result);
  }
  return structuredClone(cache.get(choice));
}

function calculateLineupPractice(createSession, choice) {
  const session = createSession(setup);
  const teamId = session.controlledTeamId;
  const order = session.getDepthChart(teamId).QB || [];
  const roster = new Map(session.getRoster(teamId, { evaluation: true }).map(player => [player.id, player]));
  const available = session.getDepthChartSnapShare(teamId).QB.filter(player => player.available && player.playerId !== order[0]);
  const next = roster.get(available[0]?.playerId);
  const young = available.slice(1).map(row => roster.get(row.playerId)).filter(Boolean)
    .sort((a, b) => a.age - b.age || a.experience - b.experience)[0];
  const starter = session.getPlayerById(order[0]);
  if (!starter || !next || !young) return { ok: false, error: "This version of the practice league is unavailable." };

  const publicPlayer = player => ({ name: player.name, age: player.age, ratings: player.keyRatings.slice(0, 3), overall: player.overall });
  const briefing = { caseId: "lineup-practice-v1", criteriaVersion: "lineup-v1", team: session.getTeamById(teamId).name,
    starter: starter.name, choices: { next: publicPlayer(next), young: publicPlayer(young) } };
  if (choice === null) return { ok: true, briefing };

  const selected = choice === "next" ? next : young;
  starter.injury = { type: "Out 1W", weeksRemaining: 1 };
  const result = session.setDepthChart({ teamId, position: "QB", playerIds: [selected.id, ...order.filter(id => id !== selected.id)] });
  if (!result.ok) return { ok: false, error: result.error };
  const year = session.currentYear;
  session.advanceWeek();
  const game = session.getRecentBoxScores(teamId, 1)[0];
  if (!game) return { ok: false, error: "The practice game did not produce a result." };
  const home = game.homeTeamId === teamId;
  const stats = session.getPlayerById(selected.id)?.seasonStats?.[year];
  return { ok: true, briefing, receipt: { id: `lineup-practice-v1-${choice}`, choice, player: selected.name,
    attempts: stats?.passing?.att ?? 0, yards: stats?.passing?.yards ?? 0, interceptions: stats?.passing?.int ?? 0,
    snaps: stats?.snaps?.offense ?? 0, opponent: home ? game.awayTeamName : game.homeTeamName,
    score: home ? game.homeScore : game.awayScore, opponentScore: home ? game.awayScore : game.homeScore } };
}
