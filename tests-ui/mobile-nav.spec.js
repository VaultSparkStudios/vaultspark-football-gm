import { test, expect } from "@playwright/test";

/**
 * CANON-041 mobile navigation drawer.
 *
 * Below 980px the 14-button side menu used to render as a static grid above the
 * content, so a phone or tablet user scrolled past the whole nav before seeing
 * any game. These tests pin the drawer behaviour and, critically, its
 * coexistence with the mobile decision deck — the collision that repeatedly
 * broke earlier attempts at this feature.
 */

async function startFranchise(page) {
  await page.goto("/");
  await expect(page.locator("#setupStatus")).toContainText("Ready", { timeout: 20_000 });
  await page.click("#advanced > .setup-details-toggle");
  await page.selectOption("#modeInput", "play");
  await page.selectOption("#teamSelect", "BUF");
  await page.click("#createLeagueBtn");
  await expect(page).toHaveURL(/\/game\.html$/, { timeout: 45_000 });
  await expect(page.locator("#statusChip")).toContainText("Ready", { timeout: 60_000 });
  const skip = page.locator("#tutSkipBtn");
  if (await skip.isVisible({ timeout: 5_000 }).catch(() => false)) await skip.click();
  await expect(page.locator(".tutorial-overlay")).toHaveCount(0);
}

test("desktop keeps the sidebar and shows no hamburger", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await startFranchise(page);
  await expect(page.locator("#mobileNavToggle")).toBeHidden();
  await expect(page.locator("#sideMenu")).toBeVisible();
  await expect(page.getByRole("button", { name: "More game actions" })).toBeHidden();
  await expect(page.getByRole("button", { name: "Advance Season", exact: true })).toBeVisible();
});

test("the phone keeps the weekly action visible and discloses the longer runs", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 650 });
  await startFranchise(page);
  const fullView = page.locator("#mlFullViewBtn");
  if (await fullView.isVisible()) await fullView.click();

  const more = page.getByRole("button", { name: "More game actions" });
  const fourWeeks = page.getByRole("button", { name: "Advance 4 Weeks", exact: true });
  await expect(page.getByRole("button", { name: "Advance Week", exact: true })).toBeVisible();
  await expect(fourWeeks).toBeHidden();
  await more.press("Enter");
  await expect(fourWeeks).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(fourWeeks).toBeFocused();
  const menu = page.locator("#topbarMoreActions");
  const bounds = await menu.boundingBox();
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(320);
  await fourWeeks.press("Escape");
  await expect(more).toBeFocused();
  await expect(fourWeeks).toBeHidden();

  await more.press("Enter");
  await page.getByRole("button", { name: "Main Menu", exact: true }).focus();
  await page.keyboard.press("Tab");
  await expect(page.locator("#openInboxBtn")).toBeFocused();
  await expect(menu).toBeHidden();

  await more.press("Enter");
  await more.press("Shift+Tab");
  await expect(page.locator("#advanceWeekBtn")).toBeFocused();
  await expect(menu).toBeHidden();

  await page.evaluate(async () => {
    const { state } = await import("/lib/appState.js");
    const { renderBoxScoreTicker } = await import("/lib/tabOverview.js");
    state.recentBoxScores = [{ gameId: "test-score", week: 1, awayTeamId: "GB", awayScore: 17,
      homeTeamId: "BUF", homeScore: 28, seasonType: "regular" }];
    renderBoxScoreTicker();
  });
  await more.click();
  for (const [width, height] of [[320, 320], [568, 290]]) {
    await page.setViewportSize({ width, height });
    await expect(menu).toBeHidden();
    await more.click();
    const landscape = await menu.boundingBox();
    expect(landscape.y).toBeGreaterThanOrEqual(0);
    expect(landscape.y + landscape.height).toBeLessThanOrEqual(height);
  }
  await page.locator(".topbar-brand h1").click();
  await expect(menu).toBeHidden();

  await more.focus();
  await page.setViewportSize({ width: 641, height: 650 });
  await expect(page.locator("#advanceWeekBtn")).toBeFocused();
  await page.locator("#advanceSeasonBtn").focus();
  await page.setViewportSize({ width: 640, height: 650 });
  await expect(page.locator("#advanceWeekBtn")).toBeFocused();

  await more.press("Enter");
  await fourWeeks.press("Enter");
  await expect(menu).toBeHidden();
  await expect(page.getByRole("button", { name: "Commit Four-Week Plan" })).toBeVisible();
});

