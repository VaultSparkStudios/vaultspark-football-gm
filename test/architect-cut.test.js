import assert from "node:assert/strict";
import test from "node:test";

import { buildArchitectCut } from "../public/lib/architectCut.js";
import { createSession, createSessionFromSnapshot } from "../src/runtime/bootstrap.js";
import { appendArchitectLedger } from "../src/runtime/architectLedger.js";

const ledger = [{
  id: "architect-BUF-2027-7", teamId: "BUF", year: 2027, week: 7,
  intent: {
    tactic: { id: "attack", label: "Attack the edges", intent: "Stress the perimeter" },
    gmDecision: { id: "deadline", label: "Buy now", summary: "Spend a future pick" }
  },
  outcome: { result: "win", score: "27-20", observed: "Explosive runs rose", aligned: true },
  nextAdaptation: "Keep the edge package.",
  disclaimer: "No causal claim."
}];

test("Architect's Cut joins four decision sources and ranks three bounded turning points", () => {
  const cut = buildArchitectCut({
    seasonYear: 2027,
    teamId: "BUF",
    architectLedger: ledger,
    transactions: [{
      id: "TX-1", seq: 1, type: "trade", year: 2027, week: 8, teamA: "BUF", teamB: "NYJ",
      details: { fromA: [{ player: "Veteran" }], fromB: [{ player: "Rookie" }], picksFromB: [{ year: 2028, round: 2 }] }
    }],
    draftHistory: [{ year: 2027, selections: [{ pick: 18, round: 1, teamId: "BUF", playerId: "p1", player: "A. Corner", pos: "DB", overall: 76, potential: 91, userSelected: true }] }]
  });
  assert.equal(cut.status, "complete");
  assert.equal(cut.turningPoints.length, 3);
  assert.deepEqual(cut.sources, { weeklyPlans: 1, gmChoices: 2, trades: 1, draftCalls: 1 });
  assert.ok(cut.turningPoints.every((point) => point.causalStatus === "non-causal"));
  assert.match(cut.disclaimer, /not a causal model/);
});

test("missing intent and sources remain explicit rather than receiving invented grades", () => {
  const cut = buildArchitectCut({
    seasonYear: 2027,
    teamId: "BUF",
    transactions: [{ id: "TX-2", type: "trade", year: 2027, teamA: "BUF", teamB: "MIA", details: {} }]
  });
  assert.equal(cut.status, "partial");
  assert.ok(cut.missingSources.includes("weeklyPlans"));
  assert.equal(cut.turningPoints[0].evidenceState, "incomplete");
  assert.match(cut.turningPoints[0].declaredIntent, /no pre-trade intent was noted/i);
});

test("empty seasons produce an honest incomplete cut", () => {
  const cut = buildArchitectCut({ seasonYear: 2027, teamId: "BUF" });
  assert.equal(cut.status, "incomplete");
  assert.deepEqual(cut.turningPoints, []);
});

test("completed draft receipts archive, filter to the controlled team, and survive snapshot restore", () => {
  const session = createSession({ seed: 7304, startYear: 2026, controlledTeamId: "BUF" });
  session.league.pendingDraft = {
    year: 2027,
    completed: true,
    selections: [
      { pick: 12, round: 1, teamId: "BUF", playerId: "rookie-buf", player: "B. Future", pos: "WR", overall: 75, potential: 90, userSelected: true },
      { pick: 13, round: 1, teamId: "MIA", originalTeamId: "BUF", acquired: true, playerId: "rookie-mia", player: "M. Rival", pos: "EDGE", overall: 74, potential: 88, userSelected: false }
    ]
  };

  session.prepareDraft();
  assert.equal(session.league.draftHistory.length, 1);
  assert.equal(session.league.draftHistory[0].selections.length, 2);

  const dashboard = session.getDashboardState();
  assert.equal(dashboard.draftHistory.length, 1);
  assert.deepEqual(dashboard.draftHistory[0].selections.map((selection) => selection.teamId), ["BUF"]);

  const restored = createSessionFromSnapshot(session.toSnapshot());
  assert.equal(restored.getDashboardState().draftHistory[0].selections[0].player, "B. Future");
  const transactions = [{ type: "trade", year: 2026, teamA: "BUF", teamB: "MIA",
    details: { picksFromA: [{ id: "PICK-2027-BUF-R1", year: 2027, round: 1 }] } }];
  const pickOutcomes = restored.getTradedPickOutcomes(transactions);
  assert.equal(pickOutcomes[0].playerId, "rookie-mia");
  const rivalName = restored.getTeamById("MIA").name;
  const cut = buildArchitectCut({ seasonYear: 2026, teamId: "BUF", transactions, pickOutcomes });
  assert.ok(cut.turningPoints[0].observedEvidence.includes(`${rivalName} used pick 13 in 2027 on M. Rival`));
  const draftTrades = [{ type: "draft-trade", year: 2027, teamA: "BUF", teamB: "MIA",
    details: { livePick: { id: "PICK-2027-BUF-R1", year: 2027, round: 1 }, picksToControlledTeam: [] } }];
  const draftCut = buildArchitectCut({ seasonYear: 2027, teamId: "BUF", transactions: draftTrades,
    pickOutcomes: restored.getTradedPickOutcomes(draftTrades) });
  assert.ok(draftCut.turningPoints[0].observedEvidence.includes(`${rivalName} used pick 13 in 2027 on M. Rival`));
});

