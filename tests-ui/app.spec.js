import { test, expect } from "@playwright/test";
import { PLAYER_DEVELOPMENT_PROFILE } from "../src/domain/ratings.js";

function parseWeek(text) {
  const match = String(text || "").match(/W(\d+)/i);
  return match ? Number(match[1]) : null;
}

async function waitSetupReady(page) {
  await expect(page.locator("#setupStatus")).toContainText("Ready", { timeout: 20_000 });
}

async function capturePlayerControlState(page, state, selector) {
  await page.evaluate(() => localStorage.setItem('vsfgm_mobile_loop', '0'));
  for (const [size, width, height] of [['desktop',1440,1000],['mobile',390,844]]) {
    await page.setViewportSize({width,height});
    if (await page.locator('#mlFullViewBtn').isVisible()) await page.locator('#mlFullViewBtn').click();
    for (const theme of ['dark','light']) {
      await page.evaluate(async theme => (await import('./lib/themeCustomizer.js')).applyTheme(theme), theme);
      await page.locator(selector).scrollIntoViewIfNeeded();
      await page.screenshot({path:`output/playwright/s118-controls-${state}-${size}-${theme}.png`});
    }
  }
  await page.setViewportSize({width:1440,height:1000});
}

async function waitGameReady(page, timeout = 60_000) {
  await expect(page.locator("#statusChip")).toContainText("Ready", { timeout });
  const decline = page.locator("#firstDebriefDecline");
  if (await decline.isVisible({ timeout: 2_000 }).catch(() => false)) {
    await decline.click();
    await expect(page.locator("#firstDebriefPulse")).toHaveCount(0);
  }
}

async function dismissTutorialIfVisible(page) {
  const skip = page.locator("#tutSkipBtn");
  // Cold module hydration can mount onboarding after the shell first reports
  // Ready. Wait for that bounded mount instead of racing the modal and letting
  // its focus trap invalidate unrelated interaction journeys.
  if (await skip.isVisible({ timeout: 10_000 }).catch(() => false)) {
    await skip.click();
    await expect(page.locator(".tutorial-overlay")).toHaveCount(0);
  }
}

async function createLeagueFromSetup(page, { runtimeMode = null, seed = 20260306 } = {}) {
  await page.goto("/");
  await waitSetupReady(page);
  if (runtimeMode) {
    // S113: the runtime selector lives under the landing page's Advanced settings.
    await page.evaluate(() => document.querySelectorAll("details").forEach((element) => { element.open = true; }));
    await page.selectOption("#runtimeModeSelect", runtimeMode);
    await waitSetupReady(page);
    await expect(page.locator("#runtimeModeSelect")).toHaveValue(runtimeMode);
  }
  // S113: seed and runtime live under nested Advanced settings; open every section.
  await page.evaluate(() => document.querySelectorAll("details").forEach((element) => { element.open = true; }));
  await page.fill("#seedInput", String(seed));
  await expect(page.locator("#seedInput")).toHaveValue(String(seed));
  await page.selectOption("#teamSelect", "BUF");
  await page.click("#createLeagueBtn");
  await expect(page).toHaveURL(/\/game\.html$/, { timeout: 90_000 });
  await waitGameReady(page);
  await dismissTutorialIfVisible(page);
}

async function simulateSeasonsByApi(page, count) {
  return page.evaluate(async (seasonCount) => {
    const response = await fetch("/api/advance-season", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ count: seasonCount })
    });
    return response.json();
  }, count);
}

async function firstTableCell(page, selector, columnIndex = 1) {
  return (await page.locator(`${selector} tr:nth-child(2) td:nth-child(${columnIndex})`).textContent())?.trim();
}

async function findAcceptedOneForOneTrade(page, teamA, teamB) {
  return page.evaluate(async ({ teamAId, teamBId }) => {
    const [rosterAResponse, rosterBResponse] = await Promise.all([
      fetch(`/api/roster?team=${encodeURIComponent(teamAId)}`),
      fetch(`/api/roster?team=${encodeURIComponent(teamBId)}`)
    ]);
    const [rosterAResult, rosterBResult] = await Promise.all([rosterAResponse.json(), rosterBResponse.json()]);
    const rosterA = rosterAResult.roster || [];
    const rosterB = rosterBResult.roster || [];
    const candidates = [];

    for (const playerA of rosterA) {
      for (const playerB of rosterB) {
        candidates.push({
          playerA,
          playerB,
          proximity:
            Math.abs((playerA.overall || 0) - (playerB.overall || 0)) * 4 +
            Math.abs((playerA.potential || 0) - (playerB.potential || 0)) * 2 +
            Math.abs((playerA.age || 0) - (playerB.age || 0))
        });
      }
    }
    candidates.sort((left, right) => left.proximity - right.proximity);

    for (const { playerA, playerB } of candidates) {
      const response = await fetch("/api/trade/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teamA: teamAId,
          teamB: teamBId,
          teamAPlayerIds: [playerA.id],
          teamBPlayerIds: [playerB.id]
        })
      });
      const result = await response.json();
      if (result.ok) return { playerAId: playerA.id, playerBId: playerB.id };
    }

    throw new Error(`No accepted one-for-one trade found for ${teamAId} and ${teamBId}.`);
  }, { teamAId: teamA, teamBId: teamB });
}

