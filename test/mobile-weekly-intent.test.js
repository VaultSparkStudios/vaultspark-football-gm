import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { buildMobileDecisionDeck, mobilePhaseContext } from "../public/lib/mobileLoop.js";

test("the deck uses phase evidence instead of a regular game carried into the offseason", () => {
  const oldSchedule = { games: [{ homeTeamId: "BUF", awayTeamId: "MIA" }] };
  const offseason = mobilePhaseContext({ phase: "offseason", offseasonPipeline: { stage: "draft" },
    controlledTeamId: "BUF", currentWeekSchedule: oldSchedule });
  assert.deepEqual(offseason, { label: "Offseason", value: "Draft" });
  const postseason = mobilePhaseContext({ phase: "postseason", controlledTeamId: "BUF", currentWeekSchedule: oldSchedule,
    postseasonProgress: { nextGame: { homeTeamId: "BUF", awayTeamId: "KC" } } });
  assert.deepEqual(postseason, { label: "Playoff game", value: "BUF vs KC" });
});

test("mobile GM selection is staged visibly before the weekly command", () => {
  const decision = {
    id: "trade-deadline",
    label: "Deadline posture",
    prompt: "Choose the franchise posture.",
    options: [
      { id: "buy", label: "Buy", effect: "Add talent" },
      { id: "hold", label: "Hold", effect: "Stay the course" }
    ]
  };
  const deck = buildMobileDecisionDeck({
    dashboard: { phase: "regular-season", currentWeek: 9, controlledTeamId: "BUF" },
    pendingDecision: decision,
    pendingChoice: { decisionId: decision.id, choiceId: "hold" }
  });
  assert.equal(deck[0].selectedChoiceId, "hold");
  assert.equal(deck[0].kicker, "Weekly plan staged");
  assert.match(deck[0].detail, /Commit Plan & Advance/);
});

test("selecting a mobile GM choice cannot mutate or advance the league", () => {
  const source = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
  const start = source.indexOf("async function submitMobileGmDecisionChoice");
  const end = source.indexOf("async function collectWeeklyCommandIntent");
  const stageBlock = start >= 0 && end > start ? source.slice(start, end) : "";
  assert.match(stageBlock, /state\.mobilePendingDecisionChoice = \{ \.\.\.choice \}/);
  assert.doesNotMatch(stageBlock, /api\(/);
  assert.match(stageBlock, /GM choice staged/);
});

test("desktop and mobile converge on one weekly command coordinator", () => {
  const source = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
  const composer = readFileSync(new URL("../public/lib/weeklyPlanComposer.js", import.meta.url), "utf8");
  assert.match(source, /async function advanceOneWeek\(\{ gmDecisionChoice = null \} = \{\}\)/);
  assert.match(source, /composeWeeklyPlan/);
  assert.match(source, /proposedChoice = gmDecisionChoice \|\| state\.mobilePendingDecisionChoice/);
  assert.match(source, /presetDecisionChoice = matchingGmDecisionOption\(state\.dashboard\?\.gmDecisionQueue/);
  assert.match(composer, /body\.weeklyTacticOverride = tacticId/);
  assert.match(composer, /body\.gmDecisionChoice = decisionChoice/);
  assert.match(source, /\(\) => advanceOneWeek\(\)/);
  assert.match(source, /advanceOneWeek\(\{ gmDecisionChoice: state\.mobilePendingDecisionChoice \}\)/);
});
