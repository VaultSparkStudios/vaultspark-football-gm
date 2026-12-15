import assert from "node:assert/strict";
import test from "node:test";
import { createSession } from "../src/runtime/bootstrap.js";

test("Hall candidate batches preserve individual scores, ballots and state without building career tables", () => {
  const session = createSession({ seed: 20260306, startYear: 2026, controlledTeamId: "BUF" });
  session.simulateOneSeason({ runOffseasonAfter: false });
  const positions = ["QB", "RB", "WR", "TE", "OL", "DL", "LB", "DB", "K", "P"];
  const retirees = positions.flatMap(position => session.league.players
    .filter(player => player.position === position)
    .sort((a, b) => (b.careerStats.games || 0) - (a.careerStats.games || 0))
    .slice(0, 2));
  assert.equal(retirees.length, positions.length * 2);
  const retiredIds = new Set(retirees.map(player => player.id));
  session.league.players = session.league.players.filter(player => !retiredIds.has(player.id));
  session.league.retiredPlayers = retirees;
  for (const player of retirees) player.retiredYear = session.currentYear - 2;
  const settings = session.getLeagueSettings();
  settings.hallOfFameYearsRetiredMin = 1;
  settings.hallOfFameInductionScoreMin = 0;
  settings.hallOfFameMaxClassSize = 3;
  session.league.settings = settings;
  // A zero-volume retiree still has a legacy resume, but earns no table AV.
  const zero = structuredClone(retirees.find(player => player.position === "QB"));
  zero.id = "zero-volume-retiree";
  zero.careerStats = session.statBook.statSchema.zeroedCareerStats();
  zero.seasonStats = {};
  session.league.retiredPlayers.push(zero);
  const notYetEligible = structuredClone(zero);
  notYetEligible.id = "not-yet-eligible";
  notYetEligible.retiredYear = session.currentYear;
  session.league.retiredPlayers.push(notYetEligible);

  const eligible = session.league.retiredPlayers.filter(player => session.currentYear - player.retiredYear >= 1);
  const expected = eligible.map(player => session.scoreHallOfFameCandidate(player));
  assert.ok(expected.some(row => row.careerAv > 0), "exercise actual nonzero season values");
  const before = JSON.stringify(session.toSnapshot());
  const getTable = session.statBook.getPlayerCareerTable.bind(session.statBook);
  session.statBook.getPlayerCareerTable = () => assert.fail("the Hall needs values for eligible players, not full category tables");
  const scoreValues = session.statBook.careerValueScorer.bind(session.statBook);
  const batches = [];
  session.statBook.careerValueScorer = (players, seasonType) => {
    batches.push({ players, seasonType });
    return scoreValues(players, seasonType);
  };
  const actual = session.getHallOfFameCandidates();
  assert.deepEqual(actual, expected);
  assert.equal(JSON.stringify(session.toSnapshot()), before, "scoring must preserve state and random streams");
  assert.equal(batches.length, 1);
  assert.equal(batches[0].seasonType, "all");
  assert.equal(batches[0].players.length, session.league.players.length + session.league.retiredPlayers.length);
  assert.equal(actual.find(row => row.player.id === zero.id).careerAv, 0);
  assert.ok(!actual.some(row => row.player.id === notYetEligible.id));

  const expectedHall = structuredClone(session.refreshHallOfFame({ candidates: expected }));
  const expectedBallot = session.getHallOfFameBallot({ candidates: expected, refresh: false });
  assert.deepEqual(session.refreshHallOfFame({ candidates: actual }), expectedHall);
  assert.deepEqual(session.getHallOfFameBallot({ candidates: actual, refresh: false }), expectedBallot);

  // Subsequent passes must observe mutations, not a persistent cached table.
  const qb = retirees.find(player => player.position === "QB");
  const season = Object.values(qb.seasonStats)[0];
  season.passing.td += 30;
  qb.careerStats.passing.td += 30;
  batches.length = 0;
  const refreshed = session.getHallOfFameCandidates();
  assert.equal(batches.length, 1);
  session.statBook.getPlayerCareerTable = getTable;
  assert.deepEqual(refreshed, eligible.map(player => session.scoreHallOfFameCandidate(player)));
  assert.notEqual(refreshed.find(row => row.player.id === qb.id).inductionScore,
    expected.find(row => row.player.id === qb.id).inductionScore);
});

test("an empty eligible Hall cohort does not build career tables", () => {
  const session = createSession({ seed: 47, startYear: 2026, controlledTeamId: "BUF" });
  session.statBook.getPlayerCareerTable = () => assert.fail("no eligible candidates need no career table");
  session.statBook.careerValueScorer = () => assert.fail("no eligible candidates need no scorer");
  assert.deepEqual(session.getHallOfFameCandidates(), []);
});

test("Hall history and player profiles preserve award counts and clubs without building career timelines", () => {
  const session = createSession({ seed: 52, startYear: 2026, controlledTeamId: "BUF" });
  const [first, second] = session.league.players.splice(0, 2);
  session.league.retiredPlayers = [first, second];
  session.currentYear = 2032;
  first.retiredYear = second.retiredYear = 2029;
  first.teamId = "NYJ";
  first.seasonStats = { 2029: {}, 2027: { meta: { teamId: "BUF" } }, 2028: { meta: { teamId: "BUF" } } };
  second.seasonStats = {};
  session.league.champions = [
    { year: 2027, championTeamId: "BUF" },
    { year: 2028, championTeamId: "NYJ" },
    { year: 2029, championTeamId: "NYJ" }
  ];
  session.league.awards = [
    { year: 2027, stage: "postseason", MVP: { playerId: first.id }, AllPro1: [{ playerId: first.id }, { playerId: second.id }] },
    { year: 2029, OPOY: { playerId: first.id, repeat: { playerId: first.id }, QB: { playerId: second.id } } }
  ];
  Object.assign(session.league.settings, { hallOfFameYearsRetiredMin: 1, hallOfFameInductionScoreMin: 0 });
  assert.deepEqual(session.getPlayerAwards(first.id, 2027), [{ year: 2027, award: "MVP" }, { year: 2027, award: "AllPro1" }]);
  assert.deepEqual(session.getPlayerAwardCounts(second.id), { AllPro1: 1, "OPOY.QB": 1 });

  session.getPlayerTimeline = () => assert.fail("Hall summaries should read clubs and titles directly");
  const candidates = session.getHallOfFameCandidates();
  const candidate = candidates.find(({ player }) => player.id === first.id);
  assert.deepEqual(candidate.awardCounts, { MVP: 1, AllPro1: 1, OPOY: 1 });
  assert.equal(candidate.championships, 2);
  assert.equal(session.getPlayerChampionships(first.id), 2);
  const history = session.refreshHallOfFame({ candidates });
  assert.deepEqual(history.find(({ playerId }) => playerId === first.id).teams, ["BUF", "NYJ"]);
});