test("create league, advance week, and open player modal", async ({ page }) => {
  await createLeagueFromSetup(page);
  // The schedule sits in the Desk's collapsed "The league" group and renders when it opens.
  await page.evaluate(() => { for (const group of document.querySelectorAll("details.desk-group")) group.open = true; });

  const teamOptions = await page.locator("#teamSelect option").evaluateAll((options) =>
    options
      .map((option) => option.textContent?.split(" - ")[0]?.trim())
      .filter(Boolean)
  );
  const scheduleAway = ((await page.locator("#scheduleTable tr:nth-child(2) td:nth-child(1)").textContent()) || "").trim();
  const scheduleHome = ((await page.locator("#scheduleTable tr:nth-child(2) td:nth-child(2)").textContent()) || "").trim();
  expect(teamOptions).toContain(scheduleAway);
  expect(teamOptions).toContain(scheduleHome);

  // Free choice of club is a Sandbox-rules control: under the default rules the
  // switcher is present for the other selects to mirror, but not shown.
  await expect(page.locator("#teamSelect")).toBeHidden();

  const before = parseWeek(await page.locator("#yearCard").textContent());
  const advanceWeekThroughUi = async () => {
    await page.click("#advanceWeekBtn");
    // Weekly plan composition is ordered: optional GM decision → tactic → rehearsal.
    // Choose (rather than dismiss) a live decision so the command remains eligible
    // to advance, then drain each subsequently-created modal in contract order.
    const gmDecisionChoice = page.locator("#gmDecisionOptions .gm-decision-option").first();
    if (await gmDecisionChoice.isVisible({ timeout: 3_000 }).catch(() => false)) {
      await gmDecisionChoice.click();
    }
    const skipBtn = page.locator("#halftimeAdjustModal .tactic-skip-btn");
    if (await skipBtn.isVisible({ timeout: 10_000 }).catch(() => false)) {
      await skipBtn.click();
    }
    const commitPlan = page.locator("#commitArchitectPlanBtn");
    if (await commitPlan.isVisible({ timeout: 10_000 }).catch(() => false)) {
      await commitPlan.click();
    }
    await waitGameReady(page, 120_000);
  };
  await advanceWeekThroughUi();
  const after = parseWeek(await page.locator("#yearCard").textContent());
  expect(after).not.toBeNull();
  expect(before).not.toBeNull();
  expect(after).toBeGreaterThanOrEqual(before + 1);

  let latestBoxScore = page.locator("#boxScoreTicker [data-boxscore-id]").first();
  if ((await latestBoxScore.count()) === 0) {
    // A controlled team can legitimately open on a bye. A club has one bye a
    // season, so the next week is a game: play it rather than assume the
    // schedule. (This used to switch clubs, which Standard rules no longer allow.)
    await advanceWeekThroughUi();
    latestBoxScore = page.locator("#boxScoreTicker [data-boxscore-id]").first();
  }
  await expect(latestBoxScore).toBeVisible();
  await latestBoxScore.click();
  await expect(page.locator("#boxScoreModal")).not.toHaveClass(/hidden/);
  await expect(page.locator("#boxScoreBroadcastStrip .broadcast-score-grid")).toBeVisible();
  await expect(page.locator("#boxScoreImpactStrip .game-impact-card").first()).toContainText("Impact Index");
  await expect(page.locator("#boxScoreHomeSnapsTable tr").nth(1)).toBeVisible();
  await page.click("#closeBoxScoreModalBtn");

  await page.click('[data-testid="tab-roster"]');
  await page.click("#loadRosterBtn");
  await waitGameReady(page);

  const playerButtons = page.locator("#rosterTable button[data-player-id]");
  await expect(playerButtons.first()).toBeVisible();
  await playerButtons.first().click();

  await expect(page.locator("#playerModal")).not.toHaveClass(/hidden/);
  await expect(page.locator("#playerModalTitle")).not.toHaveText(/^Player$/);
  await expect(page.locator("#playerModalMeta")).toContainText("POT");
  // S137: Identity, Personal File, Plays Like, Achievements.
  await expect(page.locator(".player-story-card")).toHaveCount(4);
  await expect(page.locator(".player-story-card--comparables li").first()).toContainText(/OVR \d+/);
  await expect(page.locator(".player-story-card--bio")).toContainText(/OVR.*POT/);
  await expect(page.locator(".player-story-card--achievements")).toContainText("Achievements");
  await page.click("#closePlayerModalBtn");
  await expect(page.locator("#playerModal")).toHaveClass(/hidden/);
});

test("depth chart controls and game guide modal are operational", async ({ page }) => {
  await createLeagueFromSetup(page);

  await page.click('[data-testid="tab-roster"]');
  await page.click('#rosterTab [data-team-mode="depthTab"]');
  await page.selectOption("#depthPositionSelect", "RB");
  await page.click("#loadDepthBtn");
  await waitGameReady(page);

  const firstPlayer = (await page.locator("#depthTable tr[data-depth-row] [data-depth-player-name] .link-btn").nth(0).textContent())?.trim();
  const secondPlayer = (await page.locator("#depthTable tr[data-depth-row] [data-depth-player-name] .link-btn").nth(1).textContent())?.trim();
  expect(firstPlayer).toBeTruthy();
  expect(secondPlayer).toBeTruthy();

  await page.locator('#depthTable button[data-depth-move="down"]').first().click();
  await expect(page.locator("#depthTable tr[data-depth-row] [data-depth-player-name] .link-btn").nth(0)).toHaveText(secondPlayer || "");

  const firstShareInput = page.locator('#depthTable input[data-depth-share-input]').first();
  await firstShareInput.fill("85");
  await page.click("#saveDepthBtn");
  await waitGameReady(page);
  await page.click("#loadDepthBtn");
  await waitGameReady(page);
  await expect(page.locator('#depthTable input[data-depth-share-input]').first()).toHaveValue("85");

  await page.click("#openGuideBtn");
  await expect(page.locator("#guideModal")).not.toHaveClass(/hidden/);
  await expect(page.locator("#guideModalContent")).toContainText("League Setup");
  await page.click("#closeGuideModalBtn");
  await expect(page.locator("#guideModal")).toHaveClass(/hidden/);
});

