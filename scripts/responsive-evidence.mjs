/**
 * Usage: node scripts/responsive-evidence.mjs
 *        EVIDENCE_VIEWPORT=mobile node scripts/responsive-evidence.mjs
 *        node scripts/responsive-evidence.mjs --help
 */

import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { chromium } from "@playwright/test";
import { resolveVisualGameReceipt } from "./lib/visual-game-receipt.mjs";
import { parseArtifactHeaderRules, resolveArtifactHeaders } from "./lib/edge-security-policy.mjs";
import { RESPONSIVE_TABS, selectResponsiveViewports, selectResponsiveScope, expectedResponsiveNames, responsiveCaptureFailures } from "./lib/responsive-evidence-contract.mjs";
import { prepareResponsiveOutputDirectory, publishResponsiveAggregateReport } from "./lib/responsive-evidence-aggregate.mjs";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(scriptDir, "..");
const staticDir = path.join(rootDir, "static");
const outputRoot = path.join(rootDir, "output", "playwright");
const host = "127.0.0.1";
const configuredViewports = [
  { name: "mobile", width: 390, height: 844 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "desktop", width: 1440, height: 1000 }
];
const evidenceThemes = ["dark", "light"];
let lazyStyleOnly = false;
const iterationEvidence = process.env.EVIDENCE_ITERATION === "1";
const lazyStyleSurfaces = ["tutorial-skip", "tutorial-identity", "tutorial-pressure", "tutorial-first-call", "tutorial-receipt", "advisor", "dynasty-timeline", "first-debrief", "moment-card", "return-digest"];
// Validate at execution time so --help remains a no-browser, no-write path.
let viewports = configuredViewports;
let persistProgress = async () => {};

async function recordCapture(records, entry, outputDir) {
  const bytes = await fs.readFile(path.join(outputDir, entry.file));
  records.push({ ...entry, sha256: createHash('sha256').update(bytes).digest('hex'), bytes: bytes.length, capturedAt: new Date().toISOString() });
  await persistProgress();
}
const contentTypes = {
  ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml"
};

async function exists(target) {
  try { await fs.access(target); return true; } catch { return false; }
}

async function sourceIdentity() {
  if (iterationEvidence && !lazyStyleOnly) throw new Error("EVIDENCE_ITERATION=1 is restricted to EVIDENCE_SCOPE=lazy-style; full evidence requires an immutable source revision.");
  const manifest = JSON.parse(await fs.readFile(path.join(staticDir, "deploy-manifest.json"), "utf8"));
  const provisionalWorktree = iterationEvidence && lazyStyleOnly && manifest.sourceRevision === "local-worktree";
  if (!provisionalWorktree && !/^[a-f0-9]{40}$/i.test(manifest.sourceRevision || "")) throw new Error("Static manifest lacks an immutable source revision. Provisional worktree evidence requires EVIDENCE_ITERATION=1 and EVIDENCE_SCOPE=lazy-style.");
  if (!/^[a-f0-9]{64}$/i.test(manifest.artifactFingerprint?.digest || "")) throw new Error("Static manifest lacks an immutable artifact fingerprint.");
  return { sourceRevision: manifest.sourceRevision, artifactFingerprint: manifest.artifactFingerprint };
}

async function sourceRevision() {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA.slice(0, 12);
  try {
    const head = (await fs.readFile(path.join(rootDir, ".git", "HEAD"), "utf8")).trim();
    const hash = head.startsWith("ref:")
      ? (await fs.readFile(path.join(rootDir, ".git", head.slice(5)), "utf8")).trim()
      : head;
    return `${hash.slice(0, 12)}-worktree`;
  } catch {
    return "local-worktree";
  }
}

async function createServer() {
  if (!(await exists(path.join(staticDir, "index.html")))) throw new Error("Missing static artifact. Run npm run build:pages first.");
  const artifactHeaderRules = parseArtifactHeaderRules(await fs.readFile(path.join(staticDir, "_headers"), "utf8"));
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url || "/", `http://${host}`);
      const relative = decodeURIComponent(url.pathname).replace(/^\/+/, "") || "index.html";
      const target = path.resolve(staticDir, relative);
      const safeTarget = target.startsWith(`${staticDir}${path.sep}`) ? target : path.join(staticDir, "404.html");
      const file = await exists(safeTarget) ? safeTarget : path.join(staticDir, "404.html");
      const data = await fs.readFile(file);
      res.writeHead(200, { ...resolveArtifactHeaders(artifactHeaderRules, url.pathname), "Content-Type": contentTypes[path.extname(file).toLowerCase()] || "application/octet-stream" });
      res.end(data);
    } catch (error) {
      res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      res.end(error.message || "Static artifact server failed.");
    }
  });
  await new Promise((resolve) => server.listen(0, host, resolve));
  const address = server.address();
  const baseUrl = `http://${host}:${address.port}/`;
  const policyWitnesses = [];
  try {
    const manifest = JSON.parse(await fs.readFile(path.join(staticDir, "deploy-manifest.json"), "utf8"));
    for (const pathname of ["/game.html", "/sw.js", ...(manifest.styleAsset ? [`/${manifest.styleAsset}`] : [])]) {
      const response = await fetch(new URL(pathname, baseUrl), { method: "HEAD" });
      const expected = resolveArtifactHeaders(artifactHeaderRules, pathname);
      const observed = Object.fromEntries(Object.keys(expected).map((key) => [key, response.headers.get(key)]));
      const ok = response.ok && Object.entries(expected).every(([key, value]) => observed[key] === value);
      policyWitnesses.push({ pathname, expected, observed, ok });
      if (!ok) throw new Error(`Evidence host does not serve the exact artifact headers at ${pathname}`);
    }
  } catch (error) {
    await new Promise((resolve) => server.close(resolve));
    throw error;
  }
  return { server, baseUrl, artifactHeaderRules, policyWitnesses };
}

async function monitorArtifactPolicy(context) {
  await context.addInitScript(() => {
    globalThis.__evidencePolicyViolations = [];
    document.addEventListener("securitypolicyviolation", (event) => {
      globalThis.__evidencePolicyViolations.push({ directive: event.effectiveDirective, blockedURI: event.blockedURI });
    });
  });
}

async function setTheme(page, theme) {
  await page.evaluate((value) => {
    localStorage.setItem("franchise-architect-theme", value);
    document.documentElement.dataset.theme = value;
    if (document.body) document.body.dataset.theme = value;
  }, theme);
  await page.waitForTimeout(150);
}

