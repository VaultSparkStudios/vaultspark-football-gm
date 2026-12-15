import assert from "node:assert/strict";
import test from "node:test";
import { buildPositionEvaluation } from "../src/domain/positionEvaluation.js";
import { calculatePositionOverall, positionRatingKeys } from "../src/domain/ratings.js";
import { canUseCareerTraining, playerCareerPath, playerLifeFor } from "../src/domain/playerLife.js";
import { applyBodyProgram, setPlayerBodyProgram } from "../src/domain/bodyProgram.js";
import { createSession, createSessionFromSnapshot } from "../src/runtime/bootstrap.js";
import { progressPlayer } from "../src/engine/offseasonSimulator.js";
import { RNG } from "../src/utils/rng.js";

const cases = {
  QB: [{ passing: { cmp: 14, att: 20, yards: 145, td: 2, int: 0 } }, "Completion rate"],
  RB: [{ rushing: { att: 11, yards: 44 } }, "Yards per carry"],
  WR: [{ receiving: { rec: 5, targets: 7 } }, "Catch rate"],
  TE: [{ receiving: { rec: 0, targets: 3 } }, "Catch rate"],
  OL: [{ snaps: { passBlock: 22 }, blocking: { pressuresAllowed: 0 } }, "Pressures allowed"],
  DL: [{ defense: { sacks: 1 } }, "Sacks"],
  LB: [{ defense: { tackles: 6 } }, "Tackles"],
  DB: [{ defense: { passDefended: 2 } }, "Passes defended"],
  K: [{ kicking: { fgm: 1, fga: 2, fgM50: 0, fgA50: 1 } }, "From 50+ yards"],
  P: [{ punting: { punts: 4, yards: 176 } }, "Gross yards per punt"]
};

for (const [position, [metrics, label]] of Object.entries(cases)) {
  test(`${position} foregrounds position grades and recorded production`, () => {
    const ratings = Object.fromEntries(positionRatingKeys(position).map(key => [key, 75]));
    const result = buildPositionEvaluation({ player: { position, ratings }, currentYear: 2026,
      timeline: [{ year: 2026, pos: position, stats: { games: 1, ...metrics } }], seasonType: "regular" });
    assert.ok(result.ratings.length >= 3 && result.ratings.length <= 5);
    assert.ok(result.production.some(row => row.label === label));
    assert.equal(result.games, 1);
    assert.equal(result.historical, false);
  });
}

test("a missing current sample preserves the historical lens without inventing a zero rate", () => {
  const result = buildPositionEvaluation({ player: { position: "P", ratings: { awareness: 80 } }, currentYear: 2026,
    timeline: [{ year: 2025, stats: { games: 2, punting: { punts: 4, yards: 180 } } }, { year: 2026, stats: { games: 0, punting: { punts: 0, yards: 0 } } }], seasonType: "playoffs" });
  assert.equal(result.year, 2025);
  assert.equal(result.seasonLabel, "Playoffs");
  assert.equal(result.historical, true);
  assert.deepEqual(result.production, [{ label: "Gross yards per punt", value: 45, sample: 4, sampleLabel: "punts" }]);
});

test("a prospect retains scouting visibility even when extra facts exist in the input", () => {
  const result = buildPositionEvaluation({ player: { position: "QB", isDraftProspect: true, ratings: { throwPower: 99 } },
    timeline: [{ year: 2026, stats: { games: 1, passing: { att: 10, cmp: 8 } } }], seasonType: "all", currentYear: 2026 });
  assert.equal(result.scoutOnly, true);
  assert.deepEqual(result.ratings, []);
  assert.deepEqual(result.production, []);
});

function fictionalPlayer(pos, salt = 0) {
  const ratings = Object.fromEntries(positionRatingKeys(pos).map(key => [key, 75]));
  return { id: `P2026-BUF-${pos}-${salt}`, position: pos, name: "Fictional Player", teamId: "BUF", status: "active", overall: 75, potential: 90,
    ratings, weightLbs: 250, profile: { identity: { source: "fictional-generated", birthCountry: "Canada" } } };
}

