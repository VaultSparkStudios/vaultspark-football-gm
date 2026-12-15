import { expect, test } from "@playwright/test";
import { createPlayScenario } from "./helpers/weekly-scenarios.js";

test("the full depth chart includes every roster player and opens a trainable background", async ({ page }) => {
  await createPlayScenario(page);
  for (const id of ["#firstDebriefDecline", "#tutSkipBtn"]) {
    const overlay = page.locator(id);
    if (await overlay.isVisible()) await overlay.click();
  }
  const get = async path => {
    const response = await page.request.get(path);
    expect(response.ok()).toBe(true);
    return response.json();
  };
  const roster = (await get("/api/roster?team=BUF&evaluation=1")).roster;
  const { depthChart } = await get("/api/depth-chart?team=BUF");
  const candidates = roster.filter(row => row.potential > row.overall && row.rosterSlot === "active").slice(0, 5);
  let chosen;
  for (const player of candidates) {
    const profile = (await get(`/api/player?playerId=${encodeURIComponent(player.id)}`)).profile;
    if (profile.life.canTrain) { chosen = profile; break; }
  }
  expect(chosen).toBeTruthy();
  const id = chosen.player.id;
  const key = chosen.life.path.ratingKey;

  await page.getByTestId("tab-roster").click();
  await expect(page.locator("#rosterTable").getByRole("columnheader", { name: "Key Ratings" })).toBeVisible();
  const rosterRow = page.locator("#rosterTable tr:has(td)").first();
  await expect(rosterRow.locator("meter")).toHaveCount(3);
  await page.locator("#rosterRatingsView").selectOption("groups");
  await expect(rosterRow.locator('meter[aria-label="Technique"]')).toBeVisible();
  await page.locator("#rosterRatingsView").selectOption("strengths");
  await expect(page.locator("#rosterTable").getByRole("columnheader", { name: "Best At" })).toBeVisible();
  await page.locator("#rosterRatingsView").selectOption("position");
  await page.locator('#rosterTab [data-team-mode="depthTab"]').click();
  await expect(page.locator("#depthPositionSelect")).toHaveValue("ALL");
  const table = page.getByTestId("depth-table");
  await expect(table.locator("[data-depth-position]")).toHaveCount(10);
  await page.getByRole("button", { name: "Jump to defensive backs", exact: true }).press("Enter");
  await expect(table.locator('[data-depth-open-position="DB"]')).toBeFocused();
  await expect(page.locator("#depthPositionSelect")).toHaveValue("ALL");
  const ids = await table.locator("[data-depth-overview-row]").evaluateAll(rows => rows.map(row => row.dataset.depthOverviewRow));
  expect(ids.sort()).toEqual(roster.map(player => player.id).sort());
  await expect(page.getByTestId("save-depth-btn")).toBeHidden();
  const rank = depthChart[chosen.player.position].indexOf(id) + 1;
  const row = table.locator(`[data-depth-position="${chosen.player.position}"] [data-depth-overview-row="${id}"]`);
  await expect(row.locator('[data-label="Order"]')).toContainText(String(rank));
  const keyRatings = roster.find(player => player.id === id).keyRatings.slice(0, 3);
  await expect(row.locator("meter")).toHaveCount(keyRatings.length);
  expect(await row.locator("meter").evaluateAll(items => items.map(item => item.value))).toEqual(keyRatings.map(rating => rating.value));
  await page.locator("#depthRatingsView").selectOption("strengths");
  await expect(row.getByRole("meter")).toHaveCount(0);
  await page.locator("#depthRatingsView").selectOption("position");
  await table.locator(`button[data-player-id="${id}"]`).click();
  const dialog = page.getByTestId("player-modal");
  await expect(dialog.locator("#playerEvaluation meter").first()).toBeVisible();
  expect(chosen.life.birthplace.city).toBeTruthy();
  const birth = dialog.getByText(`Born in ${chosen.life.birthplace.label}`, { exact: true });
  await birth.scrollIntoViewIfNeeded();
  await expect(birth).toBeVisible();
  await dialog.getByRole("button", { name: "Background", exact: true }).click();
  const background = dialog.locator("#playerBackground");
  await expect(background).toContainText(chosen.life.path.highSchool);
  await expect(background).toContainText(chosen.life.path.college);
  await expect(background).toContainText(chosen.life.path.schoolMoment);
  await expect(background).toContainText(chosen.life.path.schoolHighlight);
  await expect(background).toContainText(chosen.life.path.collegeCraft);
  const training = background.getByRole("button", { name: `Train ${chosen.life.path.ratingLabel.toLowerCase()}`, exact: true });
  await training.click();
  await expect(training).toHaveAttribute("aria-pressed", "true");
  const queued = (await get(`/api/player?playerId=${encodeURIComponent(id)}`)).profile;
  expect(queued.life.trainingQueued).toBe(true);
  expect(queued.player.ratings[key]).toBe(chosen.player.ratings[key]);
  await dialog.getByTestId("close-player-modal-btn").click();

  await table.locator(`[data-depth-open-position="${chosen.player.position}"]`).click();
  await expect(page.locator("#depthPositionSelect")).toHaveValue(chosen.player.position);
  await expect(table.locator("[data-depth-row]").first()).toBeVisible();
  await expect(page.locator("#depthRoomLinks")).toBeHidden();
  await expect(page.getByTestId("save-depth-btn")).toBeVisible();
  await page.locator("#depthPositionSelect").selectOption("ALL");
  await page.locator("#depthTeamSelect").selectOption("MIA");
  const rival = (await get("/api/roster?team=MIA")).roster;
  await expect(table.locator(`[data-depth-overview-row="${rival[0].id}"]`)).toBeVisible();
  await expect(table.locator("[data-depth-overview-row]")).toHaveCount(rival.length);
  await expect(page.getByTestId("save-depth-btn")).toBeHidden();
});

