import { expect, test } from "@playwright/test";

test("a guest compares deadline branches and reopens the local receipt", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/challenges.html?runtime=client");
  await page.getByRole("button", { name: "Open the offer" }).click();
  await expect(page.getByRole("button", { name: "Trade a Round 2 pick" })).toBeVisible({ timeout: 45_000 });
  await page.getByRole("button", { name: "Trade a Round 2 pick" }).click();
  await expect(page.getByRole("heading", { name: "Deal accepted" })).toBeVisible({ timeout: 45_000 });
  await page.getByRole("button", { name: "Keep your picks" }).click();
  await expect(page.getByRole("heading", { name: "Held your picks" })).toBeVisible({ timeout: 45_000 });
  await page.reload();
  await page.getByRole("button", { name: "Open the offer" }).click();
  await expect(page.locator("#deadlinePracticeReceipts article")).toHaveCount(2, { timeout: 45_000 });
  const recoveryKeys = await page.evaluate(() => Object.keys(sessionStorage).filter(key => key.startsWith("vsfgm:client-session")));
  expect(recoveryKeys).toEqual([]);
});