async function inspectSurface(page, selectors) {
  return page.evaluate((criticalSelectors) => {
    const parseRgb = (value) => (value.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
    const luminance = (rgb) => {
      const channels = rgb.map((value) => {
        const normalized = value / 255;
        return normalized <= 0.03928 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
    };
    const contrast = (foreground, background) => {
      const lighter = Math.max(luminance(parseRgb(foreground)), luminance(parseRgb(background)));
      const darker = Math.min(luminance(parseRgb(foreground)), luminance(parseRgb(background)));
      return (lighter + 0.05) / (darker + 0.05);
    };
    const bodyStyle = getComputedStyle(document.body);
    const controls = criticalSelectors.flatMap((selector) => [...document.querySelectorAll(selector)]).filter((element) => {
      const rect = element.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && getComputedStyle(element).visibility !== "hidden";
    }).map((element) => {
      const rect = element.getBoundingClientRect();
      return { selector: element.id ? `#${element.id}` : element.tagName, width: Math.round(rect.width), height: Math.round(rect.height) };
    });
    return {
      viewport: { width: innerWidth, height: innerHeight },
      documentWidth: document.documentElement.scrollWidth,
      overflowX: document.documentElement.scrollWidth > innerWidth + 1,
      bodyContrast: Number(contrast(bodyStyle.color, bodyStyle.backgroundColor).toFixed(2)),
      policyViolations: globalThis.__evidencePolicyViolations || [],
      overflowElements: [...document.querySelectorAll("body *")]
        .map((element) => {
          const rect = element.getBoundingClientRect();
          return { element, rect };
        })
          .filter(({ rect, element }) => rect.width > 0 && (rect.right > innerWidth + 1 || element.scrollWidth > Math.max(element.clientWidth + 1, innerWidth + 1)))
          .sort((a, b) => Math.max(b.rect.right, b.element.scrollWidth) - Math.max(a.rect.right, a.element.scrollWidth))
          .slice(0, 20)
        .map(({ element, rect }) => ({
          selector: element.id ? `#${element.id}` : `${element.tagName.toLowerCase()}.${[...element.classList].slice(0, 2).join(".")}`,
          width: Math.round(rect.width),
          right: Math.round(rect.right),
          scrollWidth: element.scrollWidth,
          clientWidth: element.clientWidth
        })),
      controls,
      undersizedControls: controls.filter((control) => control.width < 44 || control.height < 44)
    };
  }, selectors);
}

async function capture(page, outputDir, name, selectors, records) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(50);
  const audit = await inspectSurface(page, selectors);
  const file = `${name}.png`;
  await page.screenshot({ path: path.join(outputDir, file), fullPage: true });
  await recordCapture(records, { name, file, url: page.url(), ...audit }, outputDir);
}

async function captureViewport(page, outputDir, name, selectors, records) {
  const audit = await inspectSurface(page, selectors);
  const file = `${name}.png`;
  await page.screenshot({ path: path.join(outputDir, file), fullPage: false });
  await recordCapture(records, { name, file, url: page.url(), viewportCapture: true, ...audit }, outputDir);
}

async function captureElement(page, outputDir, name, selector, records) {
  const audit = await inspectSurface(page, []);
  const file = `${name}.png`;
  const element = page.locator(selector).first();
  await element.waitFor({ state: "visible" });
  await element.evaluate((node) => {
    node.scrollIntoView({ block: "center", inline: "nearest" });
    const target = node.getBoundingClientRect();
    for (const candidate of document.querySelectorAll("body *")) {
      if (candidate === node || node.contains(candidate) || candidate.contains(node)) continue;
      const style = getComputedStyle(candidate);
      if (style.position !== "sticky" && style.position !== "fixed") continue;
      const rect = candidate.getBoundingClientRect();
      const intersects = rect.left < target.right && rect.right > target.left
        && rect.top < target.bottom && rect.bottom > target.top;
      if (!intersects || rect.width <= 0 || rect.height <= 0 || style.visibility === "hidden") continue;
      candidate.dataset.evidencePriorVisibility = candidate.style.visibility || "__unset__";
      candidate.dataset.evidenceCaptureHidden = "true";
      candidate.style.setProperty("visibility", "hidden", "important");
    }
  });
  await page.waitForTimeout(100);
  try {
    await element.screenshot({ path: path.join(outputDir, file) });
  } finally {
    await page.evaluate(() => document.querySelectorAll("[data-evidence-capture-hidden]").forEach((candidate) => {
      const prior = candidate.dataset.evidencePriorVisibility;
      if (prior === "__unset__") candidate.style.removeProperty("visibility");
      else candidate.style.visibility = prior;
      delete candidate.dataset.evidencePriorVisibility;
      delete candidate.dataset.evidenceCaptureHidden;
    }));
  }
  await recordCapture(records, { name, file, url: page.url(), elementCapture: selector, ...audit }, outputDir);
}

async function measureSelectedTutorialTextContrast(page, screenshotPath) {
  if (!(await page.locator(".tutorial-choice.selected .choice-tip").count())) return [];
  const pngBase64 = (await fs.readFile(screenshotPath)).toString("base64");
  return page.evaluate(async (pngBase64) => {
    // The Opening Contract shows all three calls on one scrolling screen, so
    // only a selected tip that is actually in the captured frame — inside the
    // viewport and not under the sticky action bar — has pixels to measure.
    const tips = [...document.querySelectorAll(".tutorial-choice.selected .choice-tip")].filter((tip) => {
      const rect = tip.getBoundingClientRect();
      if (rect.height <= 0 || rect.top < 0 || rect.bottom > innerHeight || rect.left < 3) return false;
      const hit = document.elementFromPoint(rect.left + 1, rect.top + rect.height / 2);
      return Boolean(hit && tip.closest(".tutorial-choice").contains(hit));
    });
    if (!tips.length) return [];
    const bytes = Uint8Array.from(atob(pngBase64), (character) => character.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.drawImage(bitmap, 0, 0);
    const scaleX = bitmap.width / innerWidth;
    const scaleY = bitmap.height / innerHeight;
    const luminance = (rgb) => {
      const channels = rgb.map((value) => {
        const unit = value / 255;
        return unit <= 0.04045 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
    };
    const results = tips.map((tip) => {
      const style = getComputedStyle(tip);
      const foreground = (style.color.match(/[\d.]+/g) || []).map(Number);
      let opacity = foreground[3] ?? 1;
      for (let node = tip; node; node = node.parentElement) opacity *= Number(getComputedStyle(node).opacity);
      const rect = tip.getBoundingClientRect();
      // The choice padding beside each line contains the exact composited
      // backdrop, including the selection wash, modal gradient and scrim.
      // Sample outside glyphs at three heights; do not alter the rendered page.
      const samples = [rect.top + 1, rect.top + rect.height / 2, rect.bottom - 1].map((y) => {
        const x = Math.max(0, Math.min(bitmap.width - 1, Math.floor((rect.left - 3) * scaleX)));
        const pixelY = Math.max(0, Math.min(bitmap.height - 1, Math.floor(y * scaleY)));
        const background = [...context.getImageData(x, pixelY, 1, 1).data].slice(0, 3);
        const compositedText = foreground.slice(0, 3).map((value, index) => value * opacity + background[index] * (1 - opacity));
        const a = luminance(compositedText);
        const b = luminance(background);
        return { x, y: pixelY, background, contrast: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) };
      });
      const minimumContrast = Math.min(...samples.map((sample) => sample.contrast));
      return { selector: ".tutorial-choice.selected .choice-tip", fontSize: style.fontSize, foreground: style.color, opacity, samples, minimumContrast, requiredContrast: 4.5, ok: minimumContrast >= 4.5 };
    });
    bitmap.close();
    return results;
  }, pngBase64);
}

async function captureStyledSurface(page, outputDir, name, selector, records, { fixture = null, checks = [], action = null } = {}) {
  const element = page.locator(selector).first();
  await element.waitFor({ state: "visible" });
  await element.scrollIntoViewIfNeeded();
  if (action) await page.locator(action).scrollIntoViewIfNeeded();
  await element.evaluate((node) => {
    // A browser's scrollIntoView does not account for the real sticky topbar.
    // Position ordinary page surfaces below it without hiding or restyling it.
    let fixedAncestor = false;
    for (let parent = node; parent; parent = parent.parentElement) {
      if (getComputedStyle(parent).position === "fixed") { fixedAncestor = true; break; }
    }
    if (fixedAncestor) return;
    const header = document.querySelector(".game-topbar");
    const headerRect = header?.getBoundingClientRect();
    const top = headerRect && ["sticky", "fixed"].includes(getComputedStyle(header).position)
      ? Math.max(0, headerRect.bottom) + 12 : 12;
    const rect = node.getBoundingClientRect();
    if (rect.top < top || rect.bottom > innerHeight - 12) window.scrollBy(0, rect.top - top);
  });
  await page.waitForTimeout(100);
  const layout = await page.evaluate(({ selector, checks, action }) => {
    const root = document.querySelector(selector);
    const rect = root.getBoundingClientRect();
    let fixedAncestor = false;
    for (let parent = root; parent; parent = parent.parentElement) {
      if (getComputedStyle(parent).position === "fixed") { fixedAncestor = true; break; }
    }
    const header = document.querySelector(".game-topbar");
    const headerRect = header?.getBoundingClientRect();
    const visibleTop = !fixedAncestor && headerRect && ["sticky", "fixed"].includes(getComputedStyle(header).position)
      ? Math.max(0, headerRect.bottom) : 0;
    const fitsAvailableHeight = rect.height <= innerHeight - visibleTop - 12;
    const inspected = checks.map(({ selector: target, property, equals, min }) => {
      const node = document.querySelector(target);
      const value = node ? getComputedStyle(node)[property] : null;
      const ok = value != null && (equals == null || value === equals) && (min == null || parseFloat(value) >= min);
      return { selector: target, property, value, equals, min, ok };
    });
    let actionReachable = null;
    if (action) {
      const button = document.querySelector(action);
      const box = button.getBoundingClientRect();
      const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      actionReachable = Boolean(hit && (hit === button || button.contains(hit)));
    }
    return { width: rect.width, height: rect.height, left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, visibleTop, fitsAvailableHeight, fixedAncestor, viewportWidth: innerWidth, viewportHeight: innerHeight, inspected, actionReachable };
  }, { selector, checks, action });
  // No hidden occluders or forced actions: these frames show what a player can reach.
  await captureViewport(page, outputDir, name, action ? [action] : [], records);
  const record = records.at(-1);
  record.surface = selector;
  record.fixture = fixture;
  record.computedLayout = layout;
  record.smallTextContrast = await measureSelectedTutorialTextContrast(page, path.join(outputDir, record.file));
  record.styleFailures = [
    ...layout.inspected.filter((item) => !item.ok).map((item) => `${item.selector} ${item.property}=${item.value}`),
    ...(layout.width <= 0 || layout.height <= 0 || layout.left < -1 || layout.right > layout.viewportWidth + 1 ? ["surface is clipped outside the viewport"] : []),
    ...(layout.top < layout.visibleTop - 1 || (layout.fitsAvailableHeight && layout.bottom > layout.viewportHeight + 1) ? ["surface is vertically clipped or covered by the sticky header"] : []),
    ...(layout.actionReachable === false ? [`${action} is occluded`] : []),
    ...record.smallTextContrast.filter((item) => !item.ok).map((item) => `${item.selector} small-text contrast ${item.minimumContrast.toFixed(3)}:1 is below ${item.requiredContrast}:1`)
  ];
  await persistProgress();
}

const tutorialStyleChecks = [
  { selector: ".tutorial-overlay", property: "position", equals: "fixed" },
  { selector: ".tutorial-modal", property: "display", equals: "flex" },
  { selector: ".tutorial-modal", property: "paddingTop", min: 16 }
];

async function captureTutorialCompletion(browser, viewport, baseUrl, outputDir, records, runtimeErrors) {
  const context = await browser.newContext({ viewport });
  await monitorArtifactPolicy(context);
  const page = await context.newPage();
  page.on("pageerror", (error) => runtimeErrors.push({ viewport: viewport.name, type: "tutorial-completion", message: error.message }));
  try {
    await page.goto(baseUrl, { waitUntil: "networkidle" });
    await page.locator("#openLeagueOptionsBtn").click();
    await page.locator("#seedInput").fill("20260306");
    await page.locator("#createLeagueBtn").click();
    await page.waitForURL("**/game.html?resume=tab", { timeout: 90_000 });
    await page.locator("#tutSkipBtn").waitFor({ state: "visible" });
    // Capture the first decision before opening the optional club settings.
    for (const [step, choice] of [["first-call", "trust-scout"], ["identity", "balanced"], ["pressure", "balanced-mandate"]]) {
      const group = `.tutorial-group[data-step="${step}"]`;
      if (step === "identity") await page.locator("#tutorialClubSettings > summary").click();
      await page.locator(`${group} .tutorial-choice[data-choice="${choice}"]`).click();
      await page.locator(group).evaluate((node) => node.scrollIntoView({ block: "start" }));
      for (const theme of evidenceThemes) {
        await setTheme(page, theme);
        await captureStyledSurface(page, outputDir, `${viewport.name}-tutorial-${step}-${theme}`, group, records, { checks: tutorialStyleChecks, action: "#tutNextBtn" });
      }
    }
    await page.locator("#tutNextBtn").click();
    await page.locator(".tutorial-overlay").waitFor({ state: "detached", timeout: 30_000 });
    const receipt = await page.evaluate(async () => {
      const [{ state }, tutorial] = await Promise.all([import("./lib/appState.js"), import("./lib/tutorialCampaign.js")]);
      return { receipt: state.dashboard.startScenarioReceipt, tutorialState: tutorial.getTutorialState(state.dashboard) };
    });
    if (!receipt.receipt?.effects || receipt.tutorialState !== "done") throw new Error("Completed tutorial lacks its committed opening-contract receipt.");
    // There is no second dialog: the applied contract is shown on the Overview card.
    if (viewport.name === "mobile" && await page.locator("#mlFullViewBtn").isVisible().catch(() => false)) {
      await page.locator("#mlFullViewBtn").click();
      await page.waitForFunction(() => document.getElementById("mobileLoopOverlay")?.classList.contains("hidden"));
    }
    for (const theme of evidenceThemes) {
      await setTheme(page, theme);
      await captureStyledSurface(page, outputDir, `${viewport.name}-tutorial-receipt-${theme}`, "#openingContractCard", records, {
        checks: [{ selector: "#openingContractCard", property: "paddingTop", min: 10 }, { selector: ".opening-contract-timeline", property: "display", equals: "grid" }]
      });
      records.at(-1).tutorialReceipt = receipt;
    }
  } finally { await context.close(); }
}

async function captureLazyStyleFixtures(page, viewport, outputDir, records) {
  await selectGameTab(page, "overviewTab");
  await page.evaluate(async () => {
    const desk = await import("./lib/deskIslands.js");
    await desk.renderFrontOfficeAdvisor();
  });
  for (const theme of evidenceThemes) {
    await setTheme(page, theme);
    await captureStyledSurface(page, outputDir, `${viewport.name}-advisor-${theme}`, ".advisor-card", records, {
      checks: [{ selector: ".advisor-card", property: "display", equals: "grid" }, { selector: ".advisor-card", property: "paddingTop", min: 10 }]
    });
  }
  // The dynasty timeline and the share controls live in the GM Profile tab.
  await selectGameTab(page, "gmProfileTab");
  await page.evaluate(async () => {
    const [timeline, moment] = await Promise.all([import("./lib/dynastyTimeline.js"), import("./lib/momentCard.js")]);
    const mount = document.getElementById("dynastyTimelineContainer");
    timeline.mount(mount, { teamId: "BUF", seasons: [
      { year: 2026, record: "9-8", coachName: "Avery Stone", playoffRound: "wildcard", keyNote: "Render fixture: a rebuilding season." },
      { year: 2027, record: "12-5", coachName: "Avery Stone", champion: true, keyNote: "Render fixture: the championship season." }
    ] });
    const card = document.createElement("section");
    card.id = "momentCardEvidenceFixture";
    const heading = document.createElement("h3");
    heading.textContent = "Share a franchise moment · render fixture";
    card.append(heading);
    mount.after(card);
    moment.mountShareControl(card, { kind: "achievement", headline: "First playoff win", teamCode: "BUF", teamName: "Buffalo", stats: [{ label: "Season", value: "2027" }] });
  });
  await page.locator("#dynastyTimelineContainer [data-idx='1']").click();
  for (const theme of evidenceThemes) {
    await setTheme(page, theme);
    await captureStyledSurface(page, outputDir, `${viewport.name}-dynasty-timeline-${theme}`, ".dynasty-timeline", records, {
      fixture: "Two labelled synthetic seasons rendered by the shipped timeline module; no career outcome claimed.",
      checks: [{ selector: ".tl-nodes", property: "display", equals: "flex" }, { selector: ".tl-scroll-wrapper", property: "overflowX", equals: "auto" }]
    });
    await captureStyledSurface(page, outputDir, `${viewport.name}-moment-card-${theme}`, "#momentCardEvidenceFixture", records, {
      fixture: "Synthetic achievement sharing control mounted by the shipped module; no share transmitted.",
      checks: [{ selector: "#momentCardEvidenceFixture .moment-card-share", property: "display", equals: "inline-flex" }, { selector: "#momentCardEvidenceFixture button", property: "borderRadius", min: 100 }],
      action: "#momentCardEvidenceFixture button"
    });
  }
  await page.evaluate(async () => {
    const [{ state }, pulse] = await Promise.all([import("./lib/appState.js"), import("./lib/firstDebriefPulse.js")]);
    const values = new Map();
    const storage = { getItem: (key) => values.get(key) || null, setItem: (key, value) => values.set(key, value) };
    if (!pulse.maybePromptFirstDebriefPulse({ dashboard: state.dashboard, storage, minGames: 0 })) throw new Error("First-debrief fixture did not mount.");
  });
  const debrief = "#firstDebriefPulse";
  const card = `${debrief} .first-debrief-card`;
  const decline = `${debrief} #firstDebriefDecline`;
  for (const theme of evidenceThemes) {
    await setTheme(page, theme);
    await captureStyledSurface(page, outputDir, `${viewport.name}-first-debrief-${theme}`, card, records, {
      fixture: "Feedback prompt rendering with isolated in-memory storage; no answer, engagement, or cohort receipt generated.",
      checks: [{ selector: debrief, property: "position", equals: "fixed" }, { selector: card, property: "paddingTop", min: 16 }],
      action: decline
    });
  }
  await page.locator(decline).click();
}

async function captureReturnDigestFixture(page, viewport, outputDir, records) {
  await page.evaluate(async () => {
    const [{ state }, digestModule] = await Promise.all([import("./lib/appState.js"), import("./lib/returnDigest.js")]);
    const key = Object.keys(localStorage).find((entry) => entry.startsWith("franchise-architect-session-boundary:v3"));
    if (!key || !state.dashboard) throw new Error("Live return authority missing after game boot");
    const prior = JSON.parse(localStorage.getItem(key));
    prior.timestamp = Date.now() - (8 * 60 * 60 * 1000);
    prior.week = Number(prior.week || 0) - 1;
    prior.chapterId = "visual-qa-prior-chapter";
    const digest = digestModule.buildReturnDigest(state.dashboard, prior);
    if (!digest) throw new Error("Live dashboard did not produce a visual return digest");
    digestModule.renderReturnDigest(digest, null, {});
  });
  await page.locator(".return-digest-overlay").waitFor({ state: "visible" });
  for (const theme of evidenceThemes) {
    await setTheme(page, theme);
    await captureStyledSurface(page, outputDir, `${viewport.name}-return-digest-${theme}`, ".return-digest-card", records, {
      fixture: "Live dashboard with a synthetic eight-hour prior boundary; no returning player/cohort claimed.",
      checks: [{ selector: ".return-digest-overlay", property: "position", equals: "fixed" }, { selector: ".return-digest-card", property: "paddingTop", min: 16 }],
      action: '.return-digest-actions button[data-action="dismiss"]'
    });
  }
  await page.locator('.return-digest-actions button[data-action="dismiss"]').click();
}

async function selectGameTab(page, tabId) {
  const teamSubmode = tabId === "depthTab";
  const tab = page.locator(`#sideMenu [data-tab="${teamSubmode ? "rosterTab" : tabId}"]`).first();
  if (await tab.count() !== 1) throw new Error(`Missing responsive-evidence tab authority: ${tabId}`);
  const navToggle = page.locator("#mobileNavToggle");
  const drawerMode = await navToggle.isVisible().catch(() => false);
  if (drawerMode) {
    await navToggle.click();
    await page.waitForFunction(() => document.body.classList.contains("mobile-nav-open"));
    const group = await tab.evaluate((node) => node.closest("[data-menu-group]")?.getAttribute("data-menu-group"));
    if (group) {
      const groupToggle = page.locator(`#sideMenu [data-menu-group="${group}"] .menu-group-toggle`);
      if (await groupToggle.getAttribute("aria-expanded") !== "true") await groupToggle.click();
    }
  }
  await tab.click();
  if (drawerMode) {
    await page.waitForFunction(() => !document.body.classList.contains("mobile-nav-open"));
    await page.waitForTimeout(320);
  }
  if (teamSubmode) await page.locator("#rosterTab [data-team-mode='depthTab']").click();
  await page.waitForFunction((id) => document.getElementById(id)?.classList.contains("active"), tabId);
  await page.waitForFunction((id) => !document.getElementById(id)?.hasAttribute("aria-busy"), tabId);
  // The Desk keeps three of its four groups collapsed; the captures cover every panel.
  if (tabId === "overviewTab") await page.evaluate(() => { for (const group of document.querySelectorAll("details.desk-group")) group.open = true; });
}

let activeAttempt = null;
async function main() {
  try { await runEvidence(); }
  catch (error) {
    if (activeAttempt) {
      await persistProgress({ status: 'failed', complete: false, failures: [...activeAttempt.failures, error.message || 'Responsive capture interrupted'], errorReceipt: error.receipt || null });
    }
    throw error;
  }
}

async function runEvidence() {
  viewports = selectResponsiveViewports(process.env.EVIDENCE_VIEWPORT);
  lazyStyleOnly = selectResponsiveScope(process.env.EVIDENCE_SCOPE) === 'lazy-style';
  const identity = await sourceIdentity();
  const revision = identity.sourceRevision;
  const shard = process.env.EVIDENCE_VIEWPORT === undefined ? null : { viewport: viewports[0].name, expectedShards: 3 };
  const outputDir = path.join(outputRoot, `responsive-${revision.replace(/[^a-z0-9._-]/gi, "-")}${shard ? `-${shard.viewport}` : ''}${lazyStyleOnly ? "-lazy-style" : ""}${iterationEvidence ? "-iteration" : ""}`);
  const outputRelative = path.relative(outputRoot, path.resolve(outputDir));
  if (!outputRelative || path.isAbsolute(outputRelative) || outputRelative === '..' || outputRelative.startsWith(`..${path.sep}`)) throw new Error('Responsive output escaped its in-project evidence directory.');
  await prepareResponsiveOutputDirectory(outputDir);
  await fs.rm(outputDir, { recursive: true, force: true });
  await fs.mkdir(outputDir, { recursive: true });
  const records = [];
  const runtimeErrors = [];
  const started = Date.now();
  const timings = { startedAt: new Date(started).toISOString(), completedAt: null, durationMs: 0, viewports: [] };
  const requiredNames = viewports.flatMap((viewport) => expectedResponsiveNames(viewport.name, { scope: lazyStyleOnly ? 'lazy-style' : 'full' }));
  activeAttempt = {
    schemaVersion: '1.0', kind: iterationEvidence ? 'provisional-rendered-evidence' : 'immutable-rendered-evidence',
    sourceRevision: revision, artifact: 'static', artifactFingerprint: identity.artifactFingerprint, shard,
    viewports, timings, captures: records, runtimeErrors, policyWitnesses: [], failures: [], status: 'running', complete: false,
    coverage: { scope: lazyStyleOnly ? 'lazy-style' : 'full', themes: evidenceThemes, tabs: RESPONSIVE_TABS, requiredCaptures: requiredNames.length, completedRequiredCaptures: 0 }
  };
  persistProgress = async (patch = {}) => {
    Object.assign(activeAttempt, patch);
    const observedAt = Date.now();
    timings.durationMs = observedAt - started;
    if (activeAttempt.status !== 'running') timings.completedAt = new Date(observedAt).toISOString();
    for (const timing of timings.viewports) if (!timing.complete) timing.durationMs = observedAt - Date.parse(timing.startedAt);
    const seen = new Set(records.map((record) => record.name));
    activeAttempt.coverage.completedRequiredCaptures = requiredNames.filter((name) => seen.has(name)).length;
    activeAttempt.generatedAt = new Date().toISOString();
    await publishResponsiveAggregateReport(outputDir, activeAttempt);
  };
  await persistProgress();
  const { server, baseUrl, artifactHeaderRules, policyWitnesses } = await createServer();
  let browser;
  try {
    activeAttempt.policyWitnesses = policyWitnesses;
    await persistProgress();
    browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {}) });
  }
  catch (error) { await new Promise((resolve) => server.close(resolve)); throw error; }

  try {
    for (const viewport of viewports) {
      const viewportStarted = Date.now();
      const viewportTiming = { name: viewport.name, startedAt: new Date(viewportStarted).toISOString(), durationMs: 0, complete: false };
      const finishViewportTiming = () => {
        const completed = Date.now();
        Object.assign(viewportTiming, { durationMs: completed - viewportStarted, completedAt: new Date(completed).toISOString(), complete: true });
      };
      timings.viewports.push(viewportTiming);
      await persistProgress();
      const context = await browser.newContext({ viewport });
      await monitorArtifactPolicy(context);
      const page = await context.newPage();
      page.on("pageerror", (error) => runtimeErrors.push({ viewport: viewport.name, type: "pageerror", message: error.message }));
      await page.goto(baseUrl, { waitUntil: "networkidle" });
      await page.evaluate(() => localStorage.clear());
      await page.reload({ waitUntil: "networkidle" });
      await page.waitForSelector("#instantStartBtn");
      for (const theme of evidenceThemes) {
        await setTheme(page, theme);
        await capture(page, outputDir, `${viewport.name}-setup-${theme}`, ["#instantStartBtn", "#themeToggleBtn"], records);
      }

      await setTheme(page, "dark");
      await page.locator("#openLeagueOptionsBtn").click();
      await page.locator("#seedInput").fill("20260306");
      await page.click("#createLeagueBtn");
      await page.waitForURL("**/game.html?resume=tab", { timeout: 90_000 });
      await page.waitForSelector("#statusChip");
      await page.waitForFunction(() => !/loading/i.test(document.getElementById("topMetaText")?.textContent || "Loading"));
      await page.waitForFunction(() => /^ready/i.test(document.getElementById("statusChip")?.textContent || ""));
      const tutorialVisible = await page.locator(".tutorial-overlay").isVisible().catch(() => false);
      if (!tutorialVisible) throw new Error(`First-run tutorial is not visible at ${viewport.name}`);
      for (const theme of evidenceThemes) {
        await setTheme(page, theme);
        await capture(page, outputDir, `${viewport.name}-game-dialog-${theme}`, ["#tutSkipBtn"], records);
        await captureStyledSurface(page, outputDir, `${viewport.name}-tutorial-skip-${theme}`, ".tutorial-modal", records, { checks: tutorialStyleChecks, action: "#tutSkipBtn" });
      }
      const skip = page.locator("#tutSkipBtn");
      await skip.click();
      await page.locator(".tutorial-overlay").waitFor({ state: "detached" });
      const skipped = await page.evaluate(async () => {
        const [{ state }, tutorial] = await Promise.all([import("./lib/appState.js"), import("./lib/tutorialCampaign.js")]);
        return { tutorialState: tutorial.getTutorialState(state.dashboard), committed: Boolean(state.dashboard.startScenarioReceipt) };
      });
      if (skipped.tutorialState !== "deferred" || skipped.committed) throw new Error("Normal tutorial Skip did not preserve an uncommitted, deferred opening contract.");
      for (const record of records.filter((entry) => entry.name.startsWith(`${viewport.name}-tutorial-skip-`))) record.tutorialReceipt = skipped;
      if (lazyStyleOnly) {
        if (viewport.name === "mobile") {
          await page.locator("#mlFullViewBtn").click();
          await page.waitForFunction(() => document.getElementById("mobileLoopOverlay")?.classList.contains("hidden"));
        }
        await captureLazyStyleFixtures(page, viewport, outputDir, records);
        await captureReturnDigestFixture(page, viewport, outputDir, records);
        await context.close();
        await captureTutorialCompletion(browser, viewport, baseUrl, outputDir, records, runtimeErrors);
        finishViewportTiming();
        await persistProgress();
        continue;
      }

      await page.evaluate(async () => {
        const [{ state }, overview] = await Promise.all([
          import("./lib/appState.js"),
          import("./lib/tabOverview.js")
        ]);
        state.dashboard.gmLegacy = {
          ...(state.dashboard.gmLegacy || {}),
          mastery: {
            focus: {
              pathId: "stewardship",
              label: "Franchise Stewardship",
              source: "player-authored",
              reason: "You selected this path from the canonical mastery portfolio.",
              nextMilestone: "Raise cap discipline at season close."
            }
          }
        };
        overview.renderOverview();
      });

      if (viewport.name === "mobile") {
        await page.evaluate(async () => {
          const [{ state }, mobile] = await Promise.all([
            import("./lib/appState.js"),
            import("./lib/mobileLoop.js")
          ]);
          state.dashboard.gmLegacy = {
            ...(state.dashboard.gmLegacy || {}),
            mastery: {
              focus: {
                pathId: "stewardship",
                label: "Franchise Stewardship",
                source: "player-authored",
                reason: "You selected this path from the canonical mastery portfolio.",
                nextMilestone: "Raise cap discipline at season close."
              }
            }
          };
          mobile.renderMobileOverlay(state, () => {});
        });
        for (const theme of evidenceThemes) {
          await setTheme(page, theme);
          await captureElement(page, outputDir, viewport.name + "-architect-objective-" + theme, ".ml-architect-objective", records);
          await capture(page, outputDir, `${viewport.name}-game-loop-${theme}`, ["#mlAdvanceWeekBtn", "#mlFullViewBtn", ".ml-pressure-card"], records);
        }
        await page.locator("#mlFullViewBtn").click();
        await page.waitForFunction(() => document.getElementById("mobileLoopOverlay")?.classList.contains("hidden"));
      }

      if (viewport.name !== "desktop") {
        const navToggle = page.locator("#mobileNavToggle");
        for (const theme of evidenceThemes) {
          await setTheme(page, theme);
          await navToggle.click();
          await page.waitForFunction(() => document.body.classList.contains("mobile-nav-open"));
          // The drawer animates for 280ms. A class-level or wall-clock wait can
          // still freeze a misleading mid-transition screenshot when a busy CI
          // runner throttles animation frames, so poll the rendered geometry.
          await page.waitForFunction(
            () => (document.getElementById("sideMenu")?.getBoundingClientRect().x ?? -999) >= -0.25,
            null,
            { timeout: 5_000 }
          );
          const drawerX = await page.locator("#sideMenu").evaluate((node) => node.getBoundingClientRect().x);
          if (drawerX < -1) {
            throw new Error(`${viewport.name} ${theme} nav drawer did not settle on-screen (x=${drawerX})`);
          }
          const deskGroup = page.locator('#sideMenu [data-menu-group="desk"] .menu-group-toggle');
          if (await deskGroup.getAttribute("aria-expanded") !== "true") await deskGroup.click();
          await captureViewport(
            page,
            outputDir,
            `${viewport.name}-nav-drawer-${theme}`,
            ["#mobileNavToggle", "#sideMenu .menu-btn"],
            records
          );
          await page.keyboard.press("Escape");
          await page.waitForFunction(() => !document.body.classList.contains("mobile-nav-open"));
          await page.waitForTimeout(320);
        }
      }

      for (const theme of evidenceThemes) {
        await setTheme(page, theme);
        for (const { id: tabId, label } of RESPONSIVE_TABS) {
          await selectGameTab(page, tabId);
          if (tabId === "draftTab") {
            await page.evaluate(async () => {
              const [{ state }, draftUi] = await Promise.all([
                import("./lib/appState.js"),
                import("./lib/tabDraft.js")
              ]);
              const teamId = state.dashboard?.controlledTeamId || "BUF";
              state.draftState = {
                currentPick: 18,
                totalPicks: 224,
                completed: false,
                order: Array.from({ length: 224 }, (_, index) => index === 17 ? teamId : "MIA"),
                slots: Array.from({ length: 224 }, (_, index) => ({ round: Math.floor(index / 32) + 1, teamId: index === 17 ? teamId : "MIA" })),
                selections: [{ pick: 17, round: 1, teamId: "MIA", player: "Jordan Vale", pos: "WR" }],
                available: [{ id: "visual-edge", name: "Malik North", position: "EDGE", age: 21, heightInches: 76, weightLbs: 251, overall: 77, potential: 92, scouting: { rank: 8, projectedRound: 1 } }],
                onClockTradeMarket: {
                  active: true,
                offers: [{ id: "visual-offer", fingerprint: "visual-boundary", teamName: "Seattle Orcas", targetPosition: "EDGE", rationale: "Seattle will move up for its top pressure defender.", incomingPicks: [{ year: 2028, round: 1 }, { year: 2029, round: 3 }], incomingValue: 970, livePick: { year: 2028, round: 1, value: 900 }, valueDelta: 70, counterAvailable: true }]
                }
              };
              draftUi.renderDraft();
            });
            await page.waitForSelector(".on-clock-offer-card", { state: "visible" });
            await page.evaluate(async () => {
              const [{ state }, panel, modalManager] = await Promise.all([
                import("./lib/appState.js"),
                import("./lib/onClockTradeMarketPanel.js"),
                import("./lib/modalManager.js")
              ]);
              const market = state.draftState.onClockTradeMarket;
              const review = panel.buildOnClockTradeReview({ action: "accept", offer: market.offers[0], marketFingerprint: market.offers[0].fingerprint });
              document.getElementById("onClockTradeReviewContent").innerHTML = panel.renderOnClockTradeReview(review);
              const modal = document.getElementById("onClockTradeReviewModal");
              modal.classList.remove("hidden");
              modalManager.openModal(modal);
            });
            await captureElement(page, outputDir, viewport.name + "-draft-trade-review-" + theme, "#onClockTradeReviewModal .modal-card", records);
            await page.evaluate(async () => {
              const modalManager = await import("./lib/modalManager.js");
              const modal = document.getElementById("onClockTradeReviewModal");
              modal.classList.add("hidden");
              modalManager.closeModal(modal, { restoreFocus: false });
            });
            await captureElement(page, outputDir, `${viewport.name}-draft-market-${theme}`, ".on-clock-market", records);
          }
          if (tabId === "faTab") {
            await page.evaluate(async () => {
              const [{ state }, contractsUi] = await Promise.all([
                import("./lib/appState.js"),
                import("./lib/tabContracts.js")
              ]);
              const player = state.freeAgents?.[0] || state.roster?.[0];
              if (!player) throw new Error("Waiver visual evidence requires a player authority");
              state.dashboard.waiverWire = [{
                id: player.id,
                playerId: player.id,
                player: player.name,
                pos: player.pos,
                overall: player.overall,
                releasedBy: "MIA",
                year: state.dashboard.currentYear,
                week: state.dashboard.currentWeek,
                expiresWeek: Number(state.dashboard.currentWeek || 0) + 1
              }];
              contractsUi.renderFreeAgency();
            });
          }
          const selectors = tabId === "overviewTab"
            ? ["#advanceWeekBtn", "#topbarMoreBtn", "#advance4WeeksBtn", "#advanceSeasonBtn", "#themeToggleBtn", "#gmPersonaTier"]
            : ["#themeToggleBtn", ...(tabId === "logTab" ? ["#loadTxBtn"] : []),
              ...(tabId === "gmProfileTab" ? ["#saveBtn", "#loadBtn", "#deleteSaveBtn", "#exportSnapshotBtn",
                "#importSnapshotBtn", "#saveTransferBtn"] : [])];
          await capture(page, outputDir, `${viewport.name}-game-${label}-${theme}`, selectors, records);
          if (tabId === "overviewTab") {
            const more = page.locator("#topbarMoreBtn");
            if (viewport.name === "mobile") {
              await more.click();
              await captureViewport(page, outputDir, `${viewport.name}-game-more-actions-${theme}`,
                ["#topbarMoreBtn", "#advance4WeeksBtn", "#advanceSeasonBtn", "#backSetupBtn"], records);
              await more.press("Escape");
            }
            await captureElement(page, outputDir, `${viewport.name}-cap-pressure-${theme}`, ".overview-summary-cards", records);
          }
          if (tabId === "overviewTab" && viewport.name !== "mobile") {
            await captureElement(page, outputDir, viewport.name + "-architect-objective-" + theme, "[data-blueprint-target-id='franchiseArchitecture']", records);
          }
          if (tabId === "overviewTab") {
            await page.evaluate(async () => {
              const [{ state }, predictions, panel] = await Promise.all([
                import("./lib/appState.js"),
                import("./lib/spreadPredictions.js"),
                import("./lib/predictionPanel.js")
              ]);
              const leagueId = state.dashboard?.franchiseId || "visual-franchise";
              const game = { awayTeamId: "BUF", homeTeamId: "MIA", played: false };
              predictions.submitPrediction(leagueId, 2099, 1, game, { winnerId: "BUF", margin: 7 });
              const resolved = { ...game, played: true, awayScore: 27, homeScore: 20, winnerId: "BUF", isTie: false };
              predictions.resolveWeekPredictions(leagueId, 2099, 1, [resolved]);
              panel.renderPredictionPanel({ leagueId, year: 2099, week: 1, games: [resolved] });
            });
            await captureElement(page, outputDir, `${viewport.name}-prediction-receipt-${theme}`, "#weeklyPredictionsPanel", records);
          }
          if (tabId === "rosterTab") {
            const outlook = page.locator("#rosterOutlook");
            if (!(await outlook.evaluate(details => details.open))) await outlook.locator("summary").click();
            await captureElement(page, outputDir, `${viewport.name}-roster-window-${theme}`, "#rosterWindowTable", records);
            await captureElement(page, outputDir, `${viewport.name}-mentorship-${theme}`, "#mentorshipPanel", records);
          }
          if (tabId === "faTab") {
            await captureElement(page, outputDir, `${viewport.name}-waiver-identity-${theme}`, "#waiverTable", records);
          }
          if (tabId === "contractsTab") {
            const agentButton = page.locator("#negotiationTable [data-agent-player-id]").first();
            await agentButton.waitFor({ state: "visible" });
            await agentButton.click();
            try {
              await page.waitForSelector("#agentNegotiationModal", { state: "visible", timeout: 5_000 });
            } catch {
              const diagnostic = await page.evaluate(async () => {
                const [islands, diagnostics] = await Promise.all([
                  import("./lib/uiIslands.js"),
                  import("./lib/clientDiagnostics.js")
                ]);
                return {
                  modalClass: document.getElementById("agentNegotiationModal")?.className || null,
                  islandLoaded: Boolean(islands.getLoadedUiIsland("contracts")),
                  clientDiagnostics: diagnostics.getClientDiagnosticsSnapshot()
                };
              });
              throw new Error(`Agent modal did not open: ${JSON.stringify({ diagnostic, runtimeErrors })}`);
            }
            await captureViewport(page, outputDir, `${viewport.name}-agent-negotiation-${theme}`, ["#agentNegotiationModal .agent-modal-card", "#closeAgentModalBtn"], records);
            await page.locator("#closeAgentModalBtn").click();
          }
          if (tabId === "historyTab") {
            await page.locator(`[data-history-view="hall-of-fame"]`).click();
            await page.waitForFunction(() => !document.getElementById("historyHallOfFamePanel")?.classList.contains("hidden"));
            await page.evaluate(async () => {
              const [{ state }, historyUi] = await Promise.all([
                import("./lib/appState.js"),
                import("./lib/tabHistory.js")
              ]);
              state.dashboard.franchiseLore = [{
                playerId: "visual-legend",
                playerName: "Avery Stone",
                position: "QB",
                year: 2034,
                teamId: state.dashboard.controlledTeamId || "BUF",
                blurb: "A defining architect of the franchise era, remembered from live dynasty authority."
              }];
              historyUi.renderRecordsAndHistory();
              historyUi.setHistoryView("hall-of-fame");
            });
            await captureElement(page, outputDir, `${viewport.name}-hall-ballot-${theme}`, "#hallOfFameBallotTable", records);
            await captureElement(page, outputDir, `${viewport.name}-franchise-legends-${theme}`, "#franchiseLegendsContainer", records);
            await page.locator(`[data-history-view="decision-archive"]`).click();
            await page.waitForFunction(() => !document.getElementById("historyDecisionArchivePanel")?.classList.contains("hidden"));
            await captureElement(page, outputDir, `${viewport.name}-decision-archive-${theme}`, "#historyDecisionArchivePanel", records);
            await page.evaluate(async () => {
              const ceremony = await import("./lib/hallOfFameCeremony.js");
              ceremony.openHallOfFameCeremony({
                playerId: "visual-hof",
                player: "A.J. Legend",
                pos: "QB",
                retiredYear: 2037,
                teams: ["BUF"],
                careerAv: 188,
                championships: 3,
                legacyScore: 97,
                jerseyNumber: 12,
                careerStats: { passing: { yards: 58214, td: 431 } },
                awardCounts: { MVP: 2, AllPro1: 5, ProBowl: 9 }
              });
            });
            await captureViewport(page, outputDir, `${viewport.name}-hof-ceremony-${theme}`, ["#hofCeremonyOverlay .hof-ceremony-card", "#hofCeremonyCloseBtn"], records);
            await page.locator("#hofCeremonyCloseBtn").click();
          }
        }
      }
      await page.locator("#openGuideBtn").click();
      await page.waitForSelector("#guideModal", { state: "visible" });
      await page.waitForFunction(() => /League Setup/.test(document.getElementById("guideModalContent")?.textContent || ""));
      for (const theme of evidenceThemes) {
        await setTheme(page, theme);
        await captureElement(page, outputDir, `${viewport.name}-guide-modal-${theme}`, "#guideModal .modal-card", records);
      }
      await page.locator("#closeGuideModalBtn").click();

      // S94: the coaching staff sheet lives in the Boardroom with the rest of
      // the owner economy, not in Settings.
      await selectGameTab(page, "boardroomTab");
      await page.waitForSelector("#staffTeamSelect", { state: "visible", timeout: 30_000 });

      const controlledStaffTeam = await page.locator("#staffTeamSelect").inputValue();
      const rivalStaffTeam = await page.locator("#staffTeamSelect option").evaluateAll(
        (options, controlled) => options.map((option) => option.value).find((value) => value && value !== controlled),
        controlledStaffTeam
      );
      if (!rivalStaffTeam) throw new Error("Rival coaching visual evidence could not find another team");
      await page.selectOption("#staffTeamSelect", rivalStaffTeam);
      await page.waitForFunction(
        // S113: the message names clubs by display code, not internal id.
        () => /only its own front office can change it/.test(document.querySelector("#coachingMarketPanel .coaching-market-empty")?.textContent || "")
          && document.querySelectorAll("#coachingMarketPanel .cm-hire, #coachingMarketPanel .cm-fire").length === 0
      );
      for (const theme of evidenceThemes) {
        await setTheme(page, theme);
        await captureElement(page, outputDir, `${viewport.name}-rival-coaching-${theme}`, "#coachingMarketPanel", records);
      }
      await page.selectOption("#staffTeamSelect", controlledStaffTeam);
      await page.waitForSelector("#coachingMarketPanel .coaching-market-head", { state: "visible" });
      await page.waitForSelector("#facilitiesMarket .control-spotlight-grid", { state: "visible" });
      for (const theme of evidenceThemes) {
        await setTheme(page, theme);
        await captureElement(page, outputDir, `${viewport.name}-facility-capital-${theme}`, "#facilitiesMarket", records);
      }
      // Exercise the verifier once so CANON-053 evidence proves the rendered
      // progression and finite-number receipts with source-derived data.
      // Cloud save sync moved with the other save tools to the GM Profile tab.
      await selectGameTab(page, "gmProfileTab");
      await page.waitForSelector(".cloud-sync-panel", { state: "visible", timeout: 30_000 });
      for (const theme of evidenceThemes) {
        await setTheme(page, theme);
        await captureElement(page, outputDir, `${viewport.name}-gist-authentication-${theme}`, ".cloud-sync-panel", records);
      }
      await selectGameTab(page, "settingsTab");
      // S94: developer diagnostics ship hidden and open only for ?dev=1. The
      // evidence run is the intended caller of that flag; a player is not.
      await page.evaluate(async () => {
        const module = await import("./lib/devSurfaces.js");
        module.applyDeveloperSurfaceVisibility(document, "?dev=1");
      });
      await page.waitForSelector("#realismVerifyYearsInput", { state: "visible", timeout: 30_000 });
      await page.locator("#realismVerifyYearsInput").fill("1");
      await page.locator("#runRealismVerifyBtn").click();
      await page.waitForFunction(() => document.querySelectorAll("#realismVerifyProgressionTable tr").length > 1, null, { timeout: 120_000 });
      await page.waitForFunction(() => document.querySelectorAll("#realismVerifyIntegrityTable tr").length === 3, null, { timeout: 120_000 });
      for (const theme of evidenceThemes) {
        await setTheme(page, theme);
        await captureElement(page, outputDir, `${viewport.name}-progression-receipt-${theme}`, "#realismVerifyProgressionTable", records);
        await captureElement(page, outputDir, `${viewport.name}-room-watch-${theme}`, "#realismRoomWatch", records);
        await captureElement(page, outputDir, `${viewport.name}-integrity-receipt-${theme}`, "#realismVerifyIntegrityTable", records);
      }
      await selectGameTab(page, "overviewTab");
      await page.evaluate(async () => {
        const [{ state }, overview] = await Promise.all([
          import("./lib/appState.js"),
          import("./lib/tabOverview.js")
        ]);
        const existing = state.gmLegacy?.mastery || state.dashboard?.gmLegacy?.mastery || {};
        const strongest = (existing.paths || []).find((path) => path.evidenceCount > 0) || {
          id: "identity",
          label: "Football Identity",
          score: 16,
          maxScore: 25,
          evidenceCount: 3,
          status: "established",
          evidence: "Visual fixture: three committed weekly identity receipts.",
          breakdown: { summary: "3 source receipts" }
        };
        const paths = existing.paths?.length ? existing.paths : [strongest];
        const mastery = {
          ...existing,
          label: existing.label || "Architect Mastery",
          score: existing.score ?? strongest.score,
          maxScore: existing.maxScore || 100,
          paths,
          signature: {
            pathId: strongest.id,
            label: strongest.label,
            score: strongest.score,
            maxScore: strongest.maxScore || 25,
            evidenceCount: strongest.evidenceCount,
            status: strongest.status
          },
          disclaimer: existing.disclaimer || "Mastery is a source-derived portfolio, not a causal claim or hidden gameplay bonus."
        };
        state.gmLegacy = { ...(state.gmLegacy || {}), mastery };
        state.dashboard = {
          ...(state.dashboard || {}),
          currentWeek: 9,
          cap: { ...(state.dashboard?.cap || {}), capSpace: -2_000_000 },
          injuryReport: [{ teamId: state.dashboard?.controlledTeamId || "BUF", playerId: "visual-injury" }],
          rosterNeeds: [{ pos: "OT" }],
          draft: {
            ...(state.dashboard?.draft || {}),
            available: [{ id: "visual-prospect" }],
            controlledTeamOnClock: true,
            userActionRequired: true
          }
        };
        overview.renderGmReputation({ labels: ["Cap Architect", "Locker-Room Steward"] });
        overview.renderFranchiseCommandCenter();
        overview.renderFranchiseArchitecture();
        const review = document.querySelector("details.architecture-review");
        if (review) review.open = true;
      });
      for (const theme of evidenceThemes) {
        await setTheme(page, theme);
        await captureElement(page, outputDir, `${viewport.name}-gm-persona-${theme}`, "#gmLegacyCardWrap", records);
        await captureElement(page, outputDir, `${viewport.name}-trophy-road-${theme}`, "#trophyRoadPanel", records);
        // S113: the brief lives in a collapsed Desk drawer that renders when opened.
      await page.evaluate(() => { const drawer = document.getElementById("coGmBriefPanel")?.closest("details"); if (drawer) drawer.open = true; });
      await page.waitForFunction(() => (document.getElementById("coGmBriefContent")?.textContent || "").trim().length > 0);
      await captureElement(page, outputDir, `${viewport.name}-co-gm-brief-${theme}`, "#coGmBriefPanel", records);
        await captureElement(page, outputDir, `${viewport.name}-architect-signature-${theme}`, ".architecture-review", records);
        await captureElement(page, outputDir, `${viewport.name}-exact-command-center-${theme}`, "#franchiseCommandCenter", records);
        await page.locator('#franchiseCommandCenter [data-target-id="contractsSpotlight"]').click();
        await page.waitForFunction(() => document.getElementById("contractsTab")?.classList.contains("active"));
        await page.waitForFunction(() => document.activeElement?.id === "contractsSpotlight");
        await captureElement(page, outputDir, `${viewport.name}-exact-command-target-${theme}`, "#contractsSpotlight", records);
        await page.evaluate(async () => (await import("./lib/gameFlow.js")).activateTab("overviewTab"));
        await page.waitForFunction(() => document.getElementById("overviewTab")?.classList.contains("active"));
        const review = page.locator("details.architecture-review");
        if (!(await review.getAttribute("open"))) await review.evaluate((element) => { element.open = true; });
      }
      const simWatchReceipt = await resolveVisualGameReceipt({
        advance: () => page.evaluate(async () => {
          const { api, state } = await import("./lib/appState.js");
          const pending = state.dashboard?.gmDecisionQueue?.[0];
          const chosen = pending?.options?.find((option) => option.id === "defer") || pending?.options?.[0];
          const body = pending && chosen
            ? { gmDecisionChoice: { decisionId: pending.id, occurrenceKey: pending.occurrenceKey, choiceId: chosen.id } }
            : {};
          const response = await api("/api/advance-week", { method: "POST", body });
          globalThis.__VS_FA_APPLY_DASHBOARD__?.(response.state);
          return response;
        }),
        loadBoxScore: (gameId) => page.evaluate(async (id) => {
          const { api } = await import("./lib/appState.js");
          return api(`/api/boxscore?gameId=${encodeURIComponent(id)}`);
        }, gameId),
        maxAttempts: 8
      });
      records.push({
        name: `${viewport.name}-sim-watch-authority`,
        url: page.url(),
        visualGameReceipt: simWatchReceipt,
        viewport: { width: viewport.width, height: viewport.height },
        documentWidth: viewport.width,
        overflowX: false,
        bodyContrast: 99,
        controls: [],
        undersizedControls: []
      });
      await persistProgress();
      await page.evaluate(
        async (gameId) => (await import("./lib/simWatchDirector.js")).runSimWatch(gameId),
        simWatchReceipt.gameId
      );
      await page.waitForSelector("#simWatchOverlay", { state: "visible" });
      await page.locator("#simWatchReelBtn").click();
      await page.waitForFunction(() => /Final Reel/.test(document.getElementById("simWatchProgressLabel")?.textContent || ""));
      await page.waitForFunction(() => Number(document.getElementById("simWatchProgress")?.value || 0) > 0);      for (const theme of evidenceThemes) {
        await setTheme(page, theme);
        await captureElement(page, outputDir, `${viewport.name}-sim-watch-reel-${theme}`, "#simWatchOverlay", records);
      }
      await page.locator("#simWatchCloseBtn").click();
      await page.evaluate(async () => {
        const [{ state }, digestModule] = await Promise.all([
          import("./lib/appState.js"),
          import("./lib/returnDigest.js")
        ]);
        const key = Object.keys(localStorage).find((entry) => entry.startsWith("franchise-architect-session-boundary:v3"));
        if (!key || !state.dashboard) throw new Error("Live return authority missing after game boot");
        const prior = JSON.parse(localStorage.getItem(key));
        prior.timestamp = Date.now() - (8 * 60 * 60 * 1000);
        prior.week = Number(prior.week || 0) - 1;
        prior.chapterId = "visual-qa-prior-chapter";
        const digest = digestModule.buildReturnDigest(state.dashboard, prior);
        if (!digest) throw new Error("Live dashboard did not produce a visual return digest");
        digestModule.renderReturnDigest(digest, null, {});
      });
      await page.waitForSelector(".return-digest-overlay", { state: "visible" });
      for (const theme of evidenceThemes) {
        await setTheme(page, theme);
        await captureStyledSurface(page, outputDir, `${viewport.name}-return-digest-${theme}`, ".return-digest-card", records, {
          fixture: "Live dashboard with a synthetic eight-hour prior boundary; no returning player/cohort claimed.",
          checks: [{ selector: ".return-digest-overlay", property: "position", equals: "fixed" }, { selector: ".return-digest-card", property: "paddingTop", min: 16 }],
          action: '.return-digest-actions button[data-action="dismiss"]'
        });
      }
      await page.locator(`.return-digest-actions button[data-action="dismiss"]`).click();
      await page.evaluate(async () => {
        const { appendSeasonEpilogue } = await import("./lib/seasonEpilogue.js");
        const body = document.querySelector(".season-review-body");
        if (!body) throw new Error("Season review body is missing");
        body.innerHTML = "";
        await appendSeasonEpilogue(body, {
          currentYear: 2028,
          currentWeek: 1,
          controlledTeamId: "BUF",
          controlledTeam: { teamId: "BUF", abbrev: "BUF" },
          latestStandings: [{ team: "BUF", wins: 11, losses: 6, playoffSeed: 3 }],
          architectLedger: [
            { id: "visual-2027-9", teamId: "BUF", year: 2027, week: 9, intent: { tactic: { label: "Attack the edges" }, gmDecision: { label: "Hold the line" } }, outcome: { result: "win", score: "27-20", observed: "Explosive runs improved", aligned: true }, nextAdaptation: "Carry the package into the divisional rematch." },
            { id: "visual-2026-7", teamId: "BUF", year: 2026, week: 7, intent: { tactic: { label: "Protect the middle" } }, outcome: { result: "loss", score: "17-24" }, nextAdaptation: "Add a pressure answer." }
          ],
          draftHistory: [{ year: 2027, selections: [{ pick: 18, round: 1, teamId: "BUF", playerId: "visual-rookie", player: "A. Corner", pos: "DB", overall: 76, potential: 91, userSelected: true }] }]
        });
        const modal = document.getElementById("seasonReviewModal");
        modal.hidden = false;
        modal.classList.add("active");
      });
      await page.waitForSelector(".ep-architect-cut", { state: "visible" });
      for (const theme of evidenceThemes) {
        await setTheme(page, theme);
        await captureElement(page, outputDir, `${viewport.name}-architect-cut-${theme}`, ".season-epilogue", records);
      }
      await page.evaluate(async () => {
        const modal = document.getElementById("seasonReviewModal");
        const manager = await import("./lib/modalManager.js");
        manager.closeModal(modal, { restoreFocus: false });
        modal.hidden = true;
        modal.classList.remove("active");
      });
      await captureLazyStyleFixtures(page, viewport, outputDir, records);
      await context.close();
      await captureTutorialCompletion(browser, viewport, baseUrl, outputDir, records, runtimeErrors);
      finishViewportTiming();
      await persistProgress();
    }
  } finally {
    try { await browser.close(); }
    finally { await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())); }
  }

  const requiredCaptureNames = requiredNames;
  const capturedNames = new Set(records.map((record) => record.name));
  const failures = [
    ...responsiveCaptureFailures(records, requiredCaptureNames),
    ...requiredCaptureNames.filter((name) => !capturedNames.has(name)).map((name) => `${name}: required capture missing`),
    ...records.filter((record) => record.overflowX).map((record) => `${record.name}: horizontal overflow (${record.documentWidth}px > ${record.viewport.width}px); suspects ${record.overflowElements.map((item) => item.selector).join(", ")}`),
    ...records.filter((record) => record.bodyContrast < 4.5).map((record) => `${record.name}: body contrast ${record.bodyContrast}:1`),
    ...records.flatMap((record) => record.undersizedControls.map((control) => `${record.name}: ${control.selector} is ${control.width}x${control.height}, below 44x44`)),
    ...records.flatMap((record) => (record.policyViolations || []).map((violation) => `${record.name}: CSP ${violation.directive} refused ${violation.blockedURI}`)),
    ...records.flatMap((record) => (record.styleFailures || []).map((failure) => `${record.name}: ${failure}`)),
    ...runtimeErrors.map((error) => `${error.viewport}: ${error.type}: ${error.message}`)
  ];
  const report = {
    schemaVersion: "1.0",
    sourceRevision: revision,
    kind: iterationEvidence ? "provisional-rendered-evidence" : "immutable-rendered-evidence",
    artifact: "static",
    artifactFingerprint: identity.artifactFingerprint,
    shard,
    timings,
    policySource: "static/_headers",
    contentSecurityPolicy: resolveArtifactHeaders(artifactHeaderRules, "/game.html")["content-security-policy"],
    policyWitnesses,
    generatedAt: new Date().toISOString(),
    viewports,
    coverage: {
      scope: lazyStyleOnly ? "lazy-style" : "full",
      themes: evidenceThemes,
      tabs: RESPONSIVE_TABS,
      requiredCaptures: requiredCaptureNames.length,
      completedRequiredCaptures: requiredCaptureNames.filter((name) => capturedNames.has(name)).length
    },
    captures: records,
    runtimeErrors,
    complete: !iterationEvidence && failures.length === 0,
    status: iterationEvidence ? (failures.length ? "iteration-failed" : "iteration-passed") : (failures.length ? "failed" : "passed"),
    failures
  };
  await persistProgress(report);
  if (failures.length) throw new Error(`Responsive evidence failed:\n- ${failures.join("\n- ")}\nReport: ${path.join(outputDir, "responsive-evidence.json")}`);
  console.log(`Responsive evidence ${report.status}: ${records.length} captures in ${outputDir}`);
}

if (process.argv.includes("--help")) {
  console.log("Usage: node scripts/responsive-evidence.mjs (optional EVIDENCE_VIEWPORT=mobile|tablet|desktop, EVIDENCE_SCOPE=lazy-style; provisional local worktree only: EVIDENCE_ITERATION=1 with EVIDENCE_SCOPE=lazy-style)");
} else {
  main().catch((error) => {
    console.error(error.message || error);
    process.exitCode = 1;
  });
}
