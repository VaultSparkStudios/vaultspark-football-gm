import { expect, test } from "@playwright/test";
import { createPlayScenario, readDashboard } from "./helpers/weekly-scenarios.js";
import { formatRecord } from "../src/stats/teamRecord.js";

test("the Co-GM proposal is reviewed locally and can only stage a human choice", async ({ page, context, baseURL }) => {
  test.setTimeout(120_000);
  const appOrigin = new URL(baseURL).origin;
  const outside = [];
  await context.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin === appOrigin) return route.continue();
    outside.push(`${route.request().method()} ${url.origin}${url.pathname}`);
    return route.abort();
  });
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.setViewportSize({ width: 390, height: 844 });
  await createPlayScenario(page);
  await page.getByRole("button", { name: "Skip for now" }).click();
  for (let step = 0; step < 7; step++) {
    const state = await readDashboard(page);
    const pending = state.gmDecisionQueue?.[0];
    const response = await page.request.post("/api/advance-week", { data: {
      count: 1,
      ...(pending ? { gmDecisionChoice: { decisionId: pending.id, choiceId: pending.options[0].id,
        occurrenceKey: pending.occurrenceKey, week: state.currentWeek } } : {})
    } });
    expect(response.ok(), await response.text()).toBe(true);
  }
  const before = await readDashboard(page);
  expect(before.currentWeek).toBe(8);
  const standing = before.latestStandings.find(({ team }) => team === before.controlledTeamId);
  expect(standing.wins + standing.losses + (standing.ties || 0)).toBeGreaterThan(0);
  await page.reload();
  await expect(page.locator("#statusChip")).toContainText("Ready");
  const digest = page.getByRole("button", { name: "Jump Back In" });
  await expect(digest).toBeVisible();
  await digest.click();
  const decline = page.locator("#firstDebriefDecline");
  if (await decline.isVisible()) await decline.click();
  await page.getByRole("button", { name: "Full View" }).click();

  await page.getByText("Co-GM Brief", { exact: false }).filter({ hasText: "Bring your own AI" }).click();
  await page.getByText("Review an assistant proposal", { exact: true }).click();
  const status = page.locator("#coGmProposalStatus");
  await page.getByRole("button", { name: "Copy proposal request" }).click();
  await expect(status).toHaveText("Proposal request copied.");
  const request = await page.evaluate(() => navigator.clipboard.readText());
  const response = JSON.parse(request.split("\n")[1]);
  const choice = JSON.parse(request.split("\n")[2]).choices[0];
  const json = page.getByLabel("Proposal JSON");
  await json.fill(JSON.stringify({ ...response, choiceId: choice.id, context: { ...response.context, week: before.currentWeek - 1 } }));
  await page.getByRole("button", { name: "Preview proposal" }).click();
  await expect(status).toContainText("different decision or week");
  await json.fill(JSON.stringify({ ...response, choiceId: choice.id }));
  await page.getByRole("button", { name: "Preview proposal" }).click();
  await expect(status).toContainText(choice.label);
  expect((await readDashboard(page)).gmDecisionLedger).toEqual(before.gmDecisionLedger);
  await page.getByRole("button", { name: "Open decision", exact: true }).click();
  await expect(page.locator("#gmDecisionModal")).toContainText(`end of Week ${before.settings.tradeDeadlineWeek}`);
  await expect(page.locator("#gmDecisionModal")).toContainText(`Record: ${formatRecord(standing)}`);
  const option = page.locator("#gmDecisionOptions .gm-decision-option", { hasText: "Assistant suggestion" });
  await expect(option).toContainText(choice.label);
  await option.click();
  await expect(page.locator("#franchiseCommandCenter")).toContainText("Weekly plan staged");
  const after = await readDashboard(page);
  expect(after.currentWeek).toBe(before.currentWeek);
  expect(after.gmDecisionLedger).toEqual(before.gmDecisionLedger);
  const community = "https://api-franchise-architect-football.vaultsparkstudios.com/community/v1";
  const censusTraffic = new Set([`GET ${community}/snapshot`, `GET ${community}/pulse`, `POST ${community}/pulse`]);
  expect(outside.filter(request => !censusTraffic.has(request))).toEqual([]);
  await test.info().attach("blocked-external-requests", {
    body: JSON.stringify(outside, null, 2),
    contentType: "application/json"
  });
});
