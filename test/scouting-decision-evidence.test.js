import assert from "node:assert/strict";
import test from "node:test";
import { createSession, createSessionFromSnapshot } from "../src/runtime/bootstrap.js";
import { lastFiledScoutingReport, nextScoutingVisit, scoutingGrades } from "../public/lib/scoutingEvidence.js";

test("a scouting disagreement exists only when both grades were recorded", () => {
  assert.deepEqual(scoutingGrades(76, null), { publicOverall: 76, clubOverall: null, difference: null });
  assert.deepEqual(scoutingGrades(76, 71), { publicOverall: 76, clubOverall: 71, difference: -5 });
  assert.equal(scoutingGrades(76, 76).difference, 0);
  assert.equal(scoutingGrades(null, 76).difference, null);
});

test("the next visit uses the published threshold, funded amount and earned milestones", () => {
  const reportThresholds = { interview: 20, medical: 35 };
  assert.deepEqual(nextScoutingVisit({ pointsSpent: 6 }, { points: 8, reportThresholds }), {
    spend: 8, required: 14, milestone: "interview"
  });
  assert.deepEqual(nextScoutingVisit({ pointsSpent: 20, flags: { makeup: {} } }, { points: 30, reportThresholds }), {
    spend: 15, required: 15, milestone: "medical review"
  });
  assert.equal(nextScoutingVisit({ pointsSpent: 25 }, { points: 20, reportThresholds }).spend, 1);
  assert.equal(nextScoutingVisit({}, { points: 0, reportThresholds }).spend, 0);
});

test("the staffed grade and filed date survive a locked board, draft projection and reload", () => {
  const session = createSession({ seed: 81404, startYear: 2026, controlledTeamId: "BUF" });
  session.prepareDraft();
  const prospect = session.league.pendingDraft.available[0];
  const uninvestedDraft = session.getDraftState().available.find(row => row.id === prospect.id);
  assert.equal(uninvestedDraft.scouting.clubOverall, undefined);
  assert.equal(session.lockDraftBoard({ playerIds: [prospect.id] }).ok, true);
  const result = session.allocateScoutingPoints({ playerId: prospect.id, points: 20 });
  assert.ok(result.ok);
  const saved = createSessionFromSnapshot(structuredClone(session.toSnapshot()));
  const board = saved.getScoutingBoard();
  const scouted = board.prospects.find(row => row.playerId === prospect.id);
  const draft = saved.getDraftState().available.find(row => row.id === prospect.id);
  assert.equal(board.locked, true);
  assert.deepEqual(board.board, [prospect.id]);
  assert.equal(scouted.scoutedOverall, result.scoutedOverall);
  assert.equal(draft.scouting.clubOverall, result.scoutedOverall);
  assert.equal(draft.scouting.clubPointsSpent, 20);
  assert.equal(draft.scouting.scoutedOverall, uninvestedDraft.scouting.scoutedOverall);
  assert.deepEqual(lastFiledScoutingReport(board.weeklyReports, prospect.id), { year: 2026, week: 1 });
  assert.equal(lastFiledScoutingReport(board.weeklyReports, "different-prospect"), null);
  assert.equal(Object.hasOwn(draft, "overall"), false);
  assert.equal(Object.hasOwn(draft, "ratings"), false);
  assert.deepEqual(Object.keys(board.reportThresholds), ["interview", "medical"]);
});
