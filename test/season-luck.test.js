import test from "node:test";
import assert from "node:assert/strict";
import { buildSeasonLuck } from "../src/engine/seasonLuck.js";
import { createSession } from "../src/runtime/bootstrap.js";

const game = (week, mine, theirs, extra = {}) => ({ year: 2026, week, seasonType: "regular", homeTeamId: "BUF", awayTeamId: "MIA", homeScore: mine, awayScore: theirs, ...extra });

test("a club that wins every close game is called fortunate, with the arithmetic shown", () => {
  const games = [game(1, 20, 17), game(2, 24, 21), game(3, 17, 14), game(4, 23, 20), game(5, 10, 38), game(6, 7, 35)];
  const luck = buildSeasonLuck({ teamId: "BUF", games });
  assert.equal(luck.available, true);
  assert.deepEqual(luck.record, { wins: 4, losses: 2, ties: 0 });
  assert.equal(luck.pointsFor, 101);
  assert.equal(luck.pointsAgainst, 145);
  const expected = Math.round((101 ** 2.37 / (101 ** 2.37 + 145 ** 2.37)) * 6 * 10) / 10;
  assert.equal(luck.expectedWins, expected);
  assert.equal(luck.verdict, "fortunate");
  assert.deepEqual(luck.oneScore, { wins: 4, losses: 0, ties: 0, games: 4 });
  assert.match(luck.headline, /more than your points usually buy/);
  assert.match(luck.note, /Nothing was re-simulated/);
});

test("the mirror season is unlucky, and an even one is earned", () => {
  const unlucky = buildSeasonLuck({ teamId: "BUF", games: [game(1, 17, 20), game(2, 21, 24), game(3, 14, 17), game(4, 20, 23), game(5, 38, 10), game(6, 35, 7)] });
  assert.equal(unlucky.verdict, "unlucky");
  assert.ok(unlucky.delta < -1);
  const earned = buildSeasonLuck({ teamId: "BUF", games: [game(1, 30, 10), game(2, 10, 30), game(3, 27, 13), game(4, 13, 27)] });
  assert.equal(earned.verdict, "earned");
  assert.equal(earned.delta, 0);
  assert.equal(earned.oneScore.games, 0);
  assert.equal(earned.closeLine, "No game was decided by one score.");
});

test("only the chosen club's regular-season games in the latest year count", () => {
  const base = [game(1, 30, 10), game(2, 10, 30), game(3, 27, 13), game(4, 13, 27)];
  const noise = [
    game(20, 0, 60, { seasonType: "playoffs" }),
    game(1, 0, 60, { year: 2025 }),
    { ...game(5, 0, 60), homeTeamId: "KC", awayTeamId: "DEN" },
    game(6, null, 10)
  ];
  assert.deepEqual(buildSeasonLuck({ teamId: "BUF", games: [...base, ...noise] }), buildSeasonLuck({ teamId: "BUF", games: base }));
  const away = buildSeasonLuck({ teamId: "MIA", games: base });
  assert.equal(away.pointsFor, 80);
  assert.equal(buildSeasonLuck({ teamId: "BUF", games: base.slice(0, 3) }).available, false);
});

test("a simulated season: league-wide luck sums to about zero and matches the standings", () => {
  const session = createSession({ seed: 20260306, startYear: 2026, controlledTeamId: "BUF", mode: "stat" });
  session.simulateOneSeason({ runOffseasonAfter: false });
  let total = 0;
  for (const team of session.league.teams) {
    const luck = session.getSeasonLuck({ teamId: team.id });
    assert.equal(luck.available, true);
    // The standings are the reference: the capped game archive lost week 1.
    assert.equal(luck.games, 17, `${team.id} counts every regular-season game`);
    assert.deepEqual(luck.record, { wins: team.season.wins, losses: team.season.losses, ties: team.season.ties });
    assert.equal(luck.pointsFor, team.season.pointsFor);
    assert.equal(luck.pointsAgainst, team.season.pointsAgainst);
    assert.ok(luck.expectedWins >= 0 && luck.expectedWins <= luck.games);
    total += luck.delta;
  }
  // Centred on the league, so no club is called lucky by default.
  assert.ok(Math.abs(total) < 2, `league luck nets out: ${total.toFixed(1)}`);
});
