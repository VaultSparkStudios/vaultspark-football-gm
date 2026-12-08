import test from "node:test";
import assert from "node:assert/strict";
import { createSession } from "../src/runtime/bootstrap.js";
import { FIELDABLE_DEPTH } from "../src/config.js";
import { runCpuTradeMarket } from "../src/engine/cpuTradeMarket.js";

const create = (seed = 20260306) => createSession({ seed, startYear: 2026, controlledTeamId: "BUF", mode: "stat" });
const trades = (session) => session.league.transactionLog.filter((row) => row.type === "trade");

function activeCount(session, teamId, position) {
  return session.league.players.filter((player) =>
    player.teamId === teamId && player.position === position && player.status === "active" &&
    (player.rosterSlot || "active") === "active"
  ).length;
}

test("matched-seed negative control: only the enabled market creates a CPU trade, through the shared authority", () => {
  const active = create();
  const control = create();
  active.phase = control.phase = "regular-season";
  active.currentWeek = control.currentWeek = 2;
  const streamBefore = active.rng.seed;
  const capsBefore = new Map(active.league.teams.map((team) => [team.id, active.getTeamCapSummary(team.id).capSpace]));

  const result = runCpuTradeMarket(active);
  assert.ok(result?.ok, "a qualified two-club package reaches TradeService on the canonical seed");
  assert.equal(trades(active).length, 1);
  assert.equal(trades(control).length, 0, "the same league without the market has no transaction");
  assert.equal(active.rng.seed, streamBefore, "the market consumes no main RNG draw");
  assert.equal(active.rng.seed, control.rng.seed);
  assert.notEqual(result.teamA, "BUF");
  assert.notEqual(result.teamB, "BUF");
  assert.equal(result.movedA.length, 1);
  assert.equal(result.movedB.length, 1);
  assert.equal(runCpuTradeMarket(active), null, "a week cannot trade twice");
  assert.equal(trades(active).length, 1);

  for (const teamId of [result.teamA, result.teamB]) {
    assert.ok(active.getTeamCapSummary(teamId).capSpace >= 0, `${teamId} remains cap legal`);
    for (const [position, band] of Object.entries(FIELDABLE_DEPTH)) {
      const count = activeCount(active, teamId, position);
      assert.ok(count >= band.min && count <= band.max, `${teamId} ${position} count ${count} stays fieldable`);
    }
  }
  assert.equal(active.getTeamCapSummary("BUF").capSpace, capsBefore.get("BUF"));
  assert.deepEqual(
    active.league.players.filter((player) => player.teamId === "BUF").map((player) => player.id),
    control.league.players.filter((player) => player.teamId === "BUF").map((player) => player.id),
    "the controlled roster remains under the player"
  );
  assert.ok(active.league.newsFeed.some((entry) => String(entry.headline || entry.text || "").includes("completed a trade")));
  assert.ok(active.league.newsFeed.some((entry) => entry.details?.kind === "cpu-trade-market" && String(entry.headline).includes(result.rationale)));
});

test("market refuses closed weeks and follows the same sorted proposal on matched seeds", () => {
  const a = create(8121);
  const b = create(8121);
  a.phase = b.phase = "regular-season";
  a.currentWeek = b.currentWeek = 2;
  assert.deepEqual(runCpuTradeMarket(a), runCpuTradeMarket(b));
  assert.deepEqual(trades(a), trades(b));
  const count = trades(a).length;
  a.currentWeek = 12;
  assert.equal(runCpuTradeMarket(a), null);
  a.currentWeek = 2;
  a.phase = "postseason";
  assert.equal(runCpuTradeMarket(a), null);
  assert.equal(trades(a).length, count);
});