test("Quick View follows the live decision and returns from the draft workspace", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await startFranchise(page);
  const primary = page.locator("#mlAdvanceWeekBtn");
  await expect(primary).toHaveText("Advance the week");
  const gmReads = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/gm-decision") gmReads.push(request.url());
  });
  await page.evaluate(async () => {
    const { state } = await import("/lib/appState.js");
    const { renderMobileOverlay } = await import("/lib/mobileLoop.js");
    state.dashboard = { ...state.dashboard, phase: "regular-season", gmDecisionQueue: [
      { id: "deadline", occurrenceKey: "test-week-9", year: state.dashboard.currentYear,
        week: 9, label: "Deadline posture", options: [{ id: "hold", label: "Hold the picks" }] }
    ] };
    renderMobileOverlay(state, () => { throw new Error("Review should not advance the league"); });
  });
  await expect(primary).toHaveText("Review GM decision");
  await primary.press("Enter");
  const choice = page.getByRole("button", { name: "Hold the picks" });
  await expect(choice).toBeFocused();
  await choice.press("Enter");
  await expect(choice).toBeFocused();
  await expect(choice).toHaveAttribute("aria-pressed", "true");
  await expect(primary).toHaveText("Commit Plan & Advance");
  expect(gmReads).toEqual([]);
  await page.evaluate(async () => {
    const { state } = await import("/lib/appState.js");
    const { renderMobileOverlay } = await import("/lib/mobileLoop.js");
    state.dashboard = { ...state.dashboard, phase: "offseason", offseasonPipeline: { stage: "draft" },
      draft: { currentPick: 18, controlledTeamOnClock: true, userActionRequired: true }, gmDecisionQueue: [] };
    renderMobileOverlay(state, () => { throw new Error("Open Draft Room should not advance the league"); });
  });
  await expect(primary).toHaveText("Open Draft Room");
  await primary.press("Enter");
  await expect(page.locator("#draftTab")).toHaveClass(/active/);
  await expect(page.locator("#mobileLoopOverlay")).toBeHidden();
  const returnButton = page.getByRole("button", { name: "Quick View", exact: true });
  await returnButton.press("Enter");
  await expect(primary).toBeFocused();
  await expect(primary).toHaveText("Open Draft Room");
  await expect(returnButton).toBeHidden();
});

test("the tablet band gets a drawer instead of a nav stack above content", async ({ page }) => {
  // 768px previously fell in the gap: too wide for the deck, too narrow for the
  // sidebar, so it stacked a two-column nav strip over the game.
  await page.setViewportSize({ width: 768, height: 1024 });
  await startFranchise(page);

  const toggle = page.locator("#mobileNavToggle");
  await expect(toggle).toBeVisible();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(toggle).toHaveAttribute("aria-controls", "sideMenu");
  const target = await toggle.boundingBox();
  expect(target?.width).toBeGreaterThanOrEqual(44);
  expect(target?.height).toBeGreaterThanOrEqual(44);

  // Closed drawer must be off-canvas and out of the tab order.
  await expect(page.locator("#sideMenu")).toHaveAttribute("inert", "");

  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("#sideMenu")).not.toHaveAttribute("inert", "");
  await expect(page.locator("#mobileNavScrim")).toBeVisible();
  const safeAreaPadding = await page.locator("#sideMenu").evaluate((node) => {
    const style = getComputedStyle(node);
    return [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft];
  });
  expect(safeAreaPadding.every((value) => Number.parseFloat(value) > 0)).toBe(true);

  // Drawer actually slides on screen. Polled because the transform animates
  // over 280ms — asserting immediately catches it mid-slide.
  await expect
    .poll(async () => (await page.locator("#sideMenu").boundingBox())?.x ?? -999, { timeout: 5_000 })
    .toBeGreaterThanOrEqual(-1);
});

