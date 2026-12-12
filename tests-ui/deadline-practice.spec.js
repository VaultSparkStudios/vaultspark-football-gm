import { expect, test } from "@playwright/test";

test("a guest compares deadline branches and reopens the local receipt", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    document.addEventListener("DOMContentLoaded", () => {
      const revision = document.createElement("meta");
      revision.name = "vsfgm-source-revision";
      revision.content = "0123456789012345678901234567890123456789";
      document.head.append(revision);
    });
  });
  await page.goto("/challenges.html?runtime=client");
  await page.getByRole("button", { name: "Open the offer" }).click();
  await expect(page.getByRole("button", { name: "Trade a Round 2 pick" })).toBeVisible({ timeout: 45_000 });
  await page.getByRole("button", { name: "Trade a Round 2 pick" }).click();
  await expect(page.getByRole("heading", { name: "Deal accepted" })).toBeVisible({ timeout: 45_000 });
  await page.getByRole("button", { name: "Keep your picks" }).click();
  await expect(page.getByRole("heading", { name: "Held your picks" })).toBeVisible({ timeout: 45_000 });
  await expect(page.locator("#deadlinePracticeReceipts article").filter({ hasText: "Deal accepted" })).toContainText("Kept the second-round pick · No");
  await expect(page.locator("#deadlinePracticeReceipts article").filter({ hasText: "Held your picks" })).toContainText("Kept all starting cap room · Yes");
  await page.reload();
  await page.getByRole("button", { name: "Open the offer" }).click();
  await expect(page.locator("#deadlinePracticeReceipts article")).toHaveCount(2, { timeout: 45_000 });
  const recoveryKeys = await page.evaluate(() => Object.keys(sessionStorage).filter(key => key.startsWith("vsfgm:client-session")));
  expect(recoveryKeys).toEqual([]);
});

test("an unidentified practice build runs without build discovery or saved receipts", async ({ page }) => {
  const discoveryRequests = [];
  page.on("request", request => {
    if (new URL(request.url()).pathname === "/_health") discoveryRequests.push(request.url());
  });
  await page.goto("/challenges.html?runtime=client");
  await page.getByRole("button", { name: "Open the offer" }).click();
  await page.getByRole("button", { name: "Keep your picks" }).click({ timeout: 45_000 });
  await expect(page.getByRole("heading", { name: "Held your picks" })).toBeVisible({ timeout: 45_000 });
  expect(await page.evaluate(() => Object.keys(localStorage).filter(key => key.includes("deadline")))).toEqual([]);
  expect(discoveryRequests).toEqual([]);
});
