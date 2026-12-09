import test from "node:test";
import assert from "node:assert/strict";
import { seasonStreak } from "../src/domain/seasonStreak.js";
import { QUOTES, TIE_QUOTES, ANALYST_QUOTES } from "../src/engine/pressConference.js";
import { reportStreaks } from "../src/engine/beatReporter.js";
import { GAME_RESULTS } from "../public/lib/gameOutcome.js";
import { createSession } from "../src/runtime/bootstrap.js";

const season = (...results) => ({ weekResults: results.map((result, index) => ({ week: index + 1, result })) });

test("the streak is the run of like results counted back from the last game", () => {
  assert.equal(seasonStreak(season()), 0);
  assert.equal(seasonStreak(undefined), 0);
  assert.equal(seasonStreak({}), 0);
  assert.equal(seasonStreak(season("W")), 1);
  assert.equal(seasonStreak(season("L", "W", "W", "W")), 3);
  assert.equal(seasonStreak(season("W", "L", "L")), -2);
  assert.equal(seasonStreak(season("W", "W", "T")), 0, "a tie ends a run");
  assert.equal(seasonStreak(season("W", "T", "L", "L", "L", "L", "L")), -5);
});

test("negative control: the stored field the readers used was never written", () => {
  // The readers used team.season.streak. A played season carries results and
  // no such field, which is why every reader saw zero.
  const played = season("L", "L", "L", "L", "L");
  assert.equal(played.streak, undefined);
  assert.equal(played.streak || 0, 0, "what the old readers computed");
  assert.equal(seasonStreak(played), -5, "what the results actually say");
});

test("a five-game run now produces a headline, and four does not", () => {
  const league = (results) => ({ teams: [{ id: "BUF", name: "Buffalo", season: { wins: 0, losses: 0, ties: 0, ...season(...results) } }], newsLog: [] });
  const five = league(["L", "L", "L", "L", "L"]);
  reportStreaks(five, 2026, 5);
  assert.equal(five.newsLog.filter((item) => item.type === "streak").length, 1);
  assert.match(five.newsLog[0].headline, /5|five/i);
  const four = league(["L", "L", "L", "L"]);
  reportStreaks(four, 2026, 4);
  assert.equal(four.newsLog.filter((item) => item.type === "streak").length, 0);
});

// Every context a tone can be reached with, including the ones the old lines
// got wrong: a wide "humble" win, a wide "analytical" loss, a three-game slide.
const base = { opponent: "MIA", week: 7, topPerformer: null, winStreak: 0, lossStreak: 0 };
const win = (margin, extra = {}) => ({ ...base, result: GAME_RESULTS.WIN, isWin: true, isTie: false, margin, score: `${20 + margin}–20`, ...extra });
const loss = (margin, extra = {}) => ({ ...base, result: GAME_RESULTS.LOSS, isWin: false, isTie: false, margin, score: `10–${10 + margin}`, ...extra });
const CONTEXTS = {
  confident: [win(21), win(35, { topPerformer: "A. Stone" }), win(1, { winStreak: 3 }), win(10, { winStreak: 6 })],
  disappointed: [loss(21), loss(40, { topPerformer: "A. Stone" })],
  analytical: [loss(1), loss(8), loss(9), loss(20, { topPerformer: "A. Stone" })],
  fiery: [loss(3, { lossStreak: 3 }), loss(17, { lossStreak: 5 }), loss(20, { lossStreak: 9, topPerformer: "A. Stone" })],
  humble: [win(1), win(3), win(9), win(20, { topPerformer: "A. Stone" })]
};

test("every podium line is true for every game that can reach it", () => {
  for (const [tone, contexts] of Object.entries(CONTEXTS)) {
    assert.ok(QUOTES[tone].length >= 5, `${tone} has at least five lines`);
    for (const ctx of contexts) {
      for (const line of QUOTES[tone]) {
        const quote = line(ctx);
        assert.doesNotMatch(quote, /undefined|null|NaN|\$\{/, `${tone}: ${quote}`);
        assert.doesNotMatch(quote, /division|in the fourth|pre-game|secondary/i, `${tone} claims a fact the game did not supply: ${quote}`);
        if (/one score|either way|tighter than/i.test(quote)) assert.ok(ctx.margin <= 8, `${tone} calls a ${ctx.margin}-point game close: ${quote}`);
        const row = quote.match(/(\d+) (?:in a row|straight)|not won in (\d+) weeks/);
        if (row) assert.equal(Number(row[1] ?? row[2]), ctx.isWin ? ctx.winStreak : ctx.lossStreak, `${tone} misstates the run: ${quote}`);
        const by = quote.match(/(?:by|beaten by) (\d+)|(\d+)-point/);
        if (by) assert.equal(Number(by[1] ?? by[2]), ctx.margin, `${tone} misstates the margin: ${quote}`);
        if (!ctx.topPerformer) assert.doesNotMatch(quote, /A\. Stone/);
      }
    }
  }
});

test("the front-office read and the tie lines stay inside the result", () => {
  assert.ok(ANALYST_QUOTES.length >= 4);
  const tie = { ...base, result: GAME_RESULTS.TIE, isWin: false, isTie: true, margin: 0, score: "17–17" };
  for (const ctx of [win(3), win(28, { topPerformer: "A. Stone" }), loss(2), loss(31), tie]) {
    for (const line of ANALYST_QUOTES) {
      const quote = line(ctx);
      assert.doesNotMatch(quote, /undefined|null|NaN|pre-game|secondary|identified/i, quote);
      if (ctx.isTie) assert.doesNotMatch(quote, /We won|We lost|A win buys|A loss costs/, quote);
      if (ctx.result === GAME_RESULTS.LOSS) assert.doesNotMatch(quote, /We won|did its job|A win buys/, quote);
      if (ctx.result === GAME_RESULTS.WIN) assert.doesNotMatch(quote, /We lost|A loss costs/, quote);
    }
  }
  for (const line of TIE_QUOTES) assert.doesNotMatch(line(tie), /undefined|NaN/);
});

test("a simulated season reports the runs its clubs actually go on", () => {
  const session = createSession({ seed: 20260306, controlledTeamId: "BUF", startYear: 2026 });
  let longest = 0;
  const seen = new Set();
  for (let step = 0; step < 18 && session.phase === "regular-season"; step += 1) {
    session.advanceWeek();
    for (const team of session.league.teams) longest = Math.max(longest, Math.abs(seasonStreak(team.season)));
    for (const item of session.league.newsLog || []) if (item.type === "streak") seen.add(item.id || item.headline);
  }
  assert.ok(longest >= 5, `a 32-club season has at least one five-game run (longest ${longest})`);
  assert.ok(seen.size > 0, "and the league desk reported it");
});