test("Tell the Commissioner sends a note from the in-game form and keeps the text when sending fails", async ({ page }) => {
  // The feedback service is replaced by a fixture: no request leaves the test machine.
  const posted = [];
  let feedbackStatus = 404;
  let feedbackAcknowledged = false;
  const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "Content-Type", "access-control-allow-methods": "POST,OPTIONS" };
  await page.route("**/community/v1/**", async (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    const path = new URL(request.url()).pathname.split("/").at(-1);
    const body = request.postDataJSON();
    posted.push({ path, body });
    if (path === "capability") {
      return route.fulfill({ status: 201, headers: cors, contentType: "application/json", body: JSON.stringify({ ok: true, capability: "fixture-feedback-capability", expiresAt: new Date(Date.now() + 60_000).toISOString() }) });
    }
    return route.fulfill({ status: feedbackStatus, headers: cors, contentType: "application/json",
      body: JSON.stringify({ ok: feedbackStatus < 300, ...(feedbackAcknowledged && { accepted: 1, reference: "321" }) }) });
  });
  await page.addInitScript(() => { window.open = () => { globalThis.__feedbackWindowOpened = true; return null; }; });
  await createLeagueFromSetup(page);

  await page.click('[data-testid="tab-settings"]');
  await expect(page.locator("#betaFeedbackBtn")).toBeVisible();
  await page.click("#betaFeedbackBtn");
  const dialog = page.locator("#feedbackModal");
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAttribute("aria-modal", "true");
  await expect(dialog.locator("#feedbackSentLine")).toContainText("your message");
  await expect(dialog.locator("#feedbackSentLine")).toContainText("technical details shown below if selected");
  await expect(dialog.locator("#feedbackMessage")).toBeFocused();
  await expect(dialog.getByRole("link", { name: "Discuss on GitHub" })).toBeVisible();

  // An older service without the route: the note is not lost.
  await dialog.getByRole("button", { name: "Idea", exact: true }).click();
  await expect(dialog.getByRole("button", { name: "Idea", exact: true })).toHaveAttribute("aria-pressed", "true");
  await dialog.locator("#feedbackMessage").fill("Let me sort the draft board by position.");
  await dialog.getByText("Technical details", { exact: true }).click();
  await expect(dialog.locator("#feedbackContextPreview")).toContainText("Screen Settings");
  await dialog.getByRole("button", { name: "Send", exact: true }).click();
  await expect(dialog.locator("#feedbackStatus")).toContainText("Could not send your note. Your text is still here.");
  await expect(dialog.locator("#feedbackStatus")).toContainText("Email delivery is being verified.");
  await expect(dialog.locator("#feedbackMessage")).toHaveValue("Let me sort the draft board by position.");
  await expect(dialog.getByRole("button", { name: "Copy message" })).toBeVisible();
  await expect(dialog.getByRole("link", { name: /football@playfranchisearchitect\.com/ })).toBeVisible();

  // Escape closes the form and the unsent text comes back when it is reopened.
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await page.locator("#feedbackWidget a").click();
  await expect(dialog.locator("#feedbackMessage")).toHaveValue("Let me sort the draft board by position.");

  feedbackStatus = 202;
  await dialog.getByRole("button", { name: "4", exact: true }).click();
  await dialog.getByText("Technical details", { exact: true }).click();
  await dialog.getByLabel("Include the fields below").uncheck();
  await dialog.getByRole("button", { name: "Send", exact: true }).click();
  await expect(dialog.locator("#feedbackStatus")).toContainText("could not confirm delivery");
  await expect(dialog.locator("#feedbackMessage")).toHaveValue("Let me sort the draft board by position.");
  feedbackAcknowledged = true;
  await dialog.getByRole("button", { name: "Send", exact: true }).click();
  await expect(dialog).toContainText("Thanks. Your note was sent.");
  await expect(dialog).toContainText("Reference #321");
  await dialog.getByRole("button", { name: "Done" }).click();
  await expect(dialog).toHaveCount(0);

  const sent = posted.filter((entry) => entry.path === "feedback").at(-1).body;
  expect(Object.keys(sent).sort()).toEqual(["capability", "feedback", "participantId", "schemaVersion"]);
  expect(Object.keys(sent.feedback).sort()).toEqual(["category", "context", "message", "rating"]);
  expect(sent.feedback.category).toBe("idea");
  expect(sent.feedback.rating).toBe(4);
  expect(sent.feedback.message).toBe("Let me sort the draft board by position.");
  expect(sent.feedback.context).toEqual({});
  expect(posted.filter((entry) => entry.path === "feedback")[0].body.feedback.context.screen).toBe("settingsTab");
  expect(posted.filter((entry) => entry.path === "capability").every((entry) => entry.body.purpose === "feedback")).toBe(true);
  expect(await page.evaluate(() => localStorage.getItem("fa:community-participant:v1"))).toBeNull();
  expect(await page.evaluate(() => globalThis.__feedbackWindowOpened === true)).toBe(false);
});

