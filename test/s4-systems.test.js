/**
 * S4 Engine Systems — Smoke Tests
 *
 * Covers: beatReporter, rivalryDNA, injurySystem, gmLegacyScore, draftCombine
 * Each test verifies: init, one meaningful cycle, and output shape.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { createZeroedSeasonStats, mergeStats } from "../src/domain/playerFactory.js";
import { createSession, createSessionFromSnapshot } from "../src/runtime/bootstrap.js";

// ── beatReporter ──────────────────────────────────────────────────────────────

import {
  initNewsLog,
  reportWeeklyResults,
  capturePlayerMilestoneStats,
  reportPlayerMilestones,
  reportStreaks,
  reportSignificantInjury,
  reportTrade,
  reportFreeAgentSigning
} from "../src/engine/beatReporter.js";

test("beatReporter: initNewsLog creates empty log", () => {
  const league = {};
  initNewsLog(league);
  assert.ok(Array.isArray(league.newsLog));
  assert.equal(league.newsLog.length, 0);
});

test("beatReporter: reportWeeklyResults adds blowout headline", () => {
  const league = { teams: [] };
  const weekResult = {
    week: 5,
    games: [{ homeTeamId: "BUF", awayTeamId: "MIA", homeScore: 42, awayScore: 7 }]
  };
  reportWeeklyResults(league, weekResult, 2026);
  assert.ok(league.newsLog.length >= 1);
  const blowout = league.newsLog.find((n) => n.type === "blowout");
  assert.ok(blowout, "should generate blowout headline");
  assert.ok(blowout.headline.includes("BUF"));
});

test("beatReporter: reportWeeklyResults handles missing games gracefully", () => {
  const league = {};
  reportWeeklyResults(league, null, 2026);
  // should not throw
});

test("beatReporter: reportStreaks adds win-streak headline for 5+ wins", () => {
  const league = {
    teams: [
      { id: "BUF", season: { wins: 10, losses: 1, weekResults: [{ result: "W" }, { result: "W" }, { result: "W" }, { result: "W" }, { result: "W" }, { result: "W" }] } },
      { id: "MIA", season: { wins: 3, losses: 8, weekResults: [{ result: "W" }, { result: "W" }] } }
    ]
  };
  reportStreaks(league, 2026, 12);
  const streak = league.newsLog?.find((n) => n.type === "streak");
  assert.ok(streak, "should generate streak headline");
  assert.equal(streak.teamIds[0], "BUF");
});

test("beatReporter: reportPlayerMilestones captures QB 4000-yard season", () => {
  const player = {
    id: "p1",
    name: "Josh Allen",
    position: "QB",
    teamId: "BUF",
    seasonStats: {
      2026: { ...createZeroedSeasonStats(), passing: { ...createZeroedSeasonStats().passing, yards: 3900, td: 28 } }
    }
  };
  const league = {};
  const previous = capturePlayerMilestoneStats([player], 2026);
  mergeStats(player.seasonStats[2026], { passing: { yards: 150 } });
  reportPlayerMilestones(league, [player], 2026, 14, previous);
  const milestone = league.newsLog?.find((n) => n.type === "milestone");
  assert.ok(milestone, "should fire 4000-yard milestone");
  assert.ok(milestone.headline.includes("4,000"));
});

test("beatReporter: reportSignificantInjury adds injury headline for multi-week", () => {
  const player = {
    id: "p2",
    name: "Stefon Diggs",
    position: "WR",
    teamId: "BUF",
    injury: { type: "IR (4W)", weeksRemaining: 4 }
  };
  const league = {};
  reportSignificantInjury(league, player, 2026, 8);
  const injury = league.newsLog?.find((n) => n.type === "injury");
  assert.ok(injury, "should generate injury headline");
  assert.ok(injury.headline.includes("Diggs"));
});

test("beatReporter: reportSignificantInjury ignores questionable status", () => {
  const player = {
    id: "p3",
    name: "Zack Moss",
    position: "RB",
    teamId: "BUF",
    injury: { type: "Questionable", weeksRemaining: 0 }
  };
  const league = {};
  reportSignificantInjury(league, player, 2026, 8);
  assert.equal(league.newsLog?.filter((n) => n.type === "injury").length, 0);
});

test("beatReporter: reportTrade generates trade headline", () => {
  const league = {};
  reportTrade(league, "BUF", "MIA", "Diggs", 2026, 9);
  const trade = league.newsLog?.find((n) => n.type === "trade");
  assert.ok(trade);
  assert.ok(trade.headline.includes("Diggs"));
});

test("beatReporter: news log caps at 50 items", () => {
  const league = {};
  for (let i = 0; i < 60; i++) {
    reportTrade(league, "BUF", "MIA", `Player${i}`, 2026, 1);
  }
  assert.ok(league.newsLog.length <= 50);
});

// ── rivalryDNA ────────────────────────────────────────────────────────────────

import {
  initRivalries,
  recordGameResult,
  recordWeekRivalries,
  getRivalryContext,
  getTeamRivalries,
  boostRivalryHeat
} from "../src/engine/rivalryDNA.js";

test("rivalryDNA: initRivalries creates empty rivalries map", () => {
  const league = {};
  initRivalries(league);
  assert.deepEqual(league.rivalries, {});
});

test("rivalryDNA: recordGameResult creates rivalry entry on first game", () => {
  const league = {};
  recordGameResult(league, { homeTeamId: "BUF", awayTeamId: "MIA", homeScore: 27, awayScore: 24 }, 2026, 5);
  const entry = Object.values(league.rivalries)[0];
  assert.ok(entry, "rivalry entry should exist");
  assert.equal(entry.teams.length, 2);
  assert.ok(entry.heat > 0);
  assert.equal(entry.history.length, 1);
});

test("rivalryDNA: close game (≤3 pts) increases heat by 10", () => {
  const league = {};
  recordGameResult(league, { homeTeamId: "BUF", awayTeamId: "MIA", homeScore: 20, awayScore: 17 }, 2026, 5);
  const entry = Object.values(league.rivalries)[0];
  assert.equal(entry.heat, 20); // base 10 + delta 10
});

test("rivalryDNA: blowout (>21 pts) decreases heat", () => {
  const league = {};
  recordGameResult(league, { homeTeamId: "BUF", awayTeamId: "MIA", homeScore: 42, awayScore: 7 }, 2026, 5);
  const entry = Object.values(league.rivalries)[0];
  assert.equal(entry.heat, 7); // base 10 - 3
});

test("rivalryDNA: recordWeekRivalries processes all games in a week", () => {
  const league = {};
  const weekResult = {
    week: 5,
    games: [
      { homeTeamId: "BUF", awayTeamId: "MIA", homeScore: 27, awayScore: 24 },
      { homeTeamId: "NE", awayTeamId: "NYJ", homeScore: 14, awayScore: 10 }
    ]
  };
  recordWeekRivalries(league, weekResult, 2026);
  assert.equal(Object.keys(league.rivalries).length, 2);
});

test("rivalryDNA: getRivalryContext returns correct win tallies", () => {
  const league = {};
  recordGameResult(league, { homeTeamId: "BUF", awayTeamId: "MIA", homeScore: 27, awayScore: 20 }, 2026, 5);
  recordGameResult(league, { homeTeamId: "MIA", awayTeamId: "BUF", homeScore: 31, awayScore: 14 }, 2026, 12);
  const ctx = getRivalryContext(league, "BUF", "MIA");
  assert.ok(ctx);
  assert.equal(ctx.teamAWins + ctx.teamBWins, 2);
  assert.equal(ctx.totalMeetings, 2);
});

test("rivalryDNA: boostRivalryHeat caps at 100", () => {
  const league = {};
  recordGameResult(league, { homeTeamId: "BUF", awayTeamId: "MIA", homeScore: 17, awayScore: 14 }, 2026, 1);
  boostRivalryHeat(league, "BUF", "MIA", 200);
  const entry = Object.values(league.rivalries)[0];
  assert.equal(entry.heat, 100);
});

test("rivalryDNA: getTeamRivalries only returns entries with heat ≥25", () => {
  const league = {};
  // Low-heat game
  recordGameResult(league, { homeTeamId: "BUF", awayTeamId: "MIA", homeScore: 40, awayScore: 0 }, 2026, 1);
  const hot = getTeamRivalries(league, "BUF");
  assert.equal(hot.length, 0, "blowout-only rivalry should be below threshold");
});

// ── injurySystem ──────────────────────────────────────────────────────────────

import {
  rollInjuryCheck,
  getSeverity,
  applyInjury,
  rollGameInjuries,
  advanceInjuryRecovery,
  getInjuryReport,
  getDepthVulnerabilities
} from "../src/engine/injurySystem.js";

const mockRng = (val) => ({ next: () => val });

test("injurySystem: rollInjuryCheck returns false for already-injured player", () => {
  const player = { position: "QB", age: 28, injury: { weeksRemaining: 3 } };
  assert.equal(rollInjuryCheck(player, mockRng(0.0001)), false);
});

test("injurySystem: getSeverity returns valid severity entry", () => {
  const severity = getSeverity(mockRng(0.1)); // low roll → first bucket
  assert.ok(severity.type, "should have type");
  assert.ok(typeof severity.weeksRemaining === "number");
});

test("injurySystem: applyInjury sets player injury and increments reinjuryRisk", () => {
  const player = { reinjuryRisk: 0 };
  applyInjury(player, { type: "Out 1W", weeksRemaining: 1 });
  assert.deepEqual(player.injury, { type: "Out 1W", weeksRemaining: 1 });
  assert.ok(player.reinjuryRisk > 0);
});

test("injurySystem: rollGameInjuries returns array (may be empty with unfavourable rng)", () => {
  const players = [
    { position: "QB", age: 28, status: "active" },
    { position: "RB", age: 24, status: "active" }
  ];
  // rng always above threshold → no injuries
  const injured = rollGameInjuries(players, [], mockRng(1.0));
  assert.ok(Array.isArray(injured));
  assert.equal(injured.length, 0);
});

test("injurySystem: rollGameInjuries injures player when rng is below threshold", () => {
  const players = [
    { position: "RB", age: 24, status: "active" }
  ];
  // rng at 0 → always below any contact rate
  const injured = rollGameInjuries(players, [], mockRng(0.0));
  assert.equal(injured.length, 1);
  assert.ok(injured[0].player.injury);
});

test("injurySystem: advanceInjuryRecovery decrements weeks remaining", () => {
  const league = {
    players: [
      { id: "p1", injury: { type: "Out 1W", weeksRemaining: 2 }, status: "active" }
    ]
  };
  advanceInjuryRecovery(league);
  assert.equal(league.players[0].injury.weeksRemaining, 1);
});

test("injurySystem: advanceInjuryRecovery clears injury at 0 weeks", () => {
  const league = {
    players: [
      { id: "p1", injury: { type: "Questionable", weeksRemaining: 0 }, status: "active" }
    ]
  };
  advanceInjuryRecovery(league);
  assert.equal(league.players[0].injury, null);
});

test("injurySystem: getInjuryReport filters to active injured players", () => {
  const league = {
    players: [
      { id: "p1", name: "A", position: "QB", teamId: "BUF", overall: 90, status: "active", injury: { type: "IR (4W)", weeksRemaining: 4 } },
      { id: "p2", name: "B", position: "RB", teamId: "BUF", overall: 80, status: "active", injury: null },
      { id: "p3", name: "C", position: "WR", teamId: "MIA", overall: 85, status: "active", injury: { type: "Out 1W", weeksRemaining: 1 } }
    ]
  };
  const report = getInjuryReport(league, "BUF");
  assert.equal(report.length, 1);
  assert.equal(report[0].id, "p1");
});

test("injurySystem: getDepthVulnerabilities returns alert for 2+ week injuries", () => {
  const league = {
    players: [
      { id: "p1", name: "Josh Allen", position: "QB", teamId: "BUF", overall: 96, status: "active", injury: { type: "IR (4W)", weeksRemaining: 4 } }
    ]
  };
  const vulns = getDepthVulnerabilities(league, "BUF");
  assert.equal(vulns.length, 1);
  assert.ok(vulns[0].alert.includes("Josh Allen"));
});

// ── gmLegacyScore ─────────────────────────────────────────────────────────────

import {
  initGmLegacy,
  updateGmLegacyAfterSeason,
  computeGmLegacyScore,
  getGmBenefits,
  getGmLegacySummary,
  getGmPersonaArc,
  resolveChampionTeamId
} from "../src/engine/gmLegacyScore.js";

test("gmLegacyScore: initGmLegacy creates default legacy record", () => {
  const league = {};
  const legacy = initGmLegacy(league);
  assert.equal(legacy.seasonsServed, 0);
  assert.equal(legacy.superBowlWins, 0);
  assert.ok(Array.isArray(legacy.seasonHistory));
});

test("gmLegacyScore: initGmLegacy is idempotent", () => {
  const league = {};
  initGmLegacy(league);
  league.gmLegacy.superBowlWins = 2;
  initGmLegacy(league);
  assert.equal(league.gmLegacy.superBowlWins, 2);
});

test("gmLegacyScore: updateGmLegacyAfterSeason increments seasonsServed", () => {
  const league = {
    teams: [{ id: "BUF", season: { wins: 12, losses: 5 }, cap: {}, chemistry: 75 }],
    champions: [],
    currentYear: 2026
  };
  updateGmLegacyAfterSeason(league, "BUF", 2026);
  assert.equal(league.gmLegacy.seasonsServed, 1);
  assert.equal(league.gmLegacy.totalWins, 12);
});

test("gmLegacyScore: career records preserve ties and migrate older saves", () => {
  const migrated = { gmLegacy: { seasonsServed: 1, totalWins: 8, totalLosses: 8, seasonHistory: [] } };
  initGmLegacy(migrated);
  assert.equal(migrated.gmLegacy.totalTies, 0);

  const league = {
    teams: [{ id: "BUF", season: { wins: 8, losses: 8, ties: 1 }, cap: {}, chemistry: 75 }],
    champions: []
  };
  updateGmLegacyAfterSeason(league, "BUF", 2026);
  const score = computeGmLegacyScore(league.gmLegacy);
  assert.equal(league.gmLegacy.totalTies, 1);
  assert.equal(league.gmLegacy.seasonHistory[0].ties, 1);
  assert.equal(score.ties, 1);
  assert.equal(score.record, "8-8-1");
  assert.equal(score.winPct, "0.500");
});

test("gmLegacyScore: updateGmLegacyAfterSeason records playoff appearance", () => {
  const league = {
    teams: [{ id: "BUF", season: { wins: 13, losses: 4, playoffSeed: 1 }, cap: {}, chemistry: 80 }],
    champions: [],
    currentYear: 2026
  };
  updateGmLegacyAfterSeason(league, "BUF", 2026);
  assert.equal(league.gmLegacy.playoffAppearances, 1);
});

test("gmLegacyScore: object-shaped championship records credit exactly once", () => {
  const league = {
    teams: [{ id: "BUF", season: { wins: 14, losses: 3, playoffSeed: 1 }, cap: {}, chemistry: 88 }],
    champions: [{ year: 2026, championTeamId: "BUF" }],
    currentYear: 2026
  };
  updateGmLegacyAfterSeason(league, "BUF", 2026);
  updateGmLegacyAfterSeason(league, "BUF", 2026);
  assert.equal(league.gmLegacy.superBowlWins, 1);
  assert.equal(league.gmLegacy.seasonsServed, 1);
  assert.equal(league.gmLegacy.seasonHistory[0].wonSuperBowl, true);
  assert.equal(resolveChampionTeamId("BUF"), "BUF");
  assert.equal(resolveChampionTeamId({ championTeamId: "BUF" }), "BUF");
});

test("gmLegacyScore: persona progression exposes truthful independent paths", () => {
  const rookie = initGmLegacy({});
  const rookieArc = getGmPersonaArc(rookie);
  assert.equal(rookieArc.progressPct, 0);
  assert.deepEqual(rookieArc.next.advancementPaths.map((path) => path.kind), ["score", "playoffs", "tenure"]);

  const playoffVeteran = {
    seasonsServed: 2,
    totalWins: 10,
    totalLosses: 24,
    playoffAppearances: 2,
    superBowlWins: 0,
    capGradeTotal: 80,
    cultureGradeTotal: 80,
    seasonHistory: []
  };
  const arc = getGmPersonaArc(playoffVeteran);
  assert.equal(arc.current.tier, 3, "playoff milestone advances to Proven GM");
  const strongestPath = arc.next.advancementPaths.reduce((best, path) => path.progressPct > best.progressPct ? path : best);
  assert.equal(arc.progressSource, strongestPath.kind);
  assert.equal(arc.progressPct, strongestPath.progressPct, "bar names the strongest real path instead of a milestone floor");
  assert.deepEqual(arc.next.advancementPaths.map(({ kind, current, target, remaining }) => ({ kind, current, target, remaining })), [
    { kind: "score", current: arc.score, target: 68, remaining: 68 - arc.score },
    { kind: "playoffs", current: 2, target: 4, remaining: 2 },
    { kind: "titles", current: 0, target: 1, remaining: 1 }
  ]);

  const champion = { ...playoffVeteran, playoffAppearances: 1, superBowlWins: 1 };
  const championArc = getGmPersonaArc(champion);
  assert.equal(championArc.current.tier, 4);
  const scorePath = championArc.next.advancementPaths.find((path) => path.kind === "score");
  const titlePath = championArc.next.advancementPaths.find((path) => path.kind === "titles");
  assert.equal(scorePath.remaining, 80 - championArc.score, "score path uses the computed score, never the tier floor");
  assert.equal(titlePath.remaining, 2, "one title truthfully requires two more for Legend");
  assert.equal(championArc.next.advancementRule, "any");
});

test("gmLegacyScore: only declared mechanical benefits alter simulation inputs", () => {
  const proven = {
    seasonsServed: 4,
    totalWins: 44,
    totalLosses: 24,
    playoffAppearances: 2,
    superBowlWins: 0,
    capGradeTotal: 280,
    cultureGradeTotal: 280,
    seasonHistory: []
  };
  const benefits = getGmBenefits(proven);
  assert.equal(benefits.freeAgencyOfferBonus, 4);
  assert.equal(benefits.entitlements.find((entry) => entry.id === "fa_discount")?.kind, "mechanic");
  assert.equal(benefits.entitlements.find((entry) => entry.id === "extended_contract_offer")?.kind, "recognition");
});

test("gmLegacyScore: computeGmLegacyScore returns zero state for empty legacy", () => {
  const result = computeGmLegacyScore({ seasonsServed: 0 });
  assert.equal(result.score, 0);
  assert.equal(result.grade, "—");
});

test("gmLegacyScore: computeGmLegacyScore produces reasonable score for dominant dynasty", () => {
  const legacy = {
    seasonsServed: 10,
    totalWins: 130,
    totalLosses: 40,
    playoffAppearances: 9,
    superBowlWins: 4,
    capGradeTotal: 750,
    cultureGradeTotal: 820,
    seasonHistory: []
  };
  const result = computeGmLegacyScore(legacy);
  assert.ok(result.score >= 65, `expected score ≥65, got ${result.score}`);
  assert.ok(["A+", "A", "A-", "B+"].includes(result.grade));
  assert.ok(result.label.includes("Dynasty") || result.label.includes("Perennial"));
});

test("gmLegacyScore: getGmLegacySummary returns null when no legacy exists", () => {
  const league = {};
  assert.equal(getGmLegacySummary(league), null);
});

// ── draftCombine ──────────────────────────────────────────────────────────────

import {
  runCombineForProspect,
  applyCombineToScouting,
  runLeagueCombine,
  getCombineSummary
} from "../src/engine/draftCombine.js";

test("draftCombine: runCombineForProspect returns grade and events", () => {
  const prospect = { id: "d1", name: "Josh", position: "WR", overall: 78 };
  const rng = { next: () => 0.6 };
  const result = runCombineForProspect(prospect, rng);
  assert.ok(result, "should return a result");
  assert.equal(result.prospectId, "d1");
  assert.ok(typeof result.grade === "number");
  assert.ok(result.grade >= 35 && result.grade <= 99);
  assert.ok(result.events && typeof result.events === "object");
});

test("draftCombine: applyCombineToScouting narrows confidence for elite grade", () => {
  const prospect = { id: "d1", position: "WR", overall: 85, scoutingConfidence: 50 };
  const combineResult = { grade: 82, events: {} };
  applyCombineToScouting(prospect, combineResult);
  assert.ok(prospect.scoutingConfidence < 50, "elite combine should narrow confidence");
});

test("draftCombine: applyCombineToScouting widens confidence for poor grade", () => {
  const prospect = { id: "d2", position: "RB", overall: 65, scoutingConfidence: 50 };
  const combineResult = { grade: 38, events: {} };
  applyCombineToScouting(prospect, combineResult);
  assert.ok(prospect.scoutingConfidence > 50, "poor combine should widen confidence");
});

test("draftCombine: runLeagueCombine runs all prospects", () => {
  const draftClass = [
    { id: "d1", name: "Prospect A", position: "QB", overall: 80, scoutingConfidence: 50 },
    { id: "d2", name: "Prospect B", position: "WR", overall: 75, scoutingConfidence: 50 }
  ];
  const rng = { next: () => 0.5 };
  const results = runLeagueCombine(draftClass, rng);
  assert.equal(results.length, 2);
  // Each prospect should now have combineResults
  assert.ok(draftClass[0].combineResults);
  assert.ok(draftClass[1].combineResults);
});

test("draftCombine: getCombineSummary returns sorted grades", () => {
  const draftClass = [
    { id: "d1", name: "A", position: "QB", overall: 80, combineResults: { grade: 70, events: {} } },
    { id: "d2", name: "B", position: "WR", overall: 75, combineResults: { grade: 85, events: {} } }
  ];
  const summary = getCombineSummary(draftClass);
  assert.equal(summary[0].grade, 85, "higher grade should be first");
});

test("beatReporter: canonical counters announce every threshold crossed, including overshoots", () => {
  const rows = [
    ["QB", "passing", "yards", 3990, 300], ["QB", "passing", "td", 29, 3],
    ["RB", "rushing", "yards", 990, 175], ["WR", "receiving", "yards", 999, 150],
    ["TE", "receiving", "yards", 980, 130], ["DL", "defense", "sacks", 9.5, 1.5],
    ["LB", "defense", "sacks", 9, 2]
  ];
  const players = rows.map(([position, group, stat, value], index) => {
    const season = createZeroedSeasonStats();
    season[group][stat] = value;
    return { id: `milestone-${index}`, name: "Player", position, teamId: "BUF", seasonStats: { 2026: season } };
  });
  const league = {};
  const previous = capturePlayerMilestoneStats(players, 2026);
  rows.forEach(([, group, stat, , gain], index) => mergeStats(players[index].seasonStats[2026], { [group]: { [stat]: gain } }));
  reportPlayerMilestones(league, players, 2026, 14, previous);
  assert.equal(league.newsLog.length, rows.length);
  for (const receipt of league.newsLog) {
    assert.ok(receipt.milestone.previous < receipt.milestone.threshold);
    assert.ok(receipt.milestone.total >= receipt.milestone.threshold);
  }
  reportPlayerMilestones(league, players, 2026, 14, previous);
  reportPlayerMilestones(league, players, 2026, 15, capturePlayerMilestoneStats(players, 2026));
  assert.equal(league.newsLog.length, rows.length, "repeated calls and a bye never repeat milestones");
});

test("beatReporter: old above-threshold totals and missing pre-week observations never invent news", () => {
  const season = createZeroedSeasonStats();
  season.passing.yards = 4500;
  season.passing.td = 30;
  const player = { id: "old-save", name: "Player", position: "QB", teamId: "BUF", seasonStats: { 2026: season } };
  const league = {};
  reportPlayerMilestones(league, [player], 2026, 14);
  const previous = capturePlayerMilestoneStats([player], 2026);
  mergeStats(season, { passing: { yards: 250, td: 2 } });
  reportPlayerMilestones(league, [player], 2026, 15, previous);
  reportPlayerMilestones(league, [player], 2027, 1, previous);
  assert.deepEqual(league.newsLog, []);
});

test("beatReporter: season receipt survives feed eviction, trade, and reload, and resets next year", () => {
  const season = createZeroedSeasonStats();
  season.passing.td = 29;
  const player = { id: "career", name: "Player", position: "QB", teamId: "BUF", seasonStats: { 2026: season } };
  let league = { players: [player] };
  const previous = capturePlayerMilestoneStats(league.players, 2026);
  mergeStats(season, { passing: { td: 2 } });
  reportPlayerMilestones(league, league.players, 2026, 14, previous);
  league.newsLog = [];
  league = JSON.parse(JSON.stringify(league));
  league.players[0].teamId = "MIA";
  reportPlayerMilestones(league, league.players, 2026, 15, previous);
  assert.deepEqual(league.newsLog, [], "receipt does not depend on the rolling feed or current team");
  const nextSeason = createZeroedSeasonStats();
  nextSeason.passing.td = 29;
  league.players[0].seasonStats[2027] = nextSeason;
  const nextPrevious = capturePlayerMilestoneStats(league.players, 2027);
  mergeStats(nextSeason, { passing: { td: 2 } });
  reportPlayerMilestones(league, league.players, 2027, 14, nextPrevious);
  assert.equal(league.newsLog.length, 1);
  assert.equal(league.newsLog[0].year, 2027);
  assert.deepEqual(league.newsLog[0].teamIds, ["MIA"]);
  assert.equal(league.playerMilestoneReceipts.keys.length, 1, "only current-season keys are retained");
});

test("beatReporter: real weekly simulation emits canonical milestones and snapshot restore preserves receipts", () => {
  const session = createSession({ seed: 100, startYear: 2026, controlledTeamId: "BUF" });
  for (const player of session.league.players.filter((row) => row.position === "QB")) {
    const season = createZeroedSeasonStats();
    season.passing.yards = 3999;
    player.seasonStats[2026] = season;
  }
  const previous = capturePlayerMilestoneStats(session.league.players, 2026);
  session.advanceWeek();
  const milestones = session.league.newsLog.filter((row) => row.milestone?.key === "passing-yards-4000");
  assert.ok(milestones.length > 0, "actual weekly runtime must wire the pre-simulation counters into the reporter");
  for (const item of milestones) {
    const player = session.league.players.find((row) => row.id === item.playerIds[0]);
    assert.equal(item.milestone.previous, 3999);
    assert.equal(item.milestone.total, player.seasonStats[2026].passing.yards);
  }
  session.league.newsLog = [];
  const restored = createSessionFromSnapshot(JSON.parse(JSON.stringify(session.toSnapshot())));
  reportPlayerMilestones(restored.league, restored.league.players, 2026, 1, previous);
  assert.deepEqual(restored.league.newsLog, []);
  assert.deepEqual(restored.league.playerMilestoneReceipts, session.league.playerMilestoneReceipts);
});