test("the 769-980px band is covered too", async ({ page }) => {
  // The band an earlier 768px breakpoint left behind.
  await page.setViewportSize({ width: 900, height: 800 });
  await startFranchise(page);
  await expect(page.locator("#mobileNavToggle")).toBeVisible();
});

test("choosing a section closes the drawer", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await startFranchise(page);
  await page.locator("#mobileNavToggle").click();
  await expect(page.locator("#mobileNavToggle")).toHaveAttribute("aria-expanded", "true");

  await page.locator('[data-menu-group="team"] .menu-group-toggle').click();
  await page.locator('[data-tab="rosterTab"]').first().click();
  await expect(page.locator("#mobileNavToggle")).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator("#rosterTab")).toHaveClass(/active/);
});

test("six first-level groups expose fourteen destinations plus Team modes and Commissioner Mode", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await startFranchise(page);
  await page.locator("#mlFullViewBtn").click();
  await page.locator("#mobileNavToggle").click();

  const groups = page.locator("#sideMenu .menu-group-toggle:visible");
  await expect(groups).toHaveCount(6);
  await expect(groups).toHaveText(["Desk", "Team", "Market", "Draft", "League", "Club"]);
  await expect(page.locator("#sideMenu .menu-btn")).toHaveCount(14);
  await expect(page.locator("#sideMenu .menu-btn:visible")).toHaveCount(0);
  await expect(page.locator("body")).toHaveCSS("overflow", "hidden");

  for (const name of ["desk", "team", "market", "draft", "league", "club"]) {
    const group = page.locator(`[data-menu-group="${name}"]`);
    await group.locator(".menu-group-toggle").click();
    await expect(group.locator(".menu-group-toggle")).toHaveAttribute("aria-expanded", "true");
    await expect(group.locator(".menu-btn:visible")).not.toHaveCount(0);
  }
  await expect(page.locator("#mobileCommissionerNav")).toBeVisible();
  await page.locator("#mobileCommissionerNav").click();
  await expect(page.locator("#settingsTab")).toHaveClass(/active/);
  await expect(page.locator("#commissionerPanel")).toBeFocused();
  await expect(page.locator("#mobileNavToggle")).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator("body")).not.toHaveClass(/mobile-nav-open/);
});

test("drawer groups work by keyboard and keep focus inside until Escape", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 700 });
  await startFranchise(page);
  await page.locator("#mobileNavToggle").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator('[data-menu-group="desk"] .menu-group-toggle')).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.locator('[data-menu-group="team"] .menu-group-toggle')).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator('[data-menu-group="team"] .menu-group-toggle')).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Tab");
  await expect(page.locator("#tab-roster")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.locator("#mobileNavToggle")).toBeFocused();
  await expect(page.locator("#sideMenu")).toHaveAttribute("inert", "");
});

test("scrim and Escape both dismiss the drawer", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await startFranchise(page);
  const toggle = page.locator("#mobileNavToggle");

  await toggle.click();
  await page.mouse.click(700, 400);
  await expect(toggle).toHaveAttribute("aria-expanded", "false");

  await toggle.click();
  await page.keyboard.press("Escape");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
});

test("the decision deck owns the phone — no drawer on top of it", async ({ page }) => {
  // The collision earlier attempts kept hitting: the drawer stacks above the
  // deck overlay, so both visible at once would put a hamburger over a
  // full-screen replacement UI.
  await page.setViewportSize({ width: 390, height: 844 });
  await startFranchise(page);

  await expect(page.locator("body")).toHaveClass(/mobile-loop-active/);
  await expect(page.locator("#mobileLoopOverlay")).toBeVisible();
  await expect(page.locator("#mobileNavToggle")).toBeHidden();
});

test("leaving the deck via Full View reveals a closed drawer, not an open one", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await startFranchise(page);
  await expect(page.locator("#mobileLoopOverlay")).toBeVisible();

  await page.locator("#mlFullViewBtn").click();
  await expect(page.locator("#mobileLoopOverlay")).toBeHidden();

  const toggle = page.locator("#mobileNavToggle");
  await expect(toggle).toBeVisible();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
});
