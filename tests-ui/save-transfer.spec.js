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

test("a league is sent under a one-time code and received back through the panel", async ({ page }) => {
  test.setTimeout(240_000);
  const held = new Map();
  const seen = [];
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

  // Receive: the same code, typed in lower case, brings the league back and is used up.
  await panel.locator("#saveTransferCodeInput").fill(typed.toLowerCase());
  await panel.locator('[data-testid="save-transfer-receive"]').click();
  await expect(panel.locator("#saveTransferStatus")).toContainText("League received", { timeout: 120_000 });
  expect(held.size).toBe(0);
  expect(seen.filter((entry) => entry.startsWith("POST")).length).toBe(1);
  expect(seen.filter((entry) => entry.startsWith("GET")).length).toBe(1);
  await expect(page.locator("#statusChip")).toContainText("Ready", { timeout: 60_000 });

  // A second use of the code finds nothing and the panel does not claim success.
  await panel.locator("#saveTransferCodeInput").fill(typed);
  await panel.locator('[data-testid="save-transfer-receive"]').click();
  await expect.poll(() => seen.filter((entry) => entry.startsWith("GET")).length, { timeout: 60_000 }).toBe(2);
  await expect(panel.locator("#saveTransferCodeInput")).toHaveValue(typed);
});
