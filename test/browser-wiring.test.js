import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { resolveTabKeyboardIndex } from "../public/lib/tabKeyboardNavigation.js";
import { readServerSource } from "../scripts/lib/server-source.mjs";

const read = (path) => fs.readFileSync(new URL(path, import.meta.url), "utf8");

test("primary tab navigation resolves orientation-correct roving keyboard targets", () => {
  assert.equal(resolveTabKeyboardIndex({ key: "ArrowDown", currentIndex: 0, count: 14, orientation: "vertical" }), 1);
  assert.equal(resolveTabKeyboardIndex({ key: "ArrowUp", currentIndex: 0, count: 14, orientation: "vertical" }), 13);
  assert.equal(resolveTabKeyboardIndex({ key: "ArrowRight", currentIndex: 0, count: 14, orientation: "vertical" }), null);
  assert.equal(resolveTabKeyboardIndex({ key: "ArrowRight", currentIndex: 13, count: 14, orientation: "horizontal" }), 0);
  assert.equal(resolveTabKeyboardIndex({ key: "Home", currentIndex: 8, count: 14 }), 0);
  assert.equal(resolveTabKeyboardIndex({ key: "End", currentIndex: 2, count: 14 }), 13);
  assert.equal(resolveTabKeyboardIndex({ key: "Enter", currentIndex: 2, count: 14 }), null);
});

test("mobile drawer dismissal restores focus before making the drawer inert", () => {
  const source = read("../public/lib/mobileNavigation.js");
  const focusCapture = source.indexOf("const focusWasInDrawer = sideMenu?.contains(document.activeElement)");
  const focusRestore = source.indexOf("if (restoreFocus || focusWasInDrawer) toggle.focus()", focusCapture);
  const inertWrite = source.indexOf('sideMenu.setAttribute("inert", "")', focusRestore);
  assert.ok(focusCapture >= 0);
  assert.ok(focusRestore > focusCapture);
  assert.ok(inertWrite > focusRestore, "focus must leave the drawer before inert is applied");
});

test("app shell wires share-card and newsletter through the lazy export island", () => {
  const appSource = read("../public/app.js");
  const gameSource = read("../public/game.html");
  const islandSource = read("../public/lib/uiIslands.js");

  assert.equal(appSource.includes('from "./lib/franchiseNewsletter.js"'), false);
  assert.equal(appSource.includes('from "./lib/leagueStoryExport.js"'), false);
  assert.ok(islandSource.includes('import("./franchiseNewsletter.js")'));
  assert.ok(islandSource.includes('import("./leagueStoryExport.js")'));
  // The share buttons moved to the GM Profile tab, and their handlers moved
  // with them into its on-demand module. The guarded intent is unchanged: the
  // export code is reached through the lazy export island, never imported at boot.
  const profileSource = read("../public/lib/gmProfile.js");
  assert.equal(profileSource.includes('from "./franchiseNewsletter.js"'), false);
  assert.equal(profileSource.includes('from "./leagueStoryExport.js"'), false);
  assert.ok(profileSource.includes("leagueStoryCardBtn"));
  assert.ok(profileSource.includes('await loadUiIsland("exports")'));
  assert.ok(profileSource.includes("exportsIsland.story.downloadLeagueStory(story)"));
  assert.ok(gameSource.includes('id="leagueStoryCardBtn"'));
  assert.ok(profileSource.includes("exportsIsland.newsletter.generateFranchiseNewsletter(state)"));
  const contractLoad = appSource.indexOf("await loadContractsTeam();");
  assert.ok(contractLoad >= 0);
  assert.ok(appSource.indexOf("renderCapCasualtyPanel();", contractLoad) > contractLoad);
  assert.equal(appSource.includes("await loadContracts();"), false);
});
test("news ticker renderer targets the actual game markup", () => {
  const overviewSource = read("../public/lib/tabOverview.js");
  const gameHtml = read("../public/game.html");

  assert.match(gameHtml, /id="newsTickerContent"/);
  assert.match(overviewSource, /getElementById\("newsTickerContent"\)/);
  assert.doesNotMatch(overviewSource, /news-ticker-track/);
});