test("fictional football histories vary by seed and preserve the player's origin through a trade", () => {
  for (const position of Object.keys(cases)) {
    const paths = Array.from({ length: 60 }, (_, salt) => playerCareerPath(fictionalPlayer(position, salt)));
    assert.ok(paths.every(path => positionRatingKeys(position).includes(path.ratingKey)), position);
    assert.ok(new Set(paths.map(path => JSON.stringify(path))).size >= 50, position);
    assert.ok(paths.every(path => path.originalPosition === position && path.schoolMoment && path.schoolHighlight && path.collegeCraft), position);
    assert.equal(new Set(paths.map(path => path.schoolHighlight)).size, 3, position);
    assert.ok(new Set(paths.map(path => `${path.schoolRole} ${path.schoolMoment} ${path.collegeRole} ${path.route} ${path.achievement}`)).size >= 45, position);
  }
  const player = fictionalPlayer("WR", 12);
  const original = playerCareerPath(player);
  const traded = { ...player, teamId: "MIA", name: "Different Name", profile: { identity: { ...player.profile.identity, birthCountry: "Japan" } } };
  assert.deepEqual(playerCareerPath(traded), original);
  assert.deepEqual(playerCareerPath({ ...traded, position: "DB" }), original);
  assert.equal(playerCareerPath({ ...player, profile: { college: "Recorded school" } }), null);
});

test("profile distinguishes pre-pro fiction, public workout, actual milestones and time-eligible updates", () => {
  const player = fictionalPlayer("QB", 30);
  const input = { player, year: 2027, week: 1, phase: "regular-season", timeline: [
    { year: 2026, champion: true, stats: { games: 9, gamesStarted: 6, passing: { yards: 1400 } } },
    { year: 2027, stats: { games: 2, gamesStarted: 2, passing: { yards: 324 } } }
  ], awards: [{ year: 2026, award: "League MVP" }], rehab: [{ year: 2026, week: 10, playerId: player.id, injuryType: "High Ankle Sprain" }],
  workout: { event: { year: 2025 }, forty: 4.65, vertical: 34, bench: 0 }, ownsPlayer: true };
  const early = playerLifeFor(input);
  assert.deepEqual(early.career.best, { year: 2026, value: 1400, label: "passing yards" });
  assert.equal(early.career.starts, 8);
  assert.equal(early.career.games, 11);
  assert.equal(early.career.titles, 1);
  assert.deepEqual(early.career.chapters.map(row => [row.year, row.kind]), [
    [2026, "First recorded season"], [2026, "First recorded starts"]
  ]);
  assert.ok(early.updates.some(row => row.kind === "Recovery" && row.source === "League record" && /high ankle sprain/.test(row.text)));
  assert.ok(early.updates.some(row => row.kind === "Workout" && /4\.65 seconds.*34 inches.*0 bench-press reps/.test(row.text)));
  assert.ok(early.updates.every(row => row.source === "League record" || row.week <= 1));
  assert.ok(playerLifeFor({ ...input, phase: "postseason" }).updates.every(row => row.kind !== "Offseason"));
  const later = playerLifeFor({ ...input, week: 18 });
  assert.deepEqual(later, playerLifeFor({ ...input, week: 18 }));
  const quiet = playerLifeFor({ ...input, week: 18, dynamicNarratives: false });
  assert.ok(quiet.updates.every(row => row.source === "League record"));
  assert.equal(quiet.path.highSchool, early.path.highSchool);
  const prospect = playerLifeFor({ ...input, isProspect: true, week: 18 });
  assert.equal(prospect.canTrain, false);
  assert.ok(prospect.updates.every(row => row.source === "League record"));
});

