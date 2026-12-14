import { expect, test } from "@playwright/test";
import { createPlayScenario } from "./helpers/weekly-scenarios.js";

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
