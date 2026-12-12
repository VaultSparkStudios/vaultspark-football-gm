import { test, expect } from "@playwright/test";
import { dailyObjective, isDailyHandle, summarizeDailyBoard } from "../public/lib/dailyChallengeContract.js";
import { formatChallengeScore } from "../public/lib/weeklyChallengeScoreContract.js";

/**
 * Browser coverage for Today's League and its shared board.
 *
 * The contract and the routes are proved at node level
 * (test/daily-board-save-transfer.test.js). What only a real browser can prove
 * is the wiring: the daily panel is imported on demand for a daily league, the
 * first season is scored, the score is posted under a generated callsign only
 * when Community Stats is on, and the board is drawn. The community service is
 * replaced by a fixture; no request leaves the test machine.
 */

const CONSENT_KEY = "fa:community-participation:v1";
const PARTICIPANT_KEY = "fa:community-participant:v1";
const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "Content-Type", "access-control-allow-methods": "GET,POST,DELETE,OPTIONS" };

async function communityFixture(page, { rejectScore = () => false } = {}) {
  const requests = [];
  const posted = [];
  await page.route("**/community/v1/**", async (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    const url = new URL(request.url());
    const path = url.pathname.split("/community/v1/")[1];
    const body = request.method() === "GET" ? null : request.postDataJSON();
    requests.push({ method: request.method(), path, body });
    const json = (status, payload) => route.fulfill({ status, headers: cors, contentType: "application/json", body: JSON.stringify(payload) });
    if (path === "capability") return json(201, { ok: true, capability: "fixture-daily-capability", expiresAt: new Date(Date.now() + 600_000).toISOString(), remainingUses: 16 });
    if (path === "daily/score") {
      if (rejectScore()) return json(503, { ok: false, error: "Board stopped accepting scores" });
      const best = dailyObjective(body.entry.day).max;
      posted.splice(0, posted.length, { ...body.entry, score: best });
      return json(202, { ok: true, accepted: 1, best });
    }
    if (path === "daily/board") {
      const day = url.searchParams.get("day");
      const objective = dailyObjective(day);
      const rival = { day, objective: objective.id, score: objective.max, handle: "Iron Falcon 47" };
      return json(200, summarizeDailyBoard(day, [rival, ...posted.filter((entry) => entry.day === day)]));
    }
    return json(202, { ok: true, accepted: 0, duplicates: 0 });
  });
  return requests;
}

async function startDailyLeague(page, { sharing }) {
  if (sharing) {
    await page.addInitScript(([consentKey, participantKey]) => {
      localStorage.setItem(consentKey, "participating");
      if (!localStorage.getItem(participantKey)) localStorage.setItem(participantKey, "fixture-browser-0123456789abcdef");
    }, [CONSENT_KEY, PARTICIPANT_KEY]);
  }
  await page.goto("/");
  await expect(page.locator("#setupStatus")).toContainText("Ready", { timeout: 20_000 });
  await page.evaluate(() => { document.getElementById("moreWaysToStart").open = true; });
  await page.locator("#dailyChallengeBtn").click();
  await expect(page.locator("#setupStatus")).toContainText("Your first season is scored");
  await page.click("#createLeagueBtn");
  await expect(page).toHaveURL(/\/game\.html(?:\?resume=tab)?$/, { timeout: 90_000 });
  await expect(page.locator("#statusChip")).toContainText("Ready", { timeout: 60_000 });
  const decline = page.locator("#firstDebriefDecline");
  if (await decline.isVisible({ timeout: 2_000 }).catch(() => false)) await decline.click();
  const skip = page.locator("#tutSkipBtn");
  if (await skip.isVisible({ timeout: 10_000 }).catch(() => false)) {
    await skip.click();
    await expect(page.locator(".tutorial-overlay")).toHaveCount(0);
  }
  await page.click('[data-testid="tab-settings"]');
  await expect(page.locator("#settingsTab")).not.toHaveAttribute("aria-busy", "true");
}

async function playFirstSeasonAndReturn(page) {
  const status = await page.evaluate(async () => {
    const response = await fetch("/api/advance-season", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ count: 1 }) });
    return response.status;
  });
  expect(status).toBe(200);
  await page.reload();
  await expect(page.locator("#statusChip")).toContainText("Ready", { timeout: 60_000 });
  await page.evaluate(async () => {
    await (await import("./lib/gameFlow.js")).activateTab("settingsTab");
    await (await import("./lib/weeklyChallengePanel.js")).syncWeeklyChallenge();
  });
}