test("career history orders milestones without attributing multi-club totals to one team", () => {
  const player = fictionalPlayer("OL");
  const seasons = [
    { year: 2029, pos: "OL", teamId: "BUF", teamName: "Buffalo", stats: { games: 16, gamesStarted: 13, snaps: { passBlock: 420 }, meta: { teamGames: { BUF: 16 } } } },
    { year: 2027, pos: "TE", teamId: "MIA", teamName: "Miami", stats: { games: 3, gamesStarted: 1, snaps: { passBlock: 25 }, meta: { teamGames: { MIA: 2, BUF: 1 } } } },
    { year: 2028, pos: "OL", stats: { games: 6, gamesStarted: 2, snaps: { passBlock: 100 } } },
    { year: 2026, pos: "TE", stats: { games: 0, gamesStarted: 0 } }
  ];
  const { career } = playerLifeFor({ player, timeline: seasons });
  assert.deepEqual(career.best, { year: 2029, value: 420, label: "pass-blocking snaps" });
  assert.deepEqual(career.chapters.map(row => [row.year, row.kind]), [
    [2027, "First recorded season"], [2027, "First recorded starts"],
    [2028, "New position"], [2029, "First 10-start season"]
  ]);
  assert.equal(career.chapters[0].text, "Appeared in 3 games.");
  assert.equal(career.chapters.at(-1).text, "Started 13 games with Buffalo.");
  assert.equal(seasons[0].year, 2029);
});

test("a club note remains available after its regular season and follows the narrative setting", () => {
  const read = (player, phase, week, dynamicNarratives) => playerLifeFor({
    player, phase, week, year: 2027, dynamicNarratives
  }).updates.find(row => row.kind === "Around the club");
  const player = Array.from({ length: 60 }, (_, n) => fictionalPlayer("DB", n))
    .find(candidate => read(candidate, "regular-season", 18));
  const published = read(player, "regular-season", 18);
  assert.equal(read(player, "regular-season", published.week - 1), undefined);
  assert.deepEqual(read(player, "postseason", 1), published);
  assert.deepEqual(read(player, "season-awards", 1), published);
  assert.deepEqual(read(player, "offseason", 1), published);
  assert.equal(read(player, "offseason", 1, false), undefined);
});

test("a dated practice note persists through the season close and remains stable after a position change", () => {
  const read = (player, phase, week) => playerLifeFor({ player, phase, week, year: 2027 })
    .updates.find(row => row.kind === "Practice");
  const player = Array.from({ length: 60 }, (_, n) => fictionalPlayer("TE", n))
    .find(candidate => read(candidate, "regular-season", 18));
  const published = read(player, "regular-season", 18);
  assert.equal(read(player, "regular-season", published.week - 1), undefined);
  assert.deepEqual(read({ ...player, position: "WR", injury: { weeksRemaining: 2 } }, "offseason", 1), published);
});

test("the dossier's targeted stat tables match league-wide tables for every season scope", () => {
  const session = createSession({ seed: 1452026, startYear: 2026, controlledTeamId: "BUF" });
  const book = session.statBook;
  const player = session.getTeamPlayersById("BUF").find(row => row.position === "QB");
  const categories = ["passing", "rushing", "receiving", "defense", "blocking", "kicking", "punting", "snaps"];
  for (const [year, teamId, seasonType] of [
    [2025, "MIA", "regular"], [2026, "BUF", "regular"], [2026, "BUF", "playoffs"]
  ]) {
    book.registerGameAppearance(player.id, year, true, teamId, "QB", seasonType);
    book.applyStatDelta(player.id, year, { passing: { att: 21, cmp: 14, yards: 245, td: 2 }, rushing: { att: 5, yards: 32 }, snaps: { offense: 51 } },
      { teamId, position: "QB", seasonType });
  }
  const teammate = session.getTeamPlayersById("BUF").find(row => row.position === "QB" && row.id !== player.id);
  book.registerGameAppearance(teammate.id, 2026, false, "BUF", "QB", "regular");
  book.applyStatDelta(teammate.id, 2026, { passing: { att: 8, cmp: 5, yards: 37 } }, { teamId: "BUF", position: "QB", seasonType: "regular" });
  session.league.awards.push({ year: 2025, MVP: { playerId: player.id }, ProBowl: [{ playerId: player.id }] });
  assert.ok(book.getPlayerSeasonTable("passing", { seasonType: "regular" }).some(row => row.playerId === teammate.id));

  for (const seasonType of ["regular", "playoffs", "all"]) {
    const profile = session.getPlayerProfile(player.id, { seasonType });
    for (const category of categories) {
      const seasonRows = book.getPlayerSeasonTable(category, { seasonType }).filter(row => row.playerId === player.id).sort((a, b) => b.year - a.year);
      const career = book.getPlayerCareerTable(category, { seasonType }).find(row => row.playerId === player.id) || null;
      assert.deepEqual(profile.seasonRows[category], seasonRows, `${seasonType} ${category} season`);
      assert.deepEqual(profile.career[category], career, `${seasonType} ${category} career`);
    }
    assert.equal(profile.life.career.best.value, 490);
    if (seasonType !== "playoffs") {
      assert.deepEqual(profile.timeline.find(row => row.year === 2025).awards, ["MVP", "ProBowl"]);
    }
  }
  assert.deepEqual(book.getPlayerProfileTables("missing", ["passing"], "all"), { seasonRows: { passing: [] }, career: { passing: null } });
});

