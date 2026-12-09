import test from "node:test";
import assert from "node:assert/strict";
import { NEWS_VOICE, newsLine } from "../src/engine/newsVoice.js";
import { reportStreaks, reportTrade, reportWeeklyResults } from "../src/engine/beatReporter.js";

const played = (results) => [...results].map((result) => ({ result }));
const league = () => ({
  newsLog: [],
  teams: [
    { id: "BUF", abbrev: "BUF", season: { wins: 1, losses: 6, ties: 0, weekResults: played("WLLLLL") } },
    { id: "KC", abbrev: "KC", season: { wins: 7, losses: 0, ties: 0, weekResults: played("WWWWWWW") } },
    { id: "MIA", abbrev: "MIA", season: { wins: 4, losses: 3, ties: 0, weekResults: played("WLWLWLW") } },
    { id: "NE", abbrev: "NE", season: { wins: 4, losses: 3, ties: 0, weekResults: played("WWLWLWL") } }
  ]
});
const week = (number, games) => ({ week: number, games });

test("the same event always reads the same way, and a season no longer repeats one sentence", () => {
  const facts = { winner: "KC", loser: "BUF", margin: 31, week: 3, score: "38-7" };
  assert.equal(newsLine("blowout", "2026:3:KC:BUF", facts), newsLine("blowout", "2026:3:KC:BUF", facts));
  const lines = new Set();
  for (let wk = 1; wk <= 18; wk += 1) lines.add(newsLine("blowout", `2026:${wk}:KC:BUF`, { ...facts, week: 3 }));
  assert.ok(lines.size >= 4, `${lines.size} distinct phrasings across 18 weeks`);
});

test("every variant of every kind can be filled, and names only facts its callers pass", () => {
  const allowed = {
    blowout: ["winner", "loser", "margin", "week", "score"],
    upsetHome: ["winner", "loser", "week", "winnerRecord", "loserRecord", "gap", "score"],
    upsetRoad: ["winner", "loser", "week", "winnerRecord", "loserRecord", "gap", "score"],
    winStreak: ["team", "count", "record"],
    lossStreak: ["team", "count", "record"],
    contender: ["team", "record"],
    trade: ["player", "from", "to"],
    signing: ["player", "position", "overall", "team", "salary"]
  };
  assert.deepEqual(Object.keys(NEWS_VOICE).sort(), Object.keys(allowed).sort());
  for (const [kind, variants] of Object.entries(NEWS_VOICE)) {
    assert.ok(variants.length >= 4, `${kind} has ${variants.length} variants`);
    assert.equal(new Set(variants).size, variants.length, `${kind} has no duplicate`);
    for (const variant of variants) {
      for (const [, name] of variant.matchAll(/\{(\w+)\}/g)) assert.ok(allowed[kind].includes(name), `${kind}: {${name}} in "${variant}"`);
      assert.doesNotMatch(variant, /division leader|momentum|hot.seat|statement win|dominant/i, "no cause or standing the caller did not supply");
    }
  }
});

test("NEGATIVE CONTROL: a missing fact throws instead of printing a blank", () => {
  assert.throws(() => newsLine("trade", "k", { player: "A", from: "BUF" }), /needs "to"/);
  assert.throws(() => newsLine("trade", "k", { player: "", from: "BUF", to: "KC" }), /needs "player"/);
  assert.throws(() => newsLine("nonsense", "k", {}), /unknown kind/);
});

test("weekly headlines carry the real score and records, and no upset invents a division leader", () => {
  const l = league();
  reportWeeklyResults(l, week(6, [
    { homeTeamId: "KC", awayTeamId: "MIA", homeScore: 41, awayScore: 10 },
    { homeTeamId: "BUF", awayTeamId: "KC", homeScore: 20, awayScore: 17 }
  ]), 2026);
  const blowout = l.newsLog.find((item) => item.type === "blowout");
  const upset = l.newsLog.find((item) => item.type === "upset");
  assert.ok(blowout && upset);
  assert.match(blowout.headline, /KC/);
  assert.match(blowout.headline, /MIA/);
  assert.match(blowout.headline, /41-10|31/);
  assert.match(upset.headline, /BUF/);
  assert.match(upset.headline, /20-17|1-6|6 wins/);
  for (const item of l.newsLog) assert.doesNotMatch(item.headline, /division leader/i);

  const again = league();
  reportWeeklyResults(again, week(6, [
    { homeTeamId: "KC", awayTeamId: "MIA", homeScore: 41, awayScore: 10 },
    { homeTeamId: "BUF", awayTeamId: "KC", homeScore: 20, awayScore: 17 }
  ]), 2026);
  assert.deepEqual(again.newsLog.map((item) => item.headline), l.newsLog.map((item) => item.headline), "matched leagues read identically");
});

test("streak and trade lines state the count, the record and both clubs", () => {
  const l = league();
  reportStreaks(l, 2026, 7);
  const lines = l.newsLog.filter((item) => item.type === "streak").map((item) => item.headline);
  assert.equal(lines.length, 2);
  assert.ok(lines.some((line) => /KC/.test(line) && /7/.test(line)));
  assert.ok(lines.some((line) => /BUF/.test(line) && /5/.test(line)));
  reportTrade(l, "BUF", "KC", "Sam Player", 2026, 7);
  const trade = l.newsLog.find((item) => item.type === "trade").headline;
  assert.match(trade, /Sam Player/);
  assert.match(trade, /BUF/);
  assert.match(trade, /KC/);
});