test("with sharing on, the first season gets a shared best, and a rejected update remains visible beside the board", async ({ page }) => {
  test.setTimeout(300_000);
  let rejectScore = false;
  const requests = await communityFixture(page, { rejectScore: () => rejectScore });
  await startDailyLeague(page, { sharing: true });
  await expect(page.getByTestId("daily-challenge-goal")).toContainText("Today's League goal:");
  await expect(page.getByTestId("daily-challenge-state")).toContainText("Your score is counted when this first season ends.");
  expect(requests.filter((request) => request.path.startsWith("daily/"))).toEqual([]);

  await playFirstSeasonAndReturn(page);
  await expect(page.getByTestId("daily-challenge-result")).toContainText("Your score:", { timeout: 60_000 });
  const board = page.getByTestId("daily-challenge-board");
  await expect(board).toBeVisible({ timeout: 30_000 });
  const handle = (await page.getByTestId("daily-challenge-handle").textContent()).trim();
  expect(isDailyHandle(handle)).toBe(true);
  await expect(board.getByText(handle, { exact: true })).toBeVisible();
  await expect(board).toContainText("Iron Falcon 47");
  await expect(board.locator("tr.is-user")).toHaveCount(0);
  await expect(page.getByTestId("daily-challenge-board-line")).toContainText("2 GMs have posted a score");
  await expect(page.getByTestId("daily-challenge-board-line")).toContainText("not verified");

  // What was posted is the fixed shape and nothing else.
  const post = requests.filter((request) => request.path === "daily/score").at(-1);
  expect(Object.keys(post.body.entry).sort()).toEqual(["day", "handle", "objective", "score"]);
  expect(post.body.entry.handle).toBe(handle);
  expect(post.body.entry.objective).toBe(dailyObjective(post.body.entry.day).id);
  const receipt = page.getByTestId("daily-challenge-post-line");
  const best = formatChallengeScore(post.body.entry.objective, dailyObjective(post.body.entry.day).max);
  await expect(receipt).toContainText(`Your best shared score: ${best} under ${handle}.`);
  await expect(page.getByTestId("daily-challenge-board-line")).not.toContainText("Yours places");

  // A new callsign is generated, never typed, and replaces the listed name.
  await page.getByTestId("daily-challenge-reroll").click();
  await expect(page.getByTestId("daily-challenge-handle")).not.toHaveText(handle, { timeout: 30_000 });
  const next = (await page.getByTestId("daily-challenge-handle").textContent()).trim();
  expect(isDailyHandle(next)).toBe(true);
  await expect(board.getByText(next, { exact: true })).toBeVisible({ timeout: 30_000 });
  await expect(receipt).toContainText(`under ${next}.`);

  rejectScore = true;
  await page.getByTestId("daily-challenge-reroll").click();
  await expect(receipt).toContainText("could not be confirmed on the shared board", { timeout: 30_000 });
  await expect(page.getByTestId("daily-challenge-board-line")).toContainText("2 GMs have posted a score");
  await expect(board.getByText(next, { exact: true })).toBeVisible();
  await expect(board).toContainText("Iron Falcon 47");
  await expect(page.locator("#weeklyChallengeScore input")).toHaveCount(0);
});

test("with sharing off, the score is shown and nothing about it is sent", async ({ page }) => {
  test.setTimeout(300_000);
  const requests = await communityFixture(page);
  await startDailyLeague(page, { sharing: false });
  await expect(page.getByTestId("daily-challenge-state")).toContainText("Your score is counted when this first season ends.");
  await playFirstSeasonAndReturn(page);
  await expect(page.getByTestId("daily-challenge-result")).toContainText("Your score:", { timeout: 60_000 });
  await expect(page.getByTestId("daily-challenge-board-line")).toContainText("Turn on Community Stats");
  await expect(page.getByTestId("daily-challenge-handle")).toBeHidden();
  await expect(page.getByTestId("daily-challenge-reroll")).toBeHidden();
  await expect(page.getByTestId("daily-challenge-board")).toHaveCount(0);
  expect(requests.filter((request) => request.path.startsWith("daily/") || request.path === "capability")).toEqual([]);
});
