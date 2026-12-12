import test from "node:test";
import assert from "node:assert/strict";
import { buildCoGmBriefingPacket } from "../public/lib/coGmBriefing.js";
import {
  buildGmDecisionOccurrenceKey,
  generateGmDecisions,
  validatePendingGmDecision
} from "../src/engine/gmDecisionAuthority.js";

function dashboard(overrides = {}) {
  return {
    franchiseId: "fa-50001-BUF",
    startYear: 2026,
    currentYear: 2026,
    currentWeek: 10,
    phase: "regular-season",
    controlledTeamId: "BUF",
    controlledTeam: { id: "BUF", abbrev: "BUF" },
    settings: { tradeDeadlineWeek: 11 },
    latestStandings: [{ team: "BUF", wins: 6, losses: 4 }],
    cap: { salaryCap: 255_000_000, usedCap: 200_000_000, deadCap: 4_000_000, capSpace: 55_000_000 },
    injuryReport: [],
    ...overrides
  };
}

test("decision occurrence keys are scoped by franchise, year, team, and context", () => {
  const base = dashboard();
  const first = buildGmDecisionOccurrenceKey(base, "trade-deadline", "deadline-2026");
  const anotherYear = buildGmDecisionOccurrenceKey({ ...base, currentYear: 2027 }, "trade-deadline", "deadline-2027");
  const anotherFranchise = buildGmDecisionOccurrenceKey({ ...base, franchiseId: "fa-other-BUF" }, "trade-deadline", "deadline-2026");
  assert.notEqual(first, anotherYear);
  assert.notEqual(first, anotherFranchise);
});

test("severe controlled-team quarterback injury outranks deadline pressure", () => {
  const decisions = generateGmDecisions(dashboard({
    injuryReport: [{ playerId: "QB-1", name: "Starter QB", pos: "QB", teamId: "BUF", severity: "severe", weeksRemaining: 6 }]
  }));
  assert.equal(decisions[0].id, "qb-injury");
  assert.equal(decisions[1].id, "trade-deadline");
  assert.ok(decisions.every((decision) => decision.occurrenceKey));
  for (const decision of decisions) {
    for (const option of decision.options) {
      assert.ok(option.boundary?.timing, `${decision.id}/${option.id} names when it acts`);
      assert.ok(option.boundary?.successRule, `${decision.id}/${option.id} names the receipt rule`);
      assert.ok(option.boundary?.targetTab, `${decision.id}/${option.id} names the work surface`);
      assert.ok(option.boundary?.targetId, `${decision.id}/${option.id} names the exact surface`);
    }
  }
});

test("another team's quarterback injury cannot trigger controlled-team authority", () => {
  const decisions = generateGmDecisions(dashboard({
    injuryReport: [{ playerId: "QB-MIA", name: "Rival QB", pos: "QB", teamId: "MIA", severity: "severe", weeksRemaining: 8 }]
  }));
  assert.equal(decisions.some((decision) => decision.id === "qb-injury"), false);
});

test("a resolved occurrence does not reappear while a new year remains independent", () => {
  const first = generateGmDecisions(dashboard()).find((decision) => decision.id === "trade-deadline");
  assert.ok(first);
  assert.equal(generateGmDecisions(dashboard(), { ledger: [{ occurrenceKey: first.occurrenceKey }] }).some((decision) => decision.id === "trade-deadline"), false);
  assert.equal(generateGmDecisions(dashboard({ currentYear: 2027 }), { ledger: [{ occurrenceKey: first.occurrenceKey }] }).some((decision) => decision.id === "trade-deadline"), true);
});

test("deadline decisions use the configured window and the club's internal standings identity", () => {
  const state = dashboard({
    currentWeek: 8,
    settings: { tradeDeadlineWeek: 10 },
    controlledTeam: { id: "BUF", abbrev: "BP" },
    latestStandings: [{ team: "BP", wins: 2, losses: 6 }, { team: "BUF", wins: 4, losses: 3, ties: 1 }]
  });
  const findDeadline = (overrides) => generateGmDecisions({ ...state, ...overrides }).find(({ id }) => id === "trade-deadline");
  const decision = findDeadline();
  assert.match(decision.prompt, /end of Week 10.*Record: 4-3-1/);
  assert.equal(buildCoGmBriefingPacket({ dashboard: state, pendingDecision: decision }).authority.record, "4-3-1");
  assert.deepEqual(decision.options.map(({ boundary }) => boundary.deadline.week), [11, 11, 11]);
  assert.equal(findDeadline({ currentWeek: 7 }), undefined);
  assert.equal(findDeadline({ currentWeek: 11 }), undefined);
  assert.equal(findDeadline({ settings: {} }), undefined);
  assert.doesNotMatch(findDeadline({ latestStandings: [] }).prompt, /Record:/);
});

test("pending decision validation fails closed for missing, stale, and unknown choices", () => {
  const pending = generateGmDecisions(dashboard())[0];
  assert.equal(validatePendingGmDecision(pending).reasonCode, "ADVANCE_WEEK_GM_DECISION_REQUIRED");
  assert.equal(validatePendingGmDecision(pending, {
    decisionId: pending.id,
    occurrenceKey: "stale",
    choiceId: pending.options[0].id
  }).reasonCode, "ADVANCE_WEEK_GM_DECISION_STALE");
  assert.equal(validatePendingGmDecision(pending, {
    decisionId: pending.id,
    occurrenceKey: pending.occurrenceKey,
    choiceId: "invented"
  }).reasonCode, "ADVANCE_WEEK_UNKNOWN_GM_DECISION");
  assert.equal(validatePendingGmDecision(pending, {
    decisionId: pending.id,
    occurrenceKey: pending.occurrenceKey,
    choiceId: pending.options[0].id
  }).ok, true);
});