test("cached roster still gets portraits when the table is hidden as the module finishes loading", async ({ page }) => {
  let releasePortraits;
  const heldPortraits = new Promise(resolve => { releasePortraits = resolve; });
  await page.route("**/lib/rosterPortraits.js", async route => {
    await heldPortraits;
    await route.continue();
  }, { times: 1 });

  try {
    await createPlayScenario(page);
    for (const id of ["#firstDebriefDecline", "#tutSkipBtn"]) {
      const overlay = page.locator(id);
      if (await overlay.isVisible()) await overlay.click();
    }

    const requested = page.waitForRequest(request => new URL(request.url()).pathname === "/lib/rosterPortraits.js");
    await page.getByTestId("tab-roster").click();
    await requested;
    const firstRow = page.locator("#rosterTable button[data-player-id]").first();
    const slot = firstRow.locator(".roster-portrait");
    await expect(firstRow).toBeVisible();
    await expect(slot).toHaveCount(0);
    await firstRow.evaluate(element => { window.firstRosterPlayerButton = element; });

    await page.getByTestId("tab-overview").click();
    await expect(firstRow).toBeHidden();
    releasePortraits();
    await page.evaluate(async () => { await import("/lib/rosterPortraits.js"); });

    await page.getByTestId("tab-roster").click();
    await expect(firstRow).toBeVisible();
    expect(await firstRow.evaluate(element => element === window.firstRosterPlayerButton)).toBe(true);
    await expect(slot.locator(".player-portrait-svg")).toBeVisible();
  } finally {
    releasePortraits();
  }
});

test("cached roster gets portraits when its first response arrives offscreen", async ({ page }) => {
  await createPlayScenario(page);
  for (const id of ["#firstDebriefDecline", "#tutSkipBtn"]) {
    const overlay = page.locator(id);
    if (await overlay.isVisible()) await overlay.click();
  }

  let releaseRoster;
  const heldRoster = new Promise(resolve => { releaseRoster = resolve; });
  const portraitRoster = request => new URL(request.url()).pathname === "/api/roster"
    && new URL(request.url()).searchParams.get("portraits") === "1";
  await page.route(url => url.pathname === "/api/roster" && url.searchParams.get("portraits") === "1", async route => {
    await heldRoster;
    await route.continue();
  }, { times: 1 });

  try {
    const requested = page.waitForRequest(portraitRoster);
    await page.getByTestId("tab-roster").click();
    await requested;
    await page.getByTestId("tab-overview").click();
    const firstRow = page.locator("#rosterTable button[data-player-id]").first();
    await expect(firstRow).toHaveCount(0);
    releaseRoster();
    await expect(firstRow).toBeAttached();
    await expect(firstRow).toBeHidden();
    await firstRow.evaluate(element => { window.firstRosterPlayerButton = element; });
    await page.getByTestId("tab-roster").click();
    await expect(firstRow).toBeVisible();
    expect(await firstRow.evaluate(element => element === window.firstRosterPlayerButton)).toBe(true);
    await expect(firstRow.locator(".roster-portrait .player-portrait-svg")).toBeVisible();
  } finally {
    releaseRoster();
  }
});