test("designation and retirement override flows use table selection", async ({ page }) => {
  await createLeagueFromSetup(page);

  await page.click('[data-testid="tab-roster"]');
  await page.click("#loadRosterBtn");
  await waitGameReady(page);

  await expect(page.locator("#designationPlayerId")).toHaveCount(0);
  // Active players are selected by roster membership. Direct active-to-
  // practice demotion is no longer a legal transaction or a table action.
  const designationSelect = page.locator('#rosterTable tr')
    .filter({ has: page.getByRole('cell', { name: 'active', exact: true }) })
    .locator('button[data-designation-select]').first();
  const selectedPlayerId = await designationSelect.getAttribute("data-designation-select");
  expect(selectedPlayerId).toBeTruthy();
  await designationSelect.click();
  await expect(page.locator("#designationSelectedPlayerText")).not.toContainText("Selected: None");

  await page.selectOption("#designationType", "gameDayInactive");
  await page.click("#applyDesignationBtn");
  await waitGameReady(page);
  await expect(page.locator(`#rosterTable tr:has(button[data-player-id="${selectedPlayerId}"])`)).toContainText("gameDayInactive");

  await page.click("#clearDesignationBtn");
  await waitGameReady(page);
  await expect(page.locator(`#rosterTable tr:has(button[data-player-id="${selectedPlayerId}"])`)).not.toContainText("gameDayInactive");

  await page.click('[data-testid="tab-transactions"]');
  await page.click("#loadRetiredBtn");
  await waitGameReady(page);

  await expect(page.locator("#retirementOverridePlayerId")).toHaveCount(0);
  const retiredSelect = page.locator('#retiredTable button[data-retired-override-id]');
  if (await retiredSelect.count()) {
    await retiredSelect.first().click();
    await expect(page.locator("#retirementOverrideSelectedPlayerText")).not.toContainText("Selected: None");
    await expect(page.locator("#retirementOverrideBtn")).toBeEnabled();
  } else {
    await expect(page.locator("#retirementOverrideSelectedPlayerText")).toContainText("Selected: None");
    await expect(page.locator("#retirementOverrideBtn")).toBeDisabled();
  }
});

test("contracts, trade, calendar, and transaction log are operational", async ({ page }) => {
  await createLeagueFromSetup(page);

  await page.click('[data-testid="tab-contracts"]');
  await page.click("#loadContractsBtn");
  await waitGameReady(page);
  const selectButtons = page.locator('#contractsRosterTable button[data-contract-select]');
  await expect(selectButtons.first()).toBeVisible();
  await selectButtons.first().click();
  await page.click("#contractsRestructureBtn");
  await waitGameReady(page);
  await expect(page.locator("#contractActionText")).toContainText("restructured");

  await page.click('[data-testid="tab-transactions"]');
  await expect(page.locator("#tradeAIds")).toHaveCount(0);
  await page.selectOption("#tradeTeamA", "BUF");
  await waitGameReady(page);
  await page.selectOption("#tradeTeamB", "MIA");
  await waitGameReady(page);
  const acceptedTrade = await findAcceptedOneForOneTrade(page, "BUF", "MIA");
  await page.locator(`#tradeTeamARosterTable button[data-trade-player-id="${acceptedTrade.playerAId}"]`).click();
  await page.locator(`#tradeTeamBRosterTable button[data-trade-player-id="${acceptedTrade.playerBId}"]`).click();
  await expect(page.locator("#tradeSelectedAText")).not.toContainText("None");
  await expect(page.locator("#tradeSelectedBText")).not.toContainText("None");
  await page.click("#evaluateTradeBtn");
  await waitGameReady(page);
  await page.click("#tradeBtn");
  await waitGameReady(page);

  await page.click('[data-testid="tab-calendar"]');
  await page.click("#loadCalendarBtn");
  await waitGameReady(page);
  await expect(page.locator("#calendarWeeksTable tr").nth(1)).toBeVisible();

  await page.click('[data-testid="tab-log"]');
  await page.selectOption("#txTypeFilter", "restructure");
  await page.click("#loadTxBtn");
  await waitGameReady(page);
  await expect(page.locator("#txTable tr").nth(1)).toBeVisible();
  await expect(page.locator("#txTable tr:nth-child(2) td:first-child")).toContainText("->");

  await page.selectOption("#txTypeFilter", "trade");
  await page.click("#loadTxBtn");
  await waitGameReady(page);
  await expect(page.locator("#txTable tr:nth-child(2) td:first-child")).toContainText(/sent .+ sent /);
});

test("compare and player history flows use search-driven selection", async ({ page }) => {
  await createLeagueFromSetup(page);

  await page.click('[data-testid="tab-roster"]');
  await page.click("#loadRosterBtn");
  await waitGameReady(page);
  const rosterPlayers = page.locator('#rosterTable button[data-player-id]');
  await expect(rosterPlayers.first()).toBeVisible();
  const firstPlayer = (await rosterPlayers.nth(0).textContent())?.trim() || "";
  const secondPlayer = (await rosterPlayers.nth(1).textContent())?.trim() || firstPlayer;
  expect(firstPlayer).toBeTruthy();

  await page.click('[data-testid="tab-stats"]');

  await expect(page.locator("#comparePlayerIdsInput")).toHaveCount(0);
  await page.fill("#comparePlayerSearchInput", firstPlayer);
  await page.click("#searchComparePlayersBtn");
  await waitGameReady(page);
  await page.locator('#comparePlayerSearchTable button[data-compare-player-toggle]').first().click();

  await page.fill("#comparePlayerSearchInput", secondPlayer);
  await page.click("#searchComparePlayersBtn");
  await waitGameReady(page);
  await page.locator('#comparePlayerSearchTable button[data-compare-player-toggle]').first().click();

  await page.click("#comparePlayersBtn");
  await waitGameReady(page);
  await expect(page.locator("#comparePlayersTable tr").nth(1)).toBeVisible();

  await page.click('[data-testid="tab-history"]');
  await page.click('[data-history-view="hall-of-fame"]');
  await expect(page.locator("#playerTimelineId")).toHaveCount(0);
  await page.fill("#playerTimelineSearchInput", firstPlayer);
  await page.click("#searchPlayerTimelineBtn");
  await waitGameReady(page);
  await page.locator('#playerTimelineSearchTable button[data-history-player-select]').first().click();
  await expect(page.locator("#playerTimelineSelectedPlayerText")).not.toContainText("Selected: None");
  await page.click("#loadPlayerTimelineBtn");
  await waitGameReady(page);
  await expect(page.locator("#playerTimelineTable")).toContainText(/No data|No rows|year/i);
});

