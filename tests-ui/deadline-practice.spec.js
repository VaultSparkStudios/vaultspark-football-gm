import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

const buildRevision = "0123456789012345678901234567890123456789";

function setBuildRevision(context) {
  return context.addInitScript(revision => {
    document.addEventListener("DOMContentLoaded", () => {
      const meta = document.createElement("meta");
      meta.name = "vsfgm-source-revision";
      meta.content = revision;
      document.head.append(meta);
    });
  }, buildRevision);
}

test("a guest compares deadline branches and reopens the local receipt", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await setBuildRevision(context);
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

test("the replay card and link use a selected branch and the receiving player chooses when to run it", async ({ page, context, browser }) => {
  test.setTimeout(120_000);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await setBuildRevision(context);
  await page.goto("/challenges.html?runtime=client&league=local-example");
  await page.getByRole("button", { name: "Open the offer" }).click();
  await page.getByRole("button", { name: "Keep your picks" }).click({ timeout: 45_000 });
  await expect(page.getByRole("heading", { name: "Held your picks" })).toBeVisible({ timeout: 45_000 });
  await page.getByRole("button", { name: "Run the other branches" }).click();
  await expect(page.locator("#deadlinePracticeReceipts article")).toHaveCount(3, { timeout: 55_000 });
  await expect(page.locator("#deadlinePracticeReceipts article").filter({ hasText: "Deal accepted" })).toContainText("Compared with holding");

  await page.getByLabel("Branch to share").selectOption("buy");
  await page.getByRole("button", { name: "Copy replay link" }).click();
  await expect(page.locator("#deadlineShareStatus")).toHaveText("Replay link copied.");
  const replay = new URL(await page.evaluate(() => navigator.clipboard.readText()));
  expect(replay.searchParams.get("branch")).toBe("buy");
  expect(replay.searchParams.get("build")).toBe(buildRevision);
  expect(replay.searchParams.get("league")).toBeNull();

  // The dev server does not apply the Pages image policy.
  await page.evaluate(() => {
    const policy = document.createElement("meta");
    policy.httpEquiv = "Content-Security-Policy";
    policy.content = "img-src 'self' data:";
    document.head.append(policy);
  });
  const [card] = await Promise.all([
    page.waitForEvent("download", { timeout: 15_000 }),
    page.getByRole("button", { name: "Download replay card" }).click()
  ]);
  expect(card.suggestedFilename()).toBe("deadline-practice-v1-buy.png");
  const png = await readFile(await card.path());
  expect(png.readUInt32BE(16)).toBe(1200);
  expect(png.readUInt32BE(20)).toBe(630);
  await test.info().attach("deadline-replay-card", { body: png, contentType: "image/png" });

  const receivingContext = await browser.newContext();
  try {
    await setBuildRevision(receivingContext);
    const receiver = await receivingContext.newPage();
    await receiver.goto(replay.href);
    await receiver.getByRole("button", { name: "Open the offer" }).click();
    await expect(receiver.locator("#deadlineReplayNotice")).toContainText("Shared branch · Buy at the asking price");
    await expect(receiver.locator("#deadlinePracticeReceipts article")).toHaveCount(0);
    await receiver.getByRole("button", { name: "Trade a Round 2 pick" }).click();
    const senderResult = page.locator("#deadlinePracticeReceipts article").filter({ hasText: "Deal accepted" });
    const recipientResult = receiver.locator("#deadlinePracticeReceipts article").filter({ hasText: "Deal accepted" });
    await expect(recipientResult.locator(".deadline-result-score")).toHaveText(await senderResult.locator(".deadline-result-score").textContent(), { timeout: 45_000 });
    await receiver.evaluate(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
    await receiver.getByRole("button", { name: "Copy replay link" }).click();
    await expect(receiver.getByRole("textbox", { name: "Replay link", exact: true })).toHaveValue(replay.href);
  } finally {
    await receivingContext.close();
  }
});