test("roster portraits resume with short idle slots and yield to pending dossier work", async ({ page }) => {
  await createPlayScenario(page);
  for (const id of ["#firstDebriefDecline", "#tutSkipBtn"]) {
    const overlay = page.locator(id);
    if (await overlay.isVisible()) await overlay.click();
  }

  await page.evaluate(async () => {
    const { actionCoordinator } = await import("/lib/actionCoordinator.js");
    const ready = new Promise(resolve => {
      void actionCoordinator.run("franchise-simulation", () => new Promise(finish => {
        window.releaseRosterSimulation = finish;
        resolve();
      }));
    });
    await ready;
    window.rosterIdleOpportunities = 0;
    const requestIdle = window.requestIdleCallback.bind(window);
    window.requestIdleCallback = (callback, options) => requestIdle(deadline => {
      window.rosterIdleOpportunities += 1;
      callback({ didTimeout: false, timeRemaining: () => Math.min(8, deadline.timeRemaining()) });
    }, options);
  });
  await page.getByTestId("tab-roster").click();
  await page.locator("#loadRosterBtn").click();
  const firstRow = page.locator("#rosterTable button[data-player-id]").first();
  const firstId = await firstRow.getAttribute("data-player-id");
  const slot = firstRow.locator(".roster-portrait");
  await expect(slot).toHaveAttribute("data-portrait-id", firstId);
  await firstRow.evaluate(async button => {
    const [{ mountRosterPortraits }, { state }] = await Promise.all([
      import("/lib/rosterPortraits.js"), import("/lib/appState.js")
    ]);
    const table = button.closest("table");
    mountRosterPortraits(table, state.roster);
    mountRosterPortraits(table, state.roster);
  });
  await expect(slot).toHaveCount(1);
  await expect.poll(() => page.evaluate(() => window.rosterIdleOpportunities)).toBeGreaterThanOrEqual(3);
  await expect(slot.locator("svg")).toHaveCount(0);

  await slot.evaluate(element => { window.originalRosterPortraitSlot = element; });
  const opportunities = await page.evaluate(() => window.rosterIdleOpportunities);
  await page.getByTestId("tab-overview").click();
  await expect.poll(() => page.evaluate(() => window.rosterIdleOpportunities)).toBeGreaterThan(opportunities);
  await page.getByTestId("tab-roster").click();
  expect(await slot.evaluate(element => element === window.originalRosterPortraitSlot)).toBe(true);

  let releaseProfile;
  const heldProfile = new Promise(resolve => { releaseProfile = resolve; });
  await page.route("**/api/player?*", async route => {
    await heldProfile;
    await route.continue();
  }, { times: 1 });
  await page.evaluate(() => window.releaseRosterSimulation());
  try {
    await Promise.all([page.waitForRequest(request => new URL(request.url()).pathname === "/api/player"), firstRow.click()]);
    const before = await page.evaluate(() => window.rosterIdleOpportunities);
    await expect.poll(() => page.evaluate(() => window.rosterIdleOpportunities)).toBeGreaterThanOrEqual(before + 3);
    await expect(slot.locator("svg")).toHaveCount(0);
  } finally {
    releaseProfile();
  }
  await expect(page.getByTestId("player-modal")).toBeVisible();
  await expect(slot.locator("svg")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(slot.locator(".player-portrait-svg")).toBeVisible({ timeout: 10000 });
  const samePortrait = await slot.evaluate(async (element, id) => {
    const [{ state }, { buildPlayerPortraitSvg }] = await Promise.all([
      import("/lib/appState.js"), import("/lib/playerPortrait.js")
    ]);
    const player = state.roster.find(row => row.id === id);
    const expected = document.createElement("span");
    expected.innerHTML = buildPlayerPortraitSvg({ ...player, visualFrame: {} }, { headOnly: true, idSuffix: "-rosterTable" });
    return element.innerHTML === expected.innerHTML;
  }, firstId);
  expect(samePortrait).toBe(true);
});