test("season awards and hall of fame history render for a populated multi-year league", async ({ page }) => {
  // This exercises two complete seasons before checking the populated history.
  // S118 measured the same two-season engine path above five minutes locally.
  test.setTimeout(600_000);

  await createLeagueFromSetup(page, { runtimeMode: "server" });
  const hallPolicy = await page.evaluate(async () => {
    const response = await fetch("/api/settings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        hallOfFameInductionScoreMin: 120,
        hallOfFameYearsRetiredMin: 0,
        hallOfFameMaxClassSize: 40,
        // S137: this test leaves the club unmanaged for two seasons. With the
        // busier league that club went 7-27 and the owner dismissed the GM,
        // which correctly stops the simulation before the second offseason.
        // Job security is proved in gm-career.spec.js; here the owner is off.
        enableOwnerMode: false
      })
    });
    return response.json();
  });
  expect(hallPolicy.settings.enableOwnerMode).toBe(false);
  expect(hallPolicy.settings.hallOfFameInductionScoreMin).toBe(120);
  expect(hallPolicy.settings.hallOfFameMaxClassSize).toBe(40);
  const seeded = await simulateSeasonsByApi(page, 2);
  const dashboard = seeded?.state || {};
  await page.evaluate((nextState) => {
    globalThis.__VS_FA_APPLY_DASHBOARD__?.(nextState);
  }, dashboard);
  expect(dashboard.currentYear).toBeGreaterThanOrEqual(2028);
  expect((dashboard.awards || []).length).toBeGreaterThanOrEqual(2);
  expect((dashboard.hallOfFame || []).length).toBeGreaterThan(0);
  const controlledTeamId = dashboard.controlledTeamId || "OS";
  const rosterPayload = await page.evaluate(async (teamId) => {
    const response = await fetch(`/api/roster?team=${encodeURIComponent(teamId)}`);
    return response.json();
  }, controlledTeamId);
  const retirementCandidate =
    (rosterPayload.roster || []).find((player) => Number.isFinite(player.jerseyNumber)) || rosterPayload.roster?.[0] || null;
  expect(retirementCandidate?.id).toBeTruthy();
  expect(retirementCandidate?.name).toBeTruthy();
  await page.click('[data-testid="tab-settings"]');
  await page.uncheck("#settingRetiredNumberRequireRetiredPlayer");
  await page.uncheck("#settingRetiredNumberRequireHallOfFame");
  await page.click("#saveSettingsBtn");
  await waitGameReady(page, 45_000);
  await page.click('[data-testid="tab-history"]');

  await expect.poll(() => page.locator("#historyAwardYearSelect option").count()).toBeGreaterThanOrEqual((dashboard.awards || []).length);
  await expect(page.locator("#seasonAwardsSpotlight")).toContainText("Awards Class");
  await expect(page.locator("#awardWinnerGallery .history-card").first()).toBeVisible();
  await expect(page.locator("#allPro1Gallery .history-card").first()).toBeVisible();

  await page.click('[data-history-view="hall-of-fame"]');
  await expect(page.locator("#hallOfFameGallery .history-card").first()).toBeVisible();
  await expect(page.locator("#hallOfFameBallotTable")).toBeVisible();

  await page.fill("#playerTimelineSearchInput", retirementCandidate.name);
  await page.click("#searchPlayerTimelineBtn");
  await waitGameReady(page);
  const candidateSelect = page.locator(`[data-history-player-select="${retirementCandidate.id}"]`);
  if (await candidateSelect.count()) {
    await candidateSelect.first().click();
  } else {
    await page.locator("#playerTimelineSearchTable [data-history-player-select]").first().click();
  }
  await expect(page.locator("#playerTimelineSelectedPlayerText")).toContainText(retirementCandidate.name);

  await page.click("#loadPlayerTimelineBtn");
  await waitGameReady(page);
  await expect(page.locator("#playerTimelineGallery .history-card").first()).toBeVisible();
  await expect(page.locator("#playerTimelineTable tr").nth(1)).toBeVisible();

  await page.evaluate((teamId) => {
    const select = document.getElementById("teamHistorySelect");
    if (!select) throw new Error("teamHistorySelect not found");
    select.value = teamId;
    select.dispatchEvent(new Event("change", { bubbles: true }));
  }, controlledTeamId);
  await page.click("#loadTeamHistoryBtn");
  await waitGameReady(page);
  await expect(page.locator("#teamHistorySpotlight")).toBeVisible();

  await page.click("#retireSelectedJerseyBtn");
  await waitGameReady(page, 60_000);
  await expect(page.locator("#retiredNumbersGallery")).toContainText(retirementCandidate.name);
  if (Number.isFinite(retirementCandidate.jerseyNumber)) {
    await expect(page.locator("#retiredNumbersGallery")).toContainText(`#${retirementCandidate.jerseyNumber}`);
  }
});