test("club skill choice survives a snapshot and applies one capped point only once", () => {
  const session = createSession({ seed: 1452506, startYear: 2026, controlledTeamId: "BUF" });
  const player = session.getTeamPlayersById("BUF").find(candidate => canUseCareerTraining(candidate));
  assert.ok(player);
  const path = playerCareerPath(player);
  const prior = player.ratings[path.ratingKey];
  assert.equal(session.setBodyProgram({ teamId: "BUF", playerId: player.id, program: "craft" }).ok, true);
  assert.equal(player.ratings[path.ratingKey], prior);
  const restored = createSessionFromSnapshot(structuredClone(session.toSnapshot()));
  const again = restored.getPlayerById(player.id);
  assert.equal(restored.getPlayerProfile(again.id).life.trainingQueued, true);
  assert.deepEqual(applyBodyProgram(again, { year: 2026 }).ratingChanges, { [path.ratingKey]: 1 });
  assert.equal(again.ratings[path.ratingKey], prior + 1);
  assert.equal(applyBodyProgram(again, { year: 2026 }), null);
  assert.match(restored.getPlayerProfile(again.id).life.updates.find(row => row.kind === "Development").text, /added 1 point/);
  const { player: rival } = restored.getPlayerProfile(restored.getTeamPlayersById("MIA")[0].id);
  assert.equal(restored.getPlayerProfile(rival.id).life.canTrain, false);
  const traded = fictionalPlayer("RB", 4);
  const key = playerCareerPath(traded).ratingKey;
  assert.equal(setPlayerBodyProgram(traded, "craft").ok, true);
  traded.teamId = "CHI";
  assert.equal(applyBodyProgram(traded, { year: 2026 }), null);
  assert.equal(traded.ratings[key], 75);
  traded.ratings[key] = 99;
  assert.equal(setPlayerBodyProgram(traded, "craft").ok, false);
});

test("annual development sees the current trained overall and never crosses potential", () => {
  const player = fictionalPlayer("WR", 42);
  const key = playerCareerPath(player).ratingKey;
  const weights = positionRatingKeys("WR");
  const fixtures = weights.flatMap(rating => Array.from({ length: 40 }, (_, i) => ({ ...player.ratings, [rating]: 55 + i })));
  // Find a known one-point boundary before exercising the annual gain cap.
  player.ratings = fixtures.find(ratings => calculatePositionOverall("WR", { ...ratings, [key]: ratings[key] + 1 }) > calculatePositionOverall("WR", ratings));
  assert.ok(player.ratings);
  player.overall = calculatePositionOverall("WR", player.ratings);
  assert.equal(calculatePositionOverall("WR", { ...player.ratings, [key]: player.ratings[key] + 1 }), player.overall + 1);
  player.potential = player.overall + 1;
  player.age = 22;
  player.developmentTrait = "Superstar";
  assert.equal(setPlayerBodyProgram(player, "craft").ok, true);
  assert.ok(applyBodyProgram(player));
  assert.equal(player.overall, player.potential);
  progressPlayer(player, new RNG(1452507), { developmentBonus: 2 });
  assert.ok(player.overall <= player.potential);
});