test("three-year market volume stays bounded and every CPU trade excludes the controlled club", () => {
  const session = create();
  const seasons = [];
  for (let season = 0; season < 3; season += 1) {
    const year = session.currentYear;
    session.simulateOneSeason({ runOffseasonAfter: true });
    const rows = trades(session).filter((row) => row.year === year && row.teamA !== "BUF" && row.teamB !== "BUF");
    seasons.push(rows.length);
    // S137: seven in-season weeks plus four offseason swaps is the ceiling; the old rule stopped at four.
    assert.ok(rows.length <= 11, `${year} has at most eleven CPU trades, got ${rows.length}`);
    assert.ok(rows.length >= 5, `${year} is a livelier market than the old four-trade ceiling, got ${rows.length}`);
    assert.ok(rows.every((row) => row.teamA !== row.teamB));
    const clubIds = rows.flatMap((row) => [row.teamA, row.teamB]);
    const perClub = new Map();
    for (const id of clubIds) perClub.set(id, (perClub.get(id) || 0) + 1);
    assert.ok([...perClub.values()].every((count) => count <= 2), "a club deals at most once in season and once in the offseason");
  }
  assert.ok(seasons.some((count) => count > 0), `the market must produce activity: ${seasons}`);
});

// S137 — a busier league: weekly in-season window and an offseason window.
test("the in-season window is open every week from 2 to the deadline, one swap a week, one per club", () => {
  const session = create();
  session.phase = "regular-season";
  const seen = new Set();
  let made = 0;
  for (let week = 2; week <= 10; week += 1) {
    session.currentWeek = week;
    const result = runCpuTradeMarket(session);
    if (!result) continue;
    made += 1;
    assert.equal(runCpuTradeMarket(session), null, `week ${week} cannot trade twice`);
    for (const id of [result.teamA, result.teamB]) {
      assert.equal(seen.has(id), false, `${id} deals once in the window`);
      assert.notEqual(id, "BUF");
      seen.add(id);
    }
  }
  assert.ok(made >= 5 && made <= 7, `${made} in-season swaps (the old rule allowed at most 4)`);
  session.currentWeek = 3;
  session.currentWeek = 11;
  assert.equal(runCpuTradeMarket(session), null, "closed after week 10");
});

test("the offseason window deals only in the offseason, at most four swaps, a club once, no random draw", async () => {
  const { runCpuOffseasonTradeMarket } = await import("../src/engine/cpuTradeMarket.js");
  const session = create();
  const control = create();
  session.phase = "regular-season";
  assert.deepEqual(runCpuOffseasonTradeMarket(session), [], "refused in season");
  session.phase = control.phase = "offseason";
  const stream = session.rng.seed;
  const swaps = runCpuOffseasonTradeMarket(session);
  assert.ok(swaps.length >= 1 && swaps.length <= 4, `${swaps.length} offseason swaps`);
  assert.equal(session.rng.seed, stream, "no main RNG draw");
  const clubs = swaps.flatMap((swap) => [swap.teamA, swap.teamB]);
  assert.equal(new Set(clubs).size, clubs.length, "a club deals once");
  assert.equal(clubs.includes("BUF"), false, "the player's club is never dealt for them");
  assert.equal(trades(session).length, swaps.length);
  assert.equal(trades(control).length, 0, "matched league without the window has no trades");
  for (const teamId of clubs) {
    assert.ok(session.getTeamCapSummary(teamId).capSpace >= 0, `${teamId} remains cap legal`);
    for (const [position, band] of Object.entries(FIELDABLE_DEPTH)) {
      const count = activeCount(session, teamId, position);
      assert.ok(count >= band.min && count <= band.max, `${teamId} ${position} stays fieldable`);
    }
  }
  assert.equal(session.league.newsFeed.filter((entry) => entry.details?.kind === "cpu-trade-market-offseason").length, swaps.length);
  assert.deepEqual(runCpuOffseasonTradeMarket(control).map((swap) => swap.players), swaps.map((swap) => swap.players), "matched seeds make the same deals");
});

test("S137: the market never moves a player who is injured", () => {
  const session = create();
  const control = create();
  session.phase = control.phase = "regular-season";
  session.currentWeek = control.currentWeek = 3;
  const baseline = runCpuTradeMarket(control);
  assert.ok(baseline, "the matched league makes a swap");
  const moved = new Set(baseline.players);
  // NEGATIVE CONTROL: injure exactly the players the healthy league would trade.
  for (const player of session.league.players) if (moved.has(player.name)) player.injury = { type: "Out 2-3W", weeksRemaining: 2 };
  const result = runCpuTradeMarket(session);
  assert.equal(session.league.players.filter((player) => player.injury).length >= 2, true, "the control injured the players");
  for (const name of result?.players || []) assert.equal(moved.has(name), false, `${name} was traded while injured`);
});
