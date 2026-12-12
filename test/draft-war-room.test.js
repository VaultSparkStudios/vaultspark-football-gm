import test from "node:test";
import assert from "node:assert/strict";
import { buildDraftPressureModel } from "../public/lib/tabDraft.js";
import { getProspectNarrative } from "../public/lib/prospectNarratives.js";

test("draft pressure model highlights user on-clock target", () => {
  const model = buildDraftPressureModel({
    controlledTeamId: "BUF",
    scoutingBoard: ["p2"],
    rosterNeeds: [{ position: "WR", delta: -2 }],
    draft: {
      // S67: `order` carries one entry per selection, so the team on the clock
      // is `order[currentPick - 1]`. This fixture previously paired a two-entry
      // order with pick 33 and relied on the `% 32` wrap that made pick
      // ownership unreadable.
      currentPick: 1,
      totalPicks: 224,
      order: ["BUF", "MIA"],
      available: [
        { id: "p1", name: "Safe Guard", position: "OL", scouting: { rank: 12, projectedRound: 2 } },
        { id: "p2", name: "Field Tilt", position: "WR", scouting: { rank: 20, projectedRound: 3 } }
      ]
    }
  });

  assert.equal(model.status, "You are on the clock");
  assert.equal(model.isUserPick, true);
  assert.equal(model.tone, "danger");
  assert.equal(model.targets[0].player, "Field Tilt");
  assert.equal(model.targets[0].stealRisk, "critical");
  assert.ok(model.chips.includes("Steal risk critical"));
  assert.ok(model.insight.includes("pressure target"));
  assert.match(model.targets[0].story, /staff's pressure read/);
  assert.equal(model.targets[0].pressureTrait, getProspectNarrative({ id: "p2", name: "Field Tilt", position: "WR" }).pressureTrait);
});

test("draft pressure model is useful before a draft exists", () => {
  const model = buildDraftPressureModel();
  assert.equal(model.status, "No active draft");
  assert.equal(model.isUserPick, false);
  assert.equal(model.targets.length, 0);
  assert.ok(model.chips.includes("Prepare board"));
});

test("draft pressure model can tell the room to wait on a low-risk target", () => {
  const model = buildDraftPressureModel({
    controlledTeamId: "BUF",
    scoutingBoard: Array.from({ length: 20 }, (_, index) => (index === 17 ? "p2" : `board-${index}`)),
    rosterNeeds: [{ position: "WR", delta: 1 }],
    draft: {
      currentPick: 1,
      totalPicks: 224,
      order: ["MIA", "NYJ", "NE", "KC", "DAL", "PHI", "BUF"],
      available: [
        { id: "p2", name: "Long Wait", position: "WR", scouting: { rank: 44, projectedRound: 4 } }
      ]
    }
  });

  assert.equal(model.status, "6 picks until your room");
  assert.equal(model.isUserPick, false);
  assert.equal(model.targets[0].stealRisk, "low");
  assert.ok(model.targets[0].urgency < 6);
});

test("prospect narratives include deterministic backstory pressure", () => {
  const first = getProspectNarrative({ id: "p-backstory", name: "Ridge Runner", position: "LB", confidence: 80 });
  const second = getProspectNarrative({ id: "p-backstory", name: "Ridge Runner", position: "LB", confidence: 80 });

  assert.equal(first.backstory, second.backstory);
  assert.match(first.backstory, /staff's pressure read/);
  assert.ok(first.provingGround.length > 10);
  assert.ok(first.pressureTrait.length > 4);
  assert.match(first.line, /Staff flag:/);
});

test("war room targets carry the prospect's draft-day measurables (S133)", () => {
  const model = buildDraftPressureModel({
    draft: { currentPick: 1, totalPicks: 224, order: ["BUF"], slots: [{ round: 1 }], available: [
      { id: "p1", name: "Long Corner", position: "DB", scouting: { rank: 1, projectedRound: 1 }, workout: { forty: 4.38, vertical: 39 }, measurements: { wingspanInches: 79.25 } }
    ] },
    controlledTeamId: "BUF"
  });
  assert.equal(model.targets[0].measurables, "4.38 forty · 79.3″ wingspan · 39.0″ vertical");
});
