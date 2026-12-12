import { test, expect } from "@playwright/test";

/**
 * Browser coverage for "Move to Another Device".
 *
 * The routes and the encryption are proved at node level
 * (test/daily-board-save-transfer.test.js). What only a real browser can prove
 * is the wiring: the panel module is imported on demand, the browser's own
 * crypto and compression produce an upload, and a typed code brings the league
 * back through the game's import path. The transfer service is stood in for by
 * a route handler that holds whatever bytes the page uploads; nothing leaves
 * the test machine.
 */

async function startFranchise(page) {
  await page.goto("/");
  await expect(page.locator("#setupStatus")).toContainText("Ready", { timeout: 20_000 });
  await page.click("#advanced > .setup-details-toggle");
  await page.selectOption("#modeInput", "play");
  await page.selectOption("#teamSelect", "BUF");
  await page.selectOption("#rulesPresetInput", "standard");
  await page.click("#createLeagueBtn");
  await expect(page).toHaveURL(/\/game\.html$/, { timeout: 45_000 });
  await expect(page.locator("#statusChip")).toContainText("Ready", { timeout: 60_000 });
  const skip = page.locator("#tutSkipBtn");
  if (await skip.isVisible({ timeout: 5_000 }).catch(() => false)) await skip.click();
  await expect(page.locator(".tutorial-overlay")).toHaveCount(0);
  const fullView = page.locator("#mlFullViewBtn");
  if (await fullView.isVisible().catch(() => false)) await fullView.click();
}

