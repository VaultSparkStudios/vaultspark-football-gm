import assert from "node:assert/strict";
import test from "node:test";
import { createSession, createSessionFromSnapshot } from "../src/runtime/bootstrap.js";
import { runLineupPractice } from "../src/runtime/lineupPractice.js";

test("lineup practice replays one seeded matchup with two different quarterbacks", () => {
  const next = runLineupPractice(createSession, "next");
  const young = runLineupPractice(createSession, "young");
  assert.ok(next.ok && young.ok);
  assert.deepEqual(next.briefing, young.briefing);
  assert.equal(next.receipt.opponent, young.receipt.opponent);
  assert.notEqual(next.receipt.player, young.receipt.player);
  assert.ok(next.receipt.snaps > 0 && young.receipt.snaps > 0);
  assert.deepEqual(runLineupPractice(createSession, "next"), next);
  assert.equal(runLineupPractice(createSession, "invalid").ok, false);
});

test("a local lineup decision links to observed game usage after advancing", () => {
  const league = createSession({ seed: 1452026, startYear: 2026, controlledTeamId: "KC" });
  const initial = league.getDepthChart("KC").QB;
  const second = initial[1];
  const player = league.getPlayerById(second);
  league.logTransaction({ type: "coach-hire", teamId: "KC", details: { role: "HC", name: "Casey Gray" } });
  assert.ok(league.setDepthChart({ teamId: "KC", position: "QB", playerIds: [second, initial[0], ...initial.slice(2)], recordDecision: true }).ok);
  const before = league.getDecisionArchiveData(2026).lineups[0];
  assert.equal(before.playerId, second);
  assert.equal(before.snaps, null);
  league.advanceWeek();
  const after = league.getDecisionArchiveData(2026).lineups[0];
  assert.equal(after.playerName, player.name);
  assert.ok(after.snaps > 0);
  assert.ok(after.gameId);
  // Force both rolling stores to drop this week's entries before reloading.
  league.league.gameArchive = [];
  league.league.transactionLog.push(...Array.from({ length: 5000 }, () => ({ type: "fixture" })));
  league.logTransaction({ type: "fixture" });
  const restored = createSessionFromSnapshot(league.toSnapshot()).getDecisionArchiveData(2026);
  assert.deepEqual(restored.lineups[0], after);
  assert.deepEqual(restored.coaching[0], { week: 1, role: "HC", name: "Casey Gray", action: "Hired" });
});