test("commissioner Hall policy round-trips score, wait, and class size", async ({ page }) => {
  await createLeagueFromSetup(page, { runtimeMode: "server", seed: 7203 });
  const saved = await page.evaluate(async () => {
    const response = await fetch("/api/settings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        hallOfFameInductionScoreMin: 285,
        hallOfFameYearsRetiredMin: 2,
        hallOfFameMaxClassSize: 3
      })
    });
    return response.json();
  });
  expect(saved.settings.hallOfFameMaxClassSize).toBe(3);

  await page.reload();
  await waitGameReady(page);
  await dismissTutorialIfVisible(page);
  await page.click('[data-testid="tab-settings"]');
  await expect(page.locator("#settingHallOfFameInductionScoreMin")).toHaveValue("285");
  await expect(page.locator("#settingHallOfFameYearsRetiredMin")).toHaveValue("2");
  await expect(page.locator("#settingHallOfFameMaxClassSize")).toHaveValue("3");

  await page.fill("#settingHallOfFameMaxClassSize", "4");
  await page.click("#saveSettingsBtn");
  await waitGameReady(page);
  const roundTrip = await page.evaluate(async () => (await fetch("/api/settings")).json());
  expect(roundTrip.settings.hallOfFameInductionScoreMin).toBe(285);
  expect(roundTrip.settings.hallOfFameYearsRetiredMin).toBe(2);
  expect(roundTrip.settings.hallOfFameMaxClassSize).toBe(4);
});

test("roster window map renders development and succession pressure", async ({ page }) => {
  await createLeagueFromSetup(page, { seed: 7204 });
  await page.click('[data-testid="tab-roster"]');
  await page.click("#loadRosterBtn");
  await waitGameReady(page);

  // S113: the internal profile version is no longer shown to players.
  await page.locator("#rosterOutlook > summary").click();
  await expect(page.locator("#rosterWindowSummary")).toContainText("Succession watch");
  await expect(page.locator("#rosterWindowSummary .decision-facts dt")).toHaveText(["Rising rooms", "Succession watch"]);
  await expect(page.locator("#rosterWindowSummary")).not.toContainText(PLAYER_DEVELOPMENT_PROFILE.version);
  await expect(page.locator("#rosterWindowTable tr").nth(1)).toBeVisible();
  await expect(page.locator("#rosterWindowTable")).toContainText(/Quarterback|Backfield|Receivers/);
  await expect(page.locator("#rosterWindowTable")).toContainText(/Protect the runway|Stable room|Succession|Contract decisions|Draft a successor/);
});

test("scouting lock persists across save and load", async ({ page }) => {
  await createLeagueFromSetup(page);

  await page.click('[data-testid="tab-draft"]');
  await page.click("#prepareDraftBtn");
  await waitGameReady(page);
  await page.click('[data-testid="tab-scouting"]');
  await page.click("#loadScoutingBtn");
  await waitGameReady(page);

  const idsToLock = [];
  const addButtons = page.locator('#scoutingTable button[data-board-toggle="add"]');
  const addCount = await addButtons.count();
  for (let i = 0; i < Math.min(3, addCount); i += 1) {
    const id = await addButtons.nth(i).getAttribute("data-player-id");
    if (id) idsToLock.push(id);
  }
  expect(idsToLock.length).toBeGreaterThan(0);

  for (const playerId of idsToLock) {
    await page.locator(`#scoutingTable button[data-board-toggle="add"][data-player-id="${playerId}"]`).click();
    await expect(page.locator("#playerModal")).toHaveClass(/hidden/);
  }
  await expect(page.locator("#scoutingBoardText")).toContainText(`Board: ${idsToLock.length} / 20`);
  if (idsToLock.length > 1) {
    const board = await page.evaluate(() => import('./lib/appState.js').then(({state}) => [...state.scoutingBoardDraft]));
    await page.locator(`#scoutingTable button[data-board-move="up"][data-player-id="${board[1]}"]`).click();
    await expect.poll(() => page.evaluate(() => import('./lib/appState.js').then(({state}) => state.scoutingBoardDraft[0]))).toBe(board[1]);
    await expect(page.locator("#playerModal")).toHaveClass(/hidden/);
    await page.locator(`#scoutingTable button[data-board-move="down"][data-player-id="${board[1]}"]`).click();
    await expect.poll(() => page.evaluate(() => import('./lib/appState.js').then(({state}) => state.scoutingBoardDraft))).toEqual(board);
  }
  const lastId = idsToLock.at(-1);
  await page.locator(`#scoutingTable button[data-board-toggle="remove"][data-player-id="${lastId}"]`).click();
  await expect(page.locator("#scoutingBoardText")).toContainText(`Board: ${idsToLock.length - 1} / 20`);
  await expect(page.locator("#playerModal")).toHaveClass(/hidden/);
  await page.locator(`#scoutingTable button[data-board-toggle="add"][data-player-id="${lastId}"]`).click();
  await capturePlayerControlState(page, 'board', '#scoutingBoardText');
  await page.click("#lockBoardBtn");
  await waitGameReady(page);
  await expect(page.locator("#scoutingLockText")).toContainText("Locked");
  const focusSelect = page.getByLabel("Prospect to review");
  await focusSelect.selectOption(idsToLock[0]);
  await expect(page.locator("#scoutingSpotlight")).toContainText("Awaiting report");
  const visit = page.getByRole("button", { name: "Spend 20 scouting points", exact: true });
  await visit.focus();
  await visit.press("Enter");
  const scoutFact = (label) => page.locator("#scoutingSpotlight").getByText(label, { exact: true }).locator("xpath=following-sibling::dd");
  await expect(scoutFact("Points invested")).toHaveText("20");
  await expect(scoutFact("Last filed report")).toHaveText(/\d{4} · Week \d+/);
  await expect(page.getByRole("button", { name: "Spend 15 scouting points", exact: true })).toBeFocused();
  await expect(page.locator("#scoutingLockText")).toContainText("Locked");

  await page.click('[data-testid="tab-gm-profile"]');
  const slot = `pw-lock-${Date.now()}`;
  await page.fill("#saveSlotInput", slot);
  await page.click("#saveBtn");
  await waitGameReady(page);

  await page.click("#backSetupBtn");
  await expect(page).toHaveURL(/\/$/, { timeout: 20_000 });
  await waitSetupReady(page);
  await page.locator("#manageSavesBtn").click();
  await page.click("#refreshSavesBtn");
  await page.locator("#savesTable button[data-resume]").first().click();

  await expect(page).toHaveURL(/\/game\.html$/, { timeout: 25_000 });
  await waitGameReady(page);
  await page.click('[data-testid="tab-scouting"]');
  await page.click("#loadScoutingBtn");
  await waitGameReady(page);
  await expect(page.locator("#scoutingLockText")).toContainText("Locked");
  await expect(page.locator("#scoutingBoardText")).toContainText(`Board: ${idsToLock.length} / 20`);
  await page.getByLabel("Prospect to review").selectOption(idsToLock[0]);
  await expect(scoutFact("Points invested")).toHaveText("20");
});

