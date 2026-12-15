import { test, expect } from "@playwright/test";
import { advanceClientWeek } from "./helpers/static-client.js";

test.beforeEach(async ({ page }) => {
  await page.route(/api-franchise-architect-football\.vaultsparkstudios\.com/, route => route.abort());
});

test("first-run Opening Contract mounts without visible layout shift", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    globalThis.__openingContractVitals = { cls: 0, shifts: [] };
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.hadRecentInput) continue;
        globalThis.__openingContractVitals.cls += entry.value;
        globalThis.__openingContractVitals.shifts.push({ value: entry.value, scrollY: window.scrollY,
          nodes: entry.sources.map(source => source.node?.id || source.node?.className || source.node?.nodeName) });
      }
    }).observe({ type: "layout-shift", buffered: true });
  });

  await page.goto("/game.html?runtime=client");
  await expect(page.getByRole("dialog", { name: "Make your first scouting call" })).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(750);

  const vitals = await page.evaluate(() => globalThis.__openingContractVitals);
  expect(vitals.cls, JSON.stringify(vitals.shifts)).toBeLessThan(0.1);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  const firstCall = page.locator('[data-step="first-call"]');
  await expect(firstCall.getByRole("button", { name: /Request More Scouting/ })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("button", { name: "Confirm Call" })).toBeInViewport({ ratio: 1 });
  await expect(page.locator('[data-step="identity"]')).toBeHidden();
  await expect(page.locator("#tutorialAppliedSetup")).toContainText("Balanced Attack and the Measured Progress owner mandate");
  await firstCall.getByRole("button", { name: /Request More Scouting/ }).click();
  await page.getByRole("button", { name: "Confirm Call" }).click();
  await expect(page.locator(".tutorial-overlay")).toHaveCount(0);
  const before = await page.evaluate(async () => {
    const { api } = await import("./lib/appState.js");
    const { startScenarioReceipt, controlledTeamId } = await api("/api/state");
    return { startScenarioReceipt, controlledTeamId };
  });
  expect(before.startScenarioReceipt.selections.firstCall).toBe("wait-more-info");
  const scouting = before.startScenarioReceipt.effects.scouting;
  expect(scouting.pointsReserved).toBe(6);
  const consequence = scouting.status === "applied" ? `Invested 6 scouting points in ${scouting.prospect}.`
    : "6 scouting points set aside for the first prospect your director flags.";
  const mobileReceipt = page.getByRole("region", { name: "Opening scouting call" });
  await expect(mobileReceipt).toBeVisible();
  await expect(mobileReceipt).toContainText("Request More Scouting");
  await expect(mobileReceipt).toContainText(consequence);
  await page.reload();
  await expect.poll(() => page.evaluate(async () => {
    const { api } = await import("./lib/appState.js");
    const { startScenarioReceipt, controlledTeamId } = await api("/api/state");
    return { startScenarioReceipt, controlledTeamId };
  })).toEqual(before);
  await expect(mobileReceipt).toContainText(consequence);
  await page.locator("#mlFullViewBtn").click();
  const desk = page.locator("#openingContractCard");
  await expect(desk).toContainText("Request More Scouting");
  await expect(desk).toContainText(consequence);
  await expect(desk).not.toContainText(before.startScenarioReceipt.receiptId);
});

test("the deferred contract restores keyboard focus to its Desk action", async ({ page }) => {
  await page.goto("/game.html?runtime=client");
  await page.getByRole("button", { name: "Skip for now" }).click();
  const declare = page.getByRole("button", { name: "Declare Opening Contract", exact: true });
  await declare.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Make your first scouting call" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(declare).toBeFocused();
});

test("an established save can reopen in a browser without its original tutorial history", async ({ page }) => {
  await page.goto("/game.html?runtime=client");
  await page.getByRole("button", { name: "Skip for now" }).click();
  const advanced = await advanceClientWeek(page);
  expect(advanced.week).toBe(2);
  await page.evaluate(async () => {
    const { api } = await import("./lib/appState.js");
    const { tutorialSeenKey } = await import("./lib/tutorialCampaign.js");
    const dashboard = await api("/api/state");
    localStorage.removeItem(tutorialSeenKey(dashboard));
  });

  await page.reload();
  await expect(page.locator("#statusChip")).toContainText("Ready", { timeout: 60_000 });
  await expect(page.locator(".tutorial-overlay")).toHaveCount(0);
  const resumed = await page.evaluate(async () => {
    const { api } = await import("./lib/appState.js");
    const { franchiseId, currentWeek, startScenarioReceipt } = await api("/api/state");
    return { franchiseId, currentWeek, startScenarioReceipt };
  });
  expect(resumed).toEqual({ franchiseId: advanced.franchiseId, currentWeek: 2, startScenarioReceipt: null });
});

test("short mobile screens show the active defaults alongside Confirm Call", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/game.html?runtime=client");
  await expect(page.getByRole("dialog", { name: "Make your first scouting call" })).toBeVisible();
  for (const size of [{ width: 320, height: 568 }, { width: 360, height: 640 }]) {
    await page.setViewportSize(size);
    await expect(page.locator("#tutorialAppliedSetup")).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("button", { name: "Confirm Call" })).toBeInViewport({ ratio: 1 });
  }
});
