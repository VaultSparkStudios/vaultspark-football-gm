import assert from "node:assert/strict";
import { test } from "node:test";
import { createSession } from "../src/runtime/bootstrap.js";
import { runDeadlinePractice } from "../src/runtime/deadlinePractice.js";
import { createLocalApiRuntime } from "../src/app/api/localApiRuntime.js";

test("deadline choices use real trade terms and seeded results in separate leagues", () => {
  const create = options => createSession(options);
  const { briefing } = runDeadlinePractice(create);
  assert.ok(briefing.capBefore > briefing.capWithOffer);
  assert.equal(briefing.rounds.buy, 2);

  const buy = runDeadlinePractice(create, "buy").receipt;
  const counter = runDeadlinePractice(create, "counter").receipt;
  const hold = runDeadlinePractice(create, "hold").receipt;
  assert.equal(buy.dealStatus, "accepted");
  assert.equal(buy.capAfterDecision, briefing.capWithOffer);
  assert.equal(buy.pick.owner, briefing.rival);
  assert.equal(buy.criteriaVersion, briefing.criteriaVersion);
  assert.deepEqual(buy.objectives, {
    addedDefender: true, wonGame: buy.game.score > buy.game.opponentScore,
    keptSecondRoundPick: false, keptCapRoom: false
  });
  assert.equal(counter.dealStatus, "rejected");
  assert.equal(counter.pick.owner, briefing.team);
  assert.equal(hold.capAfterDecision, briefing.capBefore);
  assert.deepEqual(hold.objectives, {
    addedDefender: false, wonGame: hold.game.score > hold.game.opponentScore,
    keptSecondRoundPick: true, keptCapRoom: true
  });
  assert.deepEqual(hold.game, counter.game);
  assert.deepEqual(runDeadlinePractice(options => createSession(options), "buy").receipt, buy);
  assert.equal(runDeadlinePractice(create, "force-trade").ok, false);
});

test("practice requests leave the browser runtime's open league and its telemetry untouched", async () => {
  const values = new Map();
  const storage = {
    get length() { return values.size; },
    key: index => [...values.keys()][index] || null,
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key)
  };
  const runtime = createLocalApiRuntime({ storage });
  await runtime.request("/api/state");
  const snapshot = async () => structuredClone((await runtime.request("/api/snapshot/export")).payload.snapshot);
  const before = await snapshot();
  assert.equal((await runtime.request("/api/deadline-practice")).ok, true);
  assert.equal((await runtime.request("/api/deadline-practice", { method: "POST", body: { choice: "hold" } })).ok, true);
  const after = await snapshot();
  assert.equal(after.league.observability.timings["api:/api/deadline-practice"], undefined);
  assert.equal(after.league.observability.counters["api-request"], before.league.observability.counters["api-request"] + 1);
  delete before.league.observability;
  delete after.league.observability;
  assert.deepEqual(after, before);
});