test("contract controls retain their action while player name links open the selected dossier", async ({ page }) => {
  await createLeagueFromSetup(page);
  await page.click('[data-testid="tab-contracts"]');
  await page.click('#loadContractsBtn');
  await waitGameReady(page);
  const block = page.locator('#contractsRosterTable button[data-contract-action="block"]').first();
  const playerId = await block.getAttribute('data-player-id');
  const link = page.locator(`#contractsRosterTable button.link-btn[data-player-id="${playerId}"]`);
  const name = await link.textContent();
  await block.click();
  await expect(page.locator("#contractsSpotlight .decision-facts dt")).toHaveText(["Current contract", "Negotiation ask"]);
  await expect(page.locator('#tradeBlockTable button[data-contract-action="block"]')).toHaveCount(1);
  await expect(page.locator('#playerModal')).toHaveClass(/hidden/);
  await capturePlayerControlState(page, 'contract', '#contractPreviewText');
  await page.locator(`#tradeBlockTable button[data-contract-action="block"][data-player-id="${playerId}"]`).click();
  await expect(page.locator('#tradeBlockTable button[data-contract-action="block"]')).toHaveCount(0);
  await expect(page.locator('#playerModal')).toHaveClass(/hidden/);
  await link.click();
  await expect(page.locator('#playerModal')).not.toHaveClass(/hidden/);
  await expect(page.locator('#playerModalTitle')).toContainText(name.trim());
  await capturePlayerControlState(page, 'dossier', '#playerModalTitle');
});

test("a mobile draft shortlist stages a choice and focuses the existing draft action", async ({ page }) => {
  await createLeagueFromSetup(page, { runtimeMode: "server" });
  await page.route("**/api/draft", route => route.fulfill({ json: {
    ok: true,
    draft: {
      currentPick: 1, totalPicks: 224, order: ["BUF"], selections: [],
      available: [{ id: "shortlist-test", name: "Field Tilt", position: "WR", scouting: { rank: 12, projectedRound: 1, scoutedOverall: 77, clubOverall: 81 } }]
    }
  } }));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator("#mlFullViewBtn").click();
  await page.locator("#mobileNavToggle").click();
  await page.locator('[data-menu-group="draft"] .menu-group-toggle').click();
  await page.getByTestId("tab-draft").click();
  await page.evaluate(async () => (await import("/lib/gameFlow.js")).loadDraftState());
  const shortlist = page.locator("#draftWarRoomPanel");
  await expect(shortlist.locator(".decision-facts dt")).toHaveText(["Public grade", "Club report", "Scout rank", "Board urgency"]);
  await expect(shortlist.locator(".decision-facts dd").first()).toHaveText("77");
  await expect(shortlist.locator(".decision-facts dd").nth(1)).toHaveText("81");
  const select = shortlist.getByRole("button", { name: "Select Field Tilt" });
  await select.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#draftSelectedText")).toContainText("Field Tilt");
  await expect(page.getByTestId("user-pick-btn")).toBeFocused();
});