test("a traded pick remains traceable after its detailed draft ages out", () => {
  const session = createSession({ seed: 7304, startYear: 2051, controlledTeamId: "BUF" });
  session.league.draftHistory = Array.from({ length: 12 }, (_, index) => ({
    year: 2051 - index,
    selections: [{ originalTeamId: "BUF", round: 1, pick: 7, teamId: "MIA", teamName: "Historic Club", playerId: `prospect-${index}`,
      player: `Prospect ${index}`, pos: "OT", overall: 80, potential: 90, userSelected: true }]
  }));
  session.league.pendingDraft = { year: 2052, completed: true, selections: [{ teamId: "BUF" }] };
  session.prepareDraft();
  assert.equal(session.league.draftHistory.length, 12);
  assert.equal(session.league.draftHistory.some(draft => draft.year === 2040), false);
  const stored = session.league.archivedDraftPicks.find(draft => draft.year === 2040);
  assert.ok(stored);
  assert.equal(Object.hasOwn(stored.selections[0], "overall"), false);
  const restored = createSessionFromSnapshot(JSON.parse(JSON.stringify(session.toSnapshot())));
  const [outcome] = restored.getTradedPickOutcomes([{ type: "trade", details: { picksFromA: [{ id: "PICK-2040-BUF-R1" }] } }]);
  assert.deepEqual(outcome, { pickId: "PICK-2040-BUF-R1", year: 2040, pick: 7, teamId: "MIA", teamName: "Historic Club",
    playerId: "prospect-11", player: "Prospect 11", position: "OT" });

  restored.league.transactionLog = [
    { id: "original", type: "trade", teamA: "BUF", teamB: "MIA", year: 2039,
      details: { picksFromA: [{ id: outcome.pickId }] } },
    ...Array.from({ length: 530 }, (_, index) => ({ id: `new-${index}`, type: "trade", teamA: "BUF", teamB: "MIA", year: 2051 }))
  ];
  const oldVolume = restored.getDecisionArchiveData(2039);
  assert.deepEqual(oldVolume.years, [2051, 2039]);
  assert.deepEqual(oldVolume.transactions.map((entry) => entry.id), ["original"]);
  assert.deepEqual(oldVolume.pickOutcomes, [outcome]);
});

test("25 seasons of recorded decisions retain old declarations and club trades outside the recent windows", () => {
  const session = createSession({ seed: 7304, startYear: 2050, controlledTeamId: "BUF" });
  session.currentYear = 2026;
  const oldTrade = session.logTransaction({
    type: "trade", teamA: "BUF", teamB: "MIA",
    details: { picksFromA: [{ id: "PICK-2027-BUF-R1", year: 2027, round: 1 }] }
  });
  const cpuTrade = session.logTransaction({ type: "trade", teamA: "NYJ", teamB: "MIA" });
  session.league.archivedDraftPicks = [{ year: 2027, selections: [
    { originalTeamId: "BUF", round: 1, pick: 10, teamId: "MIA", playerId: "franchise-tackle", player: "Franchise Tackle", pos: "OT" }
  ] }];
  session.controlledTeamId = "MIA";
  for (let year = 2026; year <= 2050; year++) {
    session.currentYear = year;
    for (let week = 1; week <= 17; week++) {
      appendArchitectLedger(session, {
        teamId: "BUF", command: { ok: true, tactic: "run-heavy" },
        started: { year, week }, completed: { year, week: week + 1 },
        tacticalReceipt: { label: "Run-Heavy", result: "win", score: "20-17", observed: "Rush attempts rose.", aligned: true }
      });
    }
    for (let index = 0; index < 201; index++) session.logTransaction({ type: "sign", teamId: "MIA" });
  }
  session.controlledTeamId = "BUF";
  assert.equal(session.league.architectLedger.length, 40);
  assert.equal(session.league.transactionLog.length, 5000);
  assert.equal(session.league.transactionLog.some((entry) => entry.id === oldTrade.id), false);
  assert.ok(Buffer.byteLength(JSON.stringify(session.league.archivedDecisions)) < 220_000);
  const restored = createSessionFromSnapshot(JSON.parse(JSON.stringify(session.toSnapshot())));
  const volume = restored.getDecisionArchiveData(2026);
  assert.equal(volume.years.length, 25);
  assert.equal(volume.architectLedger.length, 17);
  assert.equal(volume.architectLedger[0].outcome.observed, "Rush attempts rose.");
  assert.ok(volume.architectLedger.every((entry) => !Object.hasOwn(entry, "execution")));
  assert.deepEqual(volume.transactions.map((entry) => entry.id), [oldTrade.id]);
  assert.equal(volume.pickOutcomes[0].playerId, "franchise-tackle");
  restored.controlledTeamId = "MIA";
  assert.equal(restored.getDecisionArchiveData(2026).transactions.some((entry) => entry.id === cpuTrade.id), false);
});
