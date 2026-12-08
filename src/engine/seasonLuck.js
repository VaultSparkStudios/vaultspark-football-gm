/**
 * Season luck report: the record a club's points would normally produce,
 * set beside the record it actually had.
 *
 * This is arithmetic on final scores, not a re-simulation. Expected wins use
 * the standard football points formula (points for and against, exponent
 * 2.37). The one-score record counts games decided by eight points or fewer.
 */
export const PYTHAGOREAN_EXPONENT = 2.37;
export const ONE_SCORE_MARGIN = 8;

const scored = (game) => game && game.seasonType === "regular" && game.homeScore != null && game.awayScore != null &&
  Number.isFinite(Number(game.homeScore)) && Number.isFinite(Number(game.awayScore));

function rawExpectedPct(pointsFor, pointsAgainst) {
  const forPow = Math.pow(pointsFor, PYTHAGOREAN_EXPONENT);
  const againstPow = Math.pow(pointsAgainst, PYTHAGOREAN_EXPONENT);
  return forPow + againstPow > 0 ? forPow / (forPow + againstPow) : 0.5;
}

/**
 * The formula's expected wins do not add up to the wins actually available in
 * a given league (measured S137: about a third of a win short per club here),
 * which would call every club a little lucky. The centre is therefore taken
 * from the league: one scale that makes all clubs' expected wins sum to the
 * games that were won. 1 when there is no league to measure.
 */
export function leagueLuckScale(games = [], year) {
  const totals = new Map();
  let wins = 0;
  for (const game of games || []) {
    if (!scored(game) || Number(game.year) !== Number(year)) continue;
    for (const [id, mine, theirs] of [[game.homeTeamId, game.homeScore, game.awayScore], [game.awayTeamId, game.awayScore, game.homeScore]]) {
      const row = totals.get(id) || { pf: 0, pa: 0, games: 0 };
      row.pf += Number(mine); row.pa += Number(theirs); row.games += 1;
      totals.set(id, row);
    }
    wins += 1;
  }
  let expected = 0;
  for (const row of totals.values()) expected += rawExpectedPct(row.pf, row.pa) * row.games;
  return expected > 0 && totals.size > 2 ? wins / expected : 1;
}

export function buildSeasonLuck({ teamId, games = [], year = null } = {}) {
  const rows = (games || []).filter((game) => scored(game) && (game.homeTeamId === teamId || game.awayTeamId === teamId));
  const season = year ?? rows.reduce((latest, game) => Math.max(latest, Number(game.year) || 0), 0);
  const played = rows.filter((game) => Number(game.year) === Number(season));
  if (played.length < 4) return { available: false, reason: "Not enough regular-season games yet.", year: season || null, games: played.length };

  let wins = 0, losses = 0, ties = 0, pointsFor = 0, pointsAgainst = 0;
  const close = { wins: 0, losses: 0, ties: 0 };
  for (const game of played) {
    const home = game.homeTeamId === teamId;
    const mine = Number(home ? game.homeScore : game.awayScore);
    const theirs = Number(home ? game.awayScore : game.homeScore);
    pointsFor += mine;
    pointsAgainst += theirs;
    const result = mine > theirs ? "wins" : mine < theirs ? "losses" : "ties";
    if (result === "wins") wins += 1; else if (result === "losses") losses += 1; else ties += 1;
    if (Math.abs(mine - theirs) <= ONE_SCORE_MARGIN) close[result] += 1;
  }
  const scale = leagueLuckScale(games, season);
  const expectedWins = Math.round(Math.min(played.length, rawExpectedPct(pointsFor, pointsAgainst) * played.length * scale) * 10) / 10;
  const actual = wins + ties * 0.5;
  const delta = Math.round((actual - expectedWins) * 10) / 10;
  const size = Math.abs(delta);
  const verdict = size < 1 ? "earned" : delta > 0 ? "fortunate" : "unlucky";
  const count = `${size.toFixed(1)} ${size === 1 ? "win" : "wins"}`;
  const headline = verdict === "earned"
    ? "The record matched the points."
    : verdict === "fortunate"
      ? `You won about ${count} more than your points usually buy.`
      : `You won about ${count} fewer than your points usually buy.`;
  const closeGames = close.wins + close.losses + close.ties;
  return {
    available: true,
    year: season,
    games: played.length,
    record: { wins, losses, ties },
    pointsFor,
    pointsAgainst,
    expectedWins,
    delta,
    verdict,
    headline,
    oneScore: { ...close, games: closeGames },
    line: `${wins}-${losses}${ties ? `-${ties}` : ""} on ${pointsFor} points scored and ${pointsAgainst} allowed. Those points usually make ${expectedWins.toFixed(1)} wins in ${played.length} games.`,
    closeLine: closeGames
      ? `One-score games: ${close.wins}-${close.losses}${close.ties ? `-${close.ties}` : ""}. Records in close games rarely repeat the next year.`
      : "No game was decided by one score.",
    note: "Worked out from final scores. Nothing was re-simulated and no league state changed."
  };
}