test("Decision Archive loads only the selected volume and refreshes it on return", async ({ page }) => {
  await page.route(/api-franchise-architect-football\.vaultsparkstudios\.com/, route => route.abort());
  await createLeagueFromSetup(page, { runtimeMode: "server" });
  const firstRead = await page.request.get("/api/decision-archive");
  expect(firstRead.ok()).toBe(true);
  expect((await firstRead.json()).years).toEqual(expect.any(Array));
  const roster = await (await page.request.get("/api/roster?team=BUF")).json();
  const player = roster.roster[0];
  const reads = [];
  let oldRationale = "Future picks were the priority.";
  await page.route("**/api/decision-archive*", route => {
    const year = Number(new URL(route.request().url()).searchParams.get("year")) || 2026;
    reads.push(year);
    return route.fulfill({ json: {
      ok: true, year, years: [2026, 1998], architectLedger: [], draftHistory: [],
      pickOutcomes: year < 2026 ? [{ pickId: "moved", year: 1999, pick: 12, teamId: "BUF", playerId: player.id, player: player.name }] : [],
      transactions: [{ id: `trade-${year}`, teamA: "BUF", teamB: "MIA", type: "trade", year,
        details: { picksFromB: [{ id: "moved" }],
          offerDecision: { action: "accept", rationale: year < 2026 ? oldRationale : "Fill the open roster spot." } } }]
    } });
  });
  await page.getByTestId("tab-history").click();
  expect(reads).toEqual([]);
  const archive = page.getByRole("button", { name: "Decision Archive", exact: true });
  const content = page.locator("#decisionArchiveContent");
  await archive.click();
  await expect(content).toContainText("Fill the open roster spot.");
  await page.locator("#decisionArchiveYearSelect").selectOption("1998");
  await expect(content).toContainText(oldRationale);
  await page.getByRole("button", { name: "Season Awards", exact: true }).click();
  oldRationale = "The archive now includes the rival's reason.";
  await archive.click();
  await expect(content).toContainText(oldRationale);
  expect(reads).toEqual([2026, 1998, 1998]);
  await content.getByRole("button", { name: `View ${player.name}'s career` }).click();
  await expect(page.locator("#playerModalTitle")).toContainText(player.name);
  const historyFailures = await page.evaluate(async () => {
    const { getClientDiagnosticsSnapshot } = await import("./lib/clientDiagnostics.js");
    return getClientDiagnosticsSnapshot().entries.filter(entry => ["historyTab", "history-island", "history:view"].includes(entry.operation));
  });
  expect(historyFailures).toEqual([]);
});

test("switching runtime mode reloads setup state", async ({ page }) => {
  await createLeagueFromSetup(page);

  const slot = `runtime-switch-${Date.now()}`;
  await page.click('[data-testid="tab-gm-profile"]');
  await expect(page.locator("#gmProfileTab")).not.toHaveAttribute("aria-busy", "true");
  await page.fill("#saveSlotInput", slot);
  await page.click("#saveBtn");
  await waitGameReady(page);

  await page.click("#backSetupBtn");
  await expect(page).toHaveURL(/\/$/, { timeout: 20_000 });
  await waitSetupReady(page);
  await expect(page.locator("#savesTable")).toContainText(slot, { timeout: 20_000 });

  // S113: the runtime selector lives under the landing page's Advanced settings.

  await page.evaluate(() => document.querySelectorAll("details").forEach((element) => { element.open = true; }));

  await page.selectOption("#runtimeModeSelect", "client");
  await waitSetupReady(page);
  await expect(page.locator("#runtimeModeSelect")).toHaveValue("client");
  await expect(page.locator("#pfrPathInput")).toBeDisabled();
  await expect(page.locator("#profilePathInput")).toBeDisabled();
  await expect(page.locator("#savesTable")).not.toContainText(slot);
  await expect(page.locator("#resumeLatestBtn")).toBeDisabled();

  // S113: the runtime selector lives under the landing page's Advanced settings.

  await page.evaluate(() => document.querySelectorAll("details").forEach((element) => { element.open = true; }));

  await page.selectOption("#runtimeModeSelect", "server");
  await waitSetupReady(page);
  await expect(page.locator("#runtimeModeSelect")).toHaveValue("server");
  await expect(page.locator("#savesTable")).toContainText(slot, { timeout: 20_000 });
  await expect(page.locator("#resumeLatestBtn")).toBeEnabled();
});
test("primary franchise tablist supports keyboard activation on desktop and in the tablet drawer", async ({ page }) => {
  await createLeagueFromSetup(page);

  const overview = page.locator('[data-testid="tab-overview"]');
  const roster = page.locator('[data-testid="tab-roster"]');
  await overview.focus();
  await expect(overview).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(roster).toBeFocused();
  await expect(roster).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#rosterTab")).toHaveClass(/active/);

  await page.keyboard.press("End");
  const settings = page.locator('[data-testid="tab-settings"]');
  await expect(settings).toBeFocused();
  await expect(settings).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Home");
  await expect(overview).toBeFocused();
  await expect(overview).toHaveAttribute("aria-selected", "true");

  await page.setViewportSize({ width: 768, height: 900 });
  const toggle = page.locator("#mobileNavToggle");
  await toggle.click();
  await expect(page.locator("body")).toHaveClass(/mobile-nav-open/);
  const deskGroup = page.locator('[data-menu-group="desk"] .menu-group-toggle');
  const teamGroup = page.locator('[data-menu-group="team"] .menu-group-toggle');
  await expect(deskGroup).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(teamGroup).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(teamGroup).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Tab");
  await expect(roster).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(roster).toHaveAttribute("aria-selected", "true");
  await page.locator('#rosterTab [data-team-mode="depthTab"]').click();
  await expect(roster).toHaveAttribute("aria-controls", "depthTab");
  await expect(page.locator("#depthTab")).toHaveClass(/active/);
  await expect(page.locator("body")).not.toHaveClass(/mobile-nav-open/);
  await expect(page.locator('#depthTab [data-team-mode="depthTab"]')).toBeFocused();

  await toggle.click();
  await expect(deskGroup).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.locator("body")).not.toHaveClass(/mobile-nav-open/);
  await expect(toggle).toBeFocused();

  await toggle.click();
  await expect(deskGroup).toBeFocused();
  await page.mouse.click(700, 400);
  await expect(page.locator("body")).not.toHaveClass(/mobile-nav-open/);
  await expect(toggle).toBeFocused();
});
