import assert from "node:assert/strict";
import test from "node:test";
import { buildPositionEvaluation } from "../src/domain/positionEvaluation.js";
import { positionRatingKeys } from "../src/domain/ratings.js";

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