test("receiving a one-time transfer requires consent before replacing a different league", async ({ page }) => {
  test.setTimeout(240_000);
  const held = new Map();
  const seen = [];
  const collectionGate = Promise.withResolvers();
  const countRequests = (method) => seen.filter((entry) => entry.startsWith(`${method} `)).length;
  let interruptedImport = false;
  await page.route("**/api/snapshot/import", async (route) => {
    if (route.request().postDataJSON()?.beforeTransfer && !interruptedImport) {
      interruptedImport = true;
      return route.fulfill({ status: 409, json: { ok: false, error: "Pause before replacing your league." } });
    }
    return route.continue();
  });
  await page.route("**/community/v1/transfer/*", async (route) => {
    const request = route.request();
    const id = new URL(request.url()).pathname.split("/").pop();
    seen.push(`${request.method()} ${id}`);
    const cors = { "access-control-allow-origin": "*" };
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" } });
    if (request.method() === "POST") {
      held.set(id, request.postDataBuffer());
      return route.fulfill({ status: 201, headers: cors, contentType: "application/json", body: JSON.stringify({ expiresAt: "2099-01-01T00:00:00.000Z", ttlSeconds: 3600 }) });
    }
    if (countRequests("GET") === 1) await collectionGate.promise;
    const payload = held.get(id);
    held.delete(id);
    if (!payload) return route.fulfill({ status: 404, headers: cors, contentType: "application/json", body: JSON.stringify({ error: "No save is waiting under that code. Codes work once and last an hour." }) });
    return route.fulfill({ status: 200, headers: { ...cors, "cache-control": "no-store" }, contentType: "application/octet-stream", body: payload });
  });

  await startFranchise(page);
  await page.evaluate(() => document.querySelector('[data-tab="gmProfileTab"]').click());
  const profile = page.locator("#gmProfileTab");
  await expect(profile).toHaveClass(/active/);
  await expect(profile).not.toHaveAttribute("aria-busy", "true", { timeout: 30_000 });

  // The panel is not in the page until it is asked for.
  await expect(page.locator("#saveTransferPanel")).toHaveCount(0);
  await profile.locator('[data-testid="save-transfer-btn"]').click();
  const panel = page.locator("#saveTransferPanel");
  await expect(panel).toBeVisible({ timeout: 20_000 });
  await expect(panel).toContainText("encrypted in your browser");

  // Send: the page shows a code, and what it uploaded is the sealed format, not readable JSON.
  await panel.locator('[data-testid="save-transfer-send"]').click();
  const code = panel.locator('[data-testid="save-transfer-code"]');
  await expect(code).toHaveText(/^[2-9A-Z]{4}-[2-9A-Z]{4}-[2-9A-Z]{4}$/, { timeout: 90_000 });
  expect(held.size).toBe(1);
  const [[id, sealed]] = [...held.entries()];
  expect(id).toMatch(/^[0-9a-f]{32}$/);
  expect(sealed.subarray(0, 4).toString("latin1")).toBe("FAT1");
  expect(sealed.length).toBeGreaterThan(1000);
  expect(sealed.includes(Buffer.from('"teams"'))).toBe(false);
  const typed = (await code.textContent()).trim();
  expect(id).not.toContain(typed.replace(/-/g, "").toLowerCase());

  await page.evaluate(async () => {
    const { api } = await import("./lib/appState.js");
    await api("/api/new-league", { method: "POST", body: { seed: 118, startYear: 2026, controlledTeamId: "MIA", mode: "play" } });
    await (await import("./lib/gameFlow.js")).loadState();
  });
  const activeTeam = () => page.evaluate(async () => {
    const { api } = await import("./lib/appState.js");
    return (await api("/api/state")).controlledTeamId;
  });
  expect(await activeTeam()).toBe("MIA");

  const input = panel.locator("#saveTransferCodeInput");
  const receive = panel.getByTestId("save-transfer-receive");
  const confirmation = panel.locator("#saveTransferConfirmation");
  const cancel = confirmation.getByRole("button", { name: "Cancel" });
  const confirm = confirmation.getByRole("button", { name: "Replace League" });

  await input.fill("invalid");
  await receive.click();
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(confirmation).toBeHidden();
  await expect(input).toBeFocused();
  expect(countRequests("GET")).toBe(0);

  // Cancel through the safe default focus without sending the one-time request.
  await input.fill(typed.toLowerCase());
  await receive.click();
  await expect(confirmation).toContainText("Replace the open league?");
  await expect(cancel).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(confirmation).toBeHidden();
  await expect(receive).toBeFocused();
  await expect(input).toHaveValue(typed.toLowerCase());
  expect(countRequests("GET")).toBe(0);
  expect(held.size).toBe(1);
  expect(await activeTeam()).toBe("MIA");

  await receive.click();
  await confirm.click();
  try {
    await expect.poll(() => countRequests("GET")).toBe(1);
    await expect(receive).toBeDisabled();
    await expect(input).toBeDisabled();
    await expect(panel.getByTestId("save-transfer-send")).toBeDisabled();
    await expect(profile.getByTestId("save-transfer-btn")).toBeDisabled();
    await expect(profile.getByTestId("load-btn")).toBeDisabled();
    await expect(profile.locator("#importSnapshotBtn")).toBeDisabled();
  } finally {
    collectionGate.resolve();
  }
  await expect(panel.locator("#saveTransferStatus")).toContainText("Keep this page open to retry", { timeout: 120_000 });
  expect(await activeTeam()).toBe("MIA");
  expect(countRequests("GET")).toBe(1);
  const transferToggle = profile.getByTestId("save-transfer-btn");
  await transferToggle.click();
  await expect(panel).toHaveCount(0);
  await transferToggle.click();
  await expect(panel.locator("#saveTransferStatus")).toContainText("The incoming league is ready to import");
  await receive.click();
  await expect(confirmation).toContainText("league already downloaded in this tab");
  await confirm.click();
  await expect(panel.locator("#saveTransferStatus")).toContainText("League received", { timeout: 120_000 });
  expect(held.size).toBe(0);
  expect(countRequests("POST")).toBe(1);
  expect(countRequests("GET")).toBe(1);
  await expect(page.locator("#statusChip")).toContainText("Ready", { timeout: 60_000 });
  expect(await activeTeam()).toBe("BUF");

  const prior = await page.evaluate(async () => {
    const { api } = await import("./lib/appState.js");
    const { slots } = await api("/api/backups");
    return slots.find(({ slot }) => slot.startsWith("auto-before-transfer-"))?.slot || null;
  });
  expect(prior).toBeTruthy();

  // A second use of the code finds nothing and the panel does not claim success.
  await input.fill(typed);
  await receive.click();
  await confirm.click();
  await expect(panel.locator("#saveTransferStatus")).toContainText("No save is waiting under that code");
  expect(countRequests("GET")).toBe(2);
  await expect(input).toHaveValue(typed);
  expect(await activeTeam()).toBe("BUF");

  await page.evaluate(async (slot) => {
    const { api } = await import("./lib/appState.js");
    await api("/api/backups/load", { method: "POST", body: { slot } });
  }, prior);
  expect(await activeTeam()).toBe("MIA");
});