test("commissioner browser wiring uses local runtime payload contract", () => {
  const appSource = read("../public/app.js");
  const settingsSource = read("../public/lib/tabSettings.js");

  assert.match(appSource, /commissionerId/);
  assert.match(appSource, /controlledTeamId/);
  assert.match(appSource, /body: \{ userId, displayName: userId, controlledTeamId \}/);
  assert.doesNotMatch(appSource, /body: \{ lobbyId, gmId, displayName: gmId, teamId: gmId \}/);
  assert.match(settingsSource, /lobby\.leagueId/);
  assert.match(settingsSource, /lobby\.gateStatus/);
  assert.match(settingsSource, /p\.status === "ready"/);
});
test("advance-week browser wiring sends selected GM decision choice", () => {
  const appSource = read("../public/app.js");
  const engagementSource = read("../public/lib/engagementFeatures.js");
  const composerSource = read("../public/lib/weeklyPlanComposer.js");
  const gameFlowSource = read("../public/lib/gameFlow.js");

  assert.match(engagementSource, /decisionId: active\.id/);
  assert.match(engagementSource, /choiceId: choice/);
  assert.match(engagementSource, /occurrenceKey: active\.occurrenceKey/);
  assert.match(appSource, /collectDecision: checkAndShowGmDecision/);
  assert.match(appSource, /proposedChoice = gmDecisionChoice \|\| state\.mobilePendingDecisionChoice/);
  assert.match(appSource, /presetDecisionChoice = matchingGmDecisionOption\(state\.dashboard\?\.gmDecisionQueue\?\.\[0\], proposedChoice\) \? proposedChoice : null/);
  assert.match(appSource, /return composeWeeklyPlan\(\{[^}]*\bpresetDecisionChoice,/);
  assert.match(composerSource, /if \(decision\?\.status === "deferred"\)/);
  assert.match(composerSource, /body\.gmDecisionChoice = decisionChoice/);
  assert.match(appSource, /response\.gmDecision\?\.applied/);
  assert.match(appSource, /key: "franchise-simulation"/);
  assert.match(appSource, /controls: \["advanceWeekBtn", "advance4WeeksBtn", "advanceSeasonBtn", "resumeSimBtn"\]/);
  assert.match(appSource, /standingTacticFromDashboard/);
  assert.match(appSource, /standingReinforcementEvidence/);
  assert.match(gameFlowSource, /options\.initialChoice/);
});

test("Rehab Command Center is visible, actionable, and routed through both runtimes", () => {
  const appSource = read("../public/app.js");
  const overviewSource = read("../public/lib/tabOverview.js");
  const gameHtml = read("../public/game.html");
  const localRuntime = read("../src/app/api/localApiRuntime.js");
  const serverRuntime = readServerSource();

  assert.match(gameHtml, /id="rehabCommandCenter"/);
  assert.match(overviewSource, /export function renderRehabCommandCenter/);
  assert.match(overviewSource, /Medical Strategy · Modeled, not clinical/);
  assert.match(appSource, /api\("\/api\/injuries\/rehab-plan"/);
  assert.match(localRuntime, /pathname === "\/api\/injuries\/rehab-plan"/);
  assert.match(serverRuntime, /url\.pathname === "\/api\/injuries\/rehab-plan"/);
});
test("first-run tutorial modal uses the shared focus trap", () => {
  const tutorialSource = read("../public/lib/tutorialCampaign.js");

  assert.match(tutorialSource, /import \{ closeModal, openModal \} from "\.\/modalManager\.js"/);
  assert.match(tutorialSource, /openModal\(overlay, \{ onClose: \(\) => dismissTutorial\(onSkip\) \}\)/);
  assert.match(tutorialSource, /markTutorialSeen\(scope, storage, "deferred"\);/, "dismiss records deferral, not completion");
  assert.match(tutorialSource, /getTutorialState\(scope, storage\) !== "done"/, "completed contracts are never downgraded");
  assert.match(tutorialSource, /await onComplete\?\.[\s\S]*markTutorialSeen\(scope, storage\);[\s\S]*dismissTutorial\(\);/);
});
test("first-run tutorial styles are injected before mounting onboarding", () => {
  const appSource = read("../public/app.js");

  assert.match(appSource, /import\("\.\/lib\/tutorialCampaign\.js"\)/);
  assert.match(appSource, /import\("\.\/lib\/betaFeedback\.js"\)/);
  assert.match(appSource, /injectTutorialStyles\(\);[\s\S]*?launchOpeningContract\(\{ auto: true \}\)/);
  assert.match(appSource, /function launchOpeningContract\(\{ auto \}\) \{\s*const dashboard = state\.dashboard;/);
  assert.match(appSource, /mountTutorial\(\{\s*scope: dashboard,\s*completed: Boolean\(dashboard\?\.startScenarioReceipt\)/);
});

test("Return Digest exposes one exact source-derived Season continuation", () => {
  const appSource = read("../public/app.js");
  const digestSource = read("../public/lib/returnDigest.js");
  const navigationSource = read("../public/lib/exactSurfaceNavigation.js");
  assert.match(digestSource, /data-action="continue-chapter"/);
  assert.match(digestSource, /onContinueChapter\?\.\(chapterAction\)/);
  assert.match(appSource, /onContinueChapter: continueSeasonChapter/);
  assert.match(appSource, /return navigateToExactSurface\(action/);
  assert.match(navigationSource, /await Promise\.resolve\(activateTab\(targetTab\)\)/);
  assert.match(navigationSource, /documentRef\?\.getElementById\?\.\(targetId\)/);
  assert.match(appSource, /the exact .* panel is unavailable/);
});
test("game flow modals use the shared focus trap", () => {
  const gameFlowSource = read("../public/lib/gameFlow.js");
  const engagementSource = read("../public/lib/engagementFeatures.js");
  // S86 [audit #2] — the draft pick reveal modal moved to its own lazily
  // imported module (draftPickReveal.js) to restore draft-island headroom. The
  // assertion follows the modal to its new owner; the guarded intent — draft
  // modals go through the shared focus trap — is unchanged.
  const draftSource = read("../public/lib/draftPickReveal.js");
  const settingsSource = read("../public/lib/tabSettings.js");
  const contractsSource = read("../public/lib/tabContracts.js");
  const appSource = read("../public/app.js");

  assert.match(gameFlowSource, /import \{ closeModal, openModal \} from "\.\/modalManager\.js"/);
  assert.match(gameFlowSource, /openModal\(modal, \{ onClose: closeSeasonReviewModal \}\)/);
  assert.match(gameFlowSource, /openModal\(modal, \{ onClose: \(\) => finish\(null\) \}\)/);
  assert.match(appSource, /closeSeasonReviewModal/);

  assert.match(engagementSource, /import \{ closeModal, openModal \} from "\.\/modalManager\.js"/);
  assert.match(engagementSource, /openModal\(drawer, \{ onClose: closeInbox \}\)/);
  assert.match(engagementSource, /openModal\(modal, \{ onClose: closeFranchiseMomentModal \}\)/);
  assert.match(engagementSource, /openModal\(modal, \{ onClose: dismissGmDecision \}\)/);

  assert.match(draftSource, /import \{ closeModal, openModal \} from "\.\/modalManager\.js"/);
  assert.match(draftSource, /openModal\(modal, \{/);
  assert.match(settingsSource, /openModal\(modal, \{ onClose: closeShortcutsModal \}\)/);
  assert.match(contractsSource, /openModal\(modal, \{ onClose: closeAgentModal \}\)/);
});

test("game modal markup exposes dialog semantics", () => {
  const gameHtml = read("../public/game.html");

  assert.match(gameHtml, /id="seasonReviewModal" hidden role="dialog" aria-modal="true"/);
  assert.match(gameHtml, /id="halftimeAdjustModal" hidden role="dialog" aria-modal="true" aria-labelledby="halftimeAdjustTitle"/);
  assert.match(gameHtml, /id="halftimeAdjustTitle">Pre-Game Tactical Brief/);
  assert.match(gameHtml, /id="draftPickRevealModal" hidden role="dialog" aria-modal="true"/);
  assert.match(gameHtml, /id="franchiseMomentModal" hidden role="dialog" aria-modal="true"/);
  assert.match(gameHtml, /id="playerModal"[^>]*role="dialog" aria-modal="true" aria-labelledby="playerModalTitle"/);
  assert.match(gameHtml, /id="boxScoreModal"[^>]*role="dialog" aria-modal="true" aria-labelledby="boxScoreModalTitle"/);
  assert.match(gameHtml, /id="guideModal"[^>]*role="dialog" aria-modal="true" aria-labelledby="guideModalTitle"/);
  assert.match(gameHtml, /id="commandPalette"[^>]*role="dialog" aria-modal="true" aria-labelledby="commandPaletteTitle"/);
  assert.match(gameHtml, /id="simWatchOverlay" hidden role="dialog" aria-modal="true"/);
});

test("tactical brief is an explicit keyboard-operable single-choice contract", () => {
  const gameHtml = read("../public/game.html");
  const gameFlowSource = read("../public/lib/gameFlow.js");

  assert.match(gameHtml, /class="tactic-options-grid" role="radiogroup" aria-labelledby="halftimeAdjustTitle"/);
  assert.equal((gameHtml.match(/class="tactic-option" type="button" role="radio" aria-checked="false"/g) || []).length, 4);
  assert.match(gameHtml, /class="tactic-confirm-btn btn-primary" disabled/);
  assert.match(gameFlowSource, /candidate\.setAttribute\("aria-checked", selected \? "true" : "false"\)/);
  assert.match(gameFlowSource, /candidate\.tabIndex = selected \? 0 : -1/);
  assert.match(gameFlowSource, /\["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End"\]/);
  assert.match(gameFlowSource, /if \(!choice\) return;\s*finish\(choice\);/);
  assert.match(gameFlowSource, /skipBtn\.onclick = \(\) => finish\(null\)/);
});

test("blocking analysis overlays share modal lifecycle and suppress document shortcuts", () => {
  const appSource = read("../public/app.js");
  const simWatchSource = read("../public/lib/simWatchDirector.js");

  assert.match(appSource, /import \{ closeModal, hasOpenModal, isModalOpen, openModal \} from "\.\/lib\/modalManager\.js"/);
  assert.match(appSource, /function openManagedModal\(modalId, onClose\)/);
  assert.match(appSource, /openManagedModal\("playerModal", closePlayerModal\)/);
  assert.match(appSource, /openManagedModal\("boxScoreModal", closeBoxScoreModal\)/);
  assert.match(appSource, /openManagedModal\("guideModal", closeGuideModal\)/);
  assert.match(appSource, /openManagedModal\("commandPalette", closeCommandPalette\)/);
  assert.match(appSource, /document\.addEventListener\("keydown", \(event\) => \{[\s\S]*?if \(hasOpenModal\(\)\) return;[\s\S]*?advanceWeekBtn/s);
  assert.match(simWatchSource, /openModal\(overlay, \{ onClose: closeSimWatch \}\)/);
  assert.match(simWatchSource, /overlay\.hidden = true;\s*closeModal\(overlay\);/);
});
