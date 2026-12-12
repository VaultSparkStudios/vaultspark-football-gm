import assert from "node:assert/strict";
import test from "node:test";
import { formatTransactionDetails } from "../public/lib/transactionLog.js";

test("opening contract history shows the same choices players made during setup", () => {
  assert.equal(formatTransactionDetails({ type: "opening-contract", details: {
    identity: "balanced", pressure: "balanced-mandate", firstCall: "wait-more-info"
  } }), "Balanced Attack · Measured Progress · Request More Scouting");
  assert.equal(formatTransactionDetails({ type: "opening-contract", details: { firstCall: "ignore" } }), "Pass on This Prospect");
  assert.equal(formatTransactionDetails({ type: "opening-contract", details: {} }), "Opening choices recorded");
});

test("pick-only trades show the assets sent by each club", () => {
  assert.equal(formatTransactionDetails({ type: "trade", teamA: "BUF", teamB: "MIA", details: {
    fromA: [], fromB: [], picksFromA: [{ year: 2028, round: 4, id: "internal-a" }],
    picksFromB: [{ year: 2029, round: 3, id: "internal-b" }]
  } }), "BUF sent 2028 Round 4 · MIA sent 2029 Round 3");
});

test("live draft trades show the slot and incoming capital without internal metadata", () => {
  assert.equal(formatTransactionDetails({ type: "draft-trade", teamA: "BUF", teamB: "MIA", details: {
    fingerprint: "internal", livePick: { overall: 18 }, picksToControlledTeam: [{ year: 2028, round: 1 }]
  } }), "BUF sent pick No. 18 to MIA for 2028 Round 1");
});

test("historic contract terms remain readable and unknown details stay in saved data", () => {
  assert.match(formatTransactionDetails({ type: "re-sign", details: { years: 3, capHit: 5_000_000 } }), /^3y/);
  assert.equal(formatTransactionDetails({ type: "legacy-event", details: { internalId: "internal" } }), "Summary unavailable");
});