test("opening a save file confirms replacement and preserves the open league", async ({ page }, testInfo) => {
  test.setTimeout(180_000);
  await startFranchise(page);
  const apiGet = (route) => page.evaluate(async (path) => {
    const { api } = await import("./lib/appState.js");
    return api(path);
  }, route);
  const originSnapshot = (await apiGet("/api/snapshot/export")).snapshot;
  await page.getByTestId("tab-gm-profile").click();
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Export Snapshot" }).click()
  ]);
  expect(file.suggestedFilename()).toBe(`vsfgm-${originSnapshot.currentYear}-w${originSnapshot.currentWeek}-${originSnapshot.controlledTeamAbbrev}.json`);
  const path = testInfo.outputPath(file.suggestedFilename());
  await file.saveAs(path);

  await page.evaluate(async () => {
    const { api } = await import("./lib/appState.js");
    await api("/api/new-league", { method: "POST", body: { seed: 118, startYear: 2026, controlledTeamId: "MIA", mode: "play" } });
    await (await import("./lib/gameFlow.js")).loadState();
  });
  const priorTeam = (await apiGet("/api/state")).controlledTeamId;
  expect(priorTeam).toBe("MIA");
  const knownBackups = new Set((await apiGet("/api/backups")).slots.map(({ slot }) => slot));
  const input = page.locator("#snapshotImportInput");
  const importButton = page.getByRole("button", { name: "Import Snapshot" });
  const confirmation = page.getByRole("dialog", { name: "Replace the open league?" });
  const pickFile = async () => {
    await importButton.focus();
    await input.setInputFiles(path);
    await expect(confirmation).toContainText(file.suggestedFilename());
  };

  await pickFile();
  await expect(confirmation.getByRole("button", { name: "Cancel" })).toBeFocused();
  if (process.env.VERIFY_SAVE_IMPORT_PIXELS === "1") {
    for (const [name, width, height] of [["desktop", 1440, 1000], ["phone", 390, 844]]) {
      await page.setViewportSize({ width, height });
      for (const theme of ["dark", "light"]) {
        await page.evaluate(async (value) => (await import("./lib/themeCustomizer.js")).applyTheme(value), theme);
        await expect(confirmation.getByRole("button", { name: "Replace League" })).toBeVisible();
        await page.screenshot({ path: testInfo.outputPath(`save-confirmation-${name}-${theme}.png`), animations: "disabled" });
      }
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
  }
  await page.keyboard.press("Escape");
  await expect(confirmation).toBeHidden();
  await expect(importButton).toBeFocused();
  expect((await apiGet("/api/state")).controlledTeamId).toBe(priorTeam);
  expect((await apiGet("/api/backups")).slots.filter(({ slot }) => !knownBackups.has(slot))).toEqual([]);

  await pickFile();
  await confirmation.getByRole("button", { name: "Replace League" }).click();
  await expect.poll(async () => (await apiGet("/api/state")).controlledTeamId, { timeout: 60_000 }).toBe(originSnapshot.controlledTeamId);
  await expect(page.locator("#statusChip")).toContainText("Ready");
  const previous = (await apiGet("/api/backups")).slots.find(({ slot }) => slot.startsWith("auto-before-transfer-") && !knownBackups.has(slot));
  expect(previous).toBeTruthy();
  await page.goto("/");
  await expect(page.locator("#setupStatus")).toContainText("Ready");
  await page.getByText("Auto Backups", { exact: true }).click();
  await page.getByTestId("refresh-backups-btn").click();
  await page.locator(`[data-backup-resume="${previous.slot}"]`).click();
  await expect(page).toHaveURL(/\/game\.html/);
  await expect.poll(async () => (await apiGet("/api/state")).controlledTeamId).toBe(priorTeam);
});
