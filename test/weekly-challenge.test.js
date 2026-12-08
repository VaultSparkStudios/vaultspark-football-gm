import test from "node:test";
import assert from "node:assert/strict";
import { decodeChallengeCode, encodeChallengeCode } from "../public/lib/challengeCodes.js";
import {
  challengeFromSearch,
  challengeLink,
  decodeChallengeInput,
  isoWeek,
  isWeeklyChallengeCode,
  weeklyChallenge,
  weeklyChallengeWeekForSeed
} from "../public/lib/weeklyChallenge.js";

const TEAMS = ["BUF", "MIA", "NE", "NYJ", "KC", "LV", "DEN", "LAC"];

test("ISO weeks match the calendar, including the year-boundary weeks", () => {
  assert.equal(isoWeek(new Date("2026-11-11T12:00:00Z")).key, "2026-W46");
  // 1 January 2027 is a Friday, so it still belongs to the last week of 2026.
  assert.equal(isoWeek(new Date("2027-01-01T12:00:00Z")).key, "2026-W53");
  // 29 December 2025 is a Monday whose Thursday falls in 2026.
  assert.equal(isoWeek(new Date("2025-12-29T00:00:00Z")).key, "2026-W01");
  assert.equal(isoWeek(Number.NaN), null);
});

test("two browsers in the same week get the same league, whatever order they list the clubs in", () => {
  const monday = weeklyChallenge(TEAMS, new Date("2026-11-09T00:00:01Z"));
  const sunday = weeklyChallenge([...TEAMS].reverse(), new Date("2026-11-15T23:59:59Z"));
  assert.ok(monday);
  assert.deepEqual(sunday, monday);
  assert.equal(monday.key, "2026-W46");
  assert.ok(TEAMS.includes(monday.teamId));
  assert.deepEqual(decodeChallengeCode(monday.code), {
    seed: monday.seed,
    startYear: 2026,
    teamId: monday.teamId,
    rivalSeasons: null,
    rivalName: null
  });
});

test("the next week is a different league", () => {
  const seeds = new Set();
  for (let week = 0; week < 12; week += 1) {
    seeds.add(weeklyChallenge(TEAMS, new Date(Date.UTC(2026, 0, 5) + week * 7 * 86_400_000)).seed);
  }
  assert.equal(seeds.size, 12);
});

test("no clubs means no challenge rather than a made-up club", () => {
  assert.equal(weeklyChallenge([], new Date("2026-11-11T00:00:00Z")), null);
  assert.equal(weeklyChallenge(["not a club!"], new Date("2026-11-11T00:00:00Z")), null);
});

test("a weekly league is recognised by its seed for a few weeks, and other seeds are not", () => {
  const now = new Date("2026-11-11T00:00:00Z");
  const challenge = weeklyChallenge(TEAMS, now);
  assert.equal(weeklyChallengeWeekForSeed(challenge.seed, now).week, 46);
  assert.equal(weeklyChallengeWeekForSeed(challenge.seed, new Date("2026-11-25T00:00:00Z")).week, 46);
  assert.equal(weeklyChallengeWeekForSeed(challenge.seed + 1, now), null);
  assert.equal(weeklyChallengeWeekForSeed(null, now), null);
  assert.equal(isWeeklyChallengeCode(challenge, TEAMS, now), true, "weekly result codes choose the common preset");
  assert.equal(isWeeklyChallengeCode({ ...challenge, archetype: "cap-hell" }, TEAMS, now), false, "a different scenario using the same seed stays a scenario");
  assert.equal(isWeeklyChallengeCode({ ...challenge, teamId: "BAD" }, TEAMS, now), false);
});

test("a challenge link round-trips, and a damaged one is reported instead of ignored", () => {
  const code = encodeChallengeCode({ seed: 42, startYear: 2026, teamId: "KC", rivalSeasons: 3, rivalName: "Sam" });
  const link = challengeLink(code, "https://example.test/game.html?x=1#top");
  assert.equal(new URL(link).pathname, "/game.html");
  assert.equal(new URL(link).hash, "");
  assert.deepEqual(challengeFromSearch(new URL(link).search).decoded, decodeChallengeCode(code));
  assert.deepEqual(decodeChallengeInput(link), decodeChallengeCode(code));
  assert.deepEqual(decodeChallengeInput(`  ${code}  `), decodeChallengeCode(code));
  assert.deepEqual(challengeFromSearch("?challenge=WEEKLY"), { weekly: true });
  assert.deepEqual(challengeFromSearch(`?challenge=${code.slice(0, -1)}x`), { invalid: true });
  assert.equal(challengeFromSearch("?other=1"), null);
  assert.equal(decodeChallengeInput("https://example.test/?challenge=weekly"), null);
  assert.equal(decodeChallengeInput("nonsense"), null);
});

// S137 — today's league.
test("the daily league is the same for every browser on a UTC day and changes at midnight UTC", async () => {
  const { dailyChallenge, utcDayKey } = await import("../public/lib/weeklyChallenge.js");
  const morning = new Date("2026-12-08T00:00:01Z");
  const night = new Date("2026-12-08T23:59:59Z");
  const next = new Date("2026-12-09T00:00:01Z");
  const a = dailyChallenge(TEAMS, morning);
  const b = dailyChallenge([...TEAMS].reverse().map((id) => id.toLowerCase()), night);
  assert.deepEqual(a, b, "list order, letter case and time of day do not change the league");
  assert.equal(a.key, "2026-12-08");
  assert.equal(utcDayKey(next), "2026-12-09");
  assert.notEqual(dailyChallenge(TEAMS, next).seed, a.seed);
  assert.ok(TEAMS.includes(a.teamId));
  assert.deepEqual(
    { seed: decodeChallengeCode(a.code).seed, teamId: decodeChallengeCode(a.code).teamId },
    { seed: a.seed, teamId: a.teamId },
    "the daily league travels as an ordinary challenge code"
  );
  assert.equal(dailyChallenge([], morning), null);
  assert.equal(dailyChallenge(TEAMS, new Date(NaN)), null);
});

test("a daily league never scores as a weekly one, across a full year of days", async () => {
  const { dailyChallenge } = await import("../public/lib/weeklyChallenge.js");
  const seeds = new Set();
  for (let day = 0; day < 366; day += 1) {
    const date = new Date(Date.UTC(2026, 0, 1 + day, 12));
    const daily = dailyChallenge(TEAMS, date);
    assert.equal(weeklyChallengeWeekForSeed(daily.seed, date), null, `${daily.key} is not a weekly seed`);
    assert.equal(isWeeklyChallengeCode(decodeChallengeCode(daily.code), TEAMS, date), false);
    seeds.add(daily.seed);
  }
  assert.equal(seeds.size, 366, "every day has its own league");
});

test("a daily link is read as today's league, and a weekly link still is not", () => {
  assert.deepEqual(challengeFromSearch("?challenge=daily"), { daily: true });
  assert.deepEqual(challengeFromSearch("?challenge=DAILY"), { daily: true });
  assert.deepEqual(challengeFromSearch("?challenge=weekly"), { weekly: true });
  assert.equal(new URL(challengeLink("daily", "https://example.test/?x=1#y")).search, "?challenge=daily");
});
