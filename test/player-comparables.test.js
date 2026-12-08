import test from "node:test";
import assert from "node:assert/strict";
import { comparableDistance, findComparables } from "../src/engine/playerComparables.js";
import { createSession } from "../src/runtime/bootstrap.js";

const p = (id, overrides = {}) => ({ id, name: `P ${id}`, position: "WR", teamId: "KC", status: "active", age: 26, overall: 82, archetype: "deep-threat", weightLbs: 200, ...overrides });

test("the closest match is the same style, rating and age; rows explain themselves", () => {
  const subject = p("me");
  const pool = [
    subject,
    p("twin"),
    p("older", { age: 33 }),
    p("other-style", { archetype: "slot" }),
    p("far", { overall: 60 }),
    p("qb", { position: "QB" }),
    p("retired", { status: "retired" }),
    p("unsigned", { teamId: null })
  ];
  const rows = findComparables(subject, pool);
  assert.deepEqual(rows.map((row) => row.id), ["twin", "other-style", "older"]);
  assert.equal(rows[0].why, "same playing style, same overall, same age");
  assert.equal(rows[1].why, "different style, same overall, same age");
  assert.equal(rows[2].why, "same playing style, same overall, 7 years older");
  assert.ok(comparableDistance(subject, pool[4]) > 9, "a 22-point gap is not a comparison");
});

test("deterministic under pool order; ties break by id", () => {
  const subject = p("me");
  const pool = [p("b"), p("a"), p("c")];
  assert.deepEqual(findComparables(subject, pool).map((row) => row.id), ["a", "b", "c"]);
  assert.deepEqual(findComparables(subject, [...pool].reverse()).map((row) => row.id), ["a", "b", "c"]);
});

test("no comparison for a retired player, a prospect without ratings, or an empty league", () => {
  assert.deepEqual(findComparables(p("me", { status: "retired" }), [p("x")]), []);
  assert.deepEqual(findComparables(p("me", { overall: null }), [p("x")]), []);
  assert.deepEqual(findComparables(p("me"), []), []);
  assert.deepEqual(findComparables(null, [p("x")]), []);
});

test("NEGATIVE CONTROL: hidden potential and scouting never change a comparison", () => {
  const subject = p("me", { potential: 99 });
  const pool = [p("a", { potential: 60 }), p("b", { potential: 99, scouting: { scoutedPotential: 99 } }), p("c", { age: 28 })];
  const before = findComparables(subject, pool);
  for (const row of pool) { row.potential = 40; row.scouting = { scoutedPotential: 40 }; }
  subject.potential = 40;
  assert.deepEqual(findComparables(subject, pool), before);
  for (const row of before) {
    assert.deepEqual(Object.keys(row).sort(), ["age", "ageGap", "archetype", "distance", "id", "name", "overall", "overallGap", "sameStyle", "teamId", "why"]);
  }
});

test("a real profile carries comparables at the same position, and a draft prospect carries none", () => {
  const session = createSession({ seed: 20260306, startYear: 2026, controlledTeamId: "BUF", mode: "stat" });
  const starter = session.league.players.find((row) => row.teamId === "BUF" && row.position === "WR" && row.status === "active");
  const profile = session.getPlayerProfile(starter.id);
  assert.ok(profile.comparables.length >= 1 && profile.comparables.length <= 3);
  for (const row of profile.comparables) {
    const other = session.league.players.find((candidate) => candidate.id === row.id);
    assert.equal(other.position, "WR");
    assert.notEqual(other.id, starter.id);
    assert.equal(row.overall, other.overall);
  }
  session.prepareDraft();
  const prospect = session.league.pendingDraft.available[0];
  assert.deepEqual(session.getPlayerProfile(prospect.id).comparables, []);
});
