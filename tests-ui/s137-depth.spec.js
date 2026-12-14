import { test, expect } from "@playwright/test";

// S137: comparable players on the card, and the season luck report's route.
test("player card shows who he plays like, links through, and the luck report answers", async ({ page }) => {
  test.setTimeout(240000);
  await page.goto("/");
  await expect(page.locator("#setupStatus")).toContainText("Ready", { timeout: 30000 });
  await page.evaluate(() => document.querySelectorAll("details").forEach((element) => { element.open = true; }));
  await page.fill("#seedInput", "20260306");
  await page.selectOption("#teamSelect", "BUF");
  await page.click("#createLeagueBtn");
  await expect(page).toHaveURL(/\/game\.html$/, { timeout: 90000 });
  await expect(page.locator("#statusChip")).toContainText("Ready", { timeout: 60000 });
  const decline = page.locator("#firstDebriefDecline");
  if (await decline.isVisible()) await decline.click();
  const skip = page.locator("#tutSkipBtn");
  if (await skip.isVisible({ timeout: 10000 }).catch(() => false)) await skip.click();
  await page.click('[data-testid="tab-roster"]');
  await page.click("#loadRosterBtn");
  await page.locator("#rosterTable button[data-player-id]").first().click();
  await expect(page.locator("#playerModal")).not.toHaveClass(/hidden/);

  const card = page.locator(".player-story-card--comparables");
  await expect(card).toBeVisible();
  const rows = card.locator("li");
  const count = await rows.count();
  expect(count).toBeGreaterThanOrEqual(1);
  expect(count).toBeLessThanOrEqual(3);
  await expect(rows.first()).toContainText(/OVR \d+/);
  await expect(rows.first()).toContainText(/style, .*overall.*, .*(age|older|younger)/);
  // The card never prints a potential for another club's player.
  await expect(card).not.toContainText(/potential/i);

  const title = page.locator("#playerModalTitle");
  const before = await title.textContent();
  const target = (await rows.first().locator("button[data-player-id]").textContent()).trim();
  await rows.first().locator("button[data-player-id]").click();
  await expect(title).toContainText(`${target} (`);
  expect(before.startsWith(`${target} (`)).toBe(false);

  const luck = await page.evaluate(async () => {
    const { api } = await import("/lib/appState.js");
    const early = (await api("/api/what-if-replay")).seasonLuck;
    return { available: early.available, reason: early.reason };
  });
  expect(luck).toEqual({ available: false, reason: "Not enough regular-season games yet." });
});
