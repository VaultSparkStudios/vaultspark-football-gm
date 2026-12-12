import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { checkMinifiedEngineParity } from "./check-minified-engine-parity.mjs";
import { PROBE_BODY_LIMIT } from "./launch-evidence-report.mjs";
import { closeSmokeResources } from "./lib/smoke-resource-lifecycle.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const staticDir = path.join(rootDir, "static");
const slug = "franchise-architect-football";
const mountPath = `/${slug}`;
const RETIRED_MOUNTS = [
  `${mountPath}/`,
  "/vaultspark-football-gm/",
  "/franchise-architect/",
  "/games/vaultspark-football-gm/",
  "/games/franchise-architect/",
  "/games/franchise-architect-football/"
];
const host = "127.0.0.1";
let baseUrl;

const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon"
};

function contentType(filePath) {
  return contentTypes[path.extname(filePath).toLowerCase()] || "application/octet-stream";
}

async function fileExists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

function fetchStaticText(pathname) {
  return new Promise((resolve, reject) => {
    http.get(new URL(pathname, baseUrl), (res) => {
      let body = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => { body += chunk; });
      res.on("end", () => resolve({
        statusCode: res.statusCode,
        contentType: String(res.headers["content-type"] || ""),
        body
      }));
    }).on("error", reject);
  });
}

async function assertStaticPath(pathname, expectedPattern, expectedContentType) {
  const response = await fetchStaticText(pathname);
  if (response.statusCode !== 200) throw new Error(`Expected 200 for ${pathname}, received ${response.statusCode}`);
  if (expectedContentType && !response.contentType.startsWith(expectedContentType)) {
    throw new Error(`Expected ${pathname} to use ${expectedContentType}, received ${response.contentType || "no Content-Type"}`);
  }
  if (expectedPattern && !expectedPattern.test(response.body)) {
    throw new Error(`Expected ${pathname} to match ${expectedPattern}`);
  }
}

async function assertStaticFile(relativePath, expectedPattern) {
  const filePath = path.join(staticDir, ...relativePath.split("/"));
  if (!(await fileExists(filePath))) throw new Error(`Missing static file ${relativePath}`);
  if (expectedPattern) {
    const body = await fs.readFile(filePath, "utf8");
    if (!expectedPattern.test(body)) throw new Error(`Expected ${relativePath} to match ${expectedPattern}`);
  }
}
async function createServer() {
  if (!(await fileExists(path.join(staticDir, "index.html")))) {
    throw new Error("Missing static/index.html. Run `npm run build:pages` first.");
  }

  return http.createServer(async (req, res) => {
    const url = new URL(req.url || "/", `http://${host}`);
    let relativePath = url.pathname.replace(/^\/+/, "");
    if (url.pathname.startsWith(`${mountPath}/`)) {
      relativePath = url.pathname.slice(mountPath.length).replace(/^\/+/, "");
    }
    const targetPath = relativePath || "index.html";
    const safePath = path.normalize(targetPath).replace(/^(\.\.[\\/])+/, "");
    let filePath = path.join(staticDir, safePath);
    if (!path.extname(filePath) && await fileExists(`${filePath}.html`)) filePath += ".html";
    const found = await fileExists(filePath);
    if (!found) filePath = path.join(staticDir, "404.html");
    const data = await fs.readFile(filePath);
    res.writeHead(found ? 200 : 404, { "Content-Type": contentType(filePath) });
    res.end(data);
  });
}

async function assertPublishedMountContract(parityPromise) {
  const manifest = JSON.parse(await fs.readFile(path.join(staticDir, "deploy-manifest.json"), "utf8"));
  if (JSON.stringify(manifest.publishedMounts) !== JSON.stringify(["/"])) {
    throw new Error(`Deploy manifest must publish one copy at the root; received ${JSON.stringify(manifest.publishedMounts)}.`);
  }
  await assertRetiredMountsRedirect(manifest);
  if (manifest.assetBasePath !== "./") {
    throw new Error(`Deploy manifest must declare a mount-relative asset base; received ${manifest.assetBasePath}.`);
  }
  if (!/^community-stats\.[a-f0-9]{10}\.js$/.test(String(manifest.communityStatsAsset || ""))) {
    throw new Error(`Deploy manifest must declare the content-hashed Community Pulse module; received ${manifest.communityStatsAsset || "missing"}.`);
  }
  for (const mount of manifest.publishedMounts) {
    const relativeMount = String(mount).replace(/^\/+|\/+$/g, "");
    const prefix = relativeMount ? `${relativeMount}/` : "";
    await assertStaticFile(`${prefix}index.html`, /<base href="\.\/" \/>/);
    await assertStaticFile(`${prefix}styles.css`, /:root/);
    await assertStaticFile(`${prefix}setup.js`, /createApiClient/);
    await assertStaticFile(`${prefix}${manifest.communityStatsAsset}`, /Community contributors/);
    await assertStaticFile(`${prefix}index.html`, new RegExp(`src="\\./${manifest.communityStatsAsset.replace(/\./g, "\\.")}"`));
    await assertStaticFile(`${prefix}stats.html`, new RegExp(`src="\\./${manifest.communityStatsAsset.replace(/\./g, "\\.")}"`));
    await assertStaticFile(`${prefix}favicon.ico`);
    await assertStaticFile(`${prefix}_headers`, /Content-Security-Policy:[^\n]*script-src 'self' 'sha256-/);
    await assertStaticFile(`${prefix}sw.js`, /vsfgm-precache-/);
    await assertStaticFile(`${prefix}precache-manifest.json`, /"assetCount"/);
    await assertStaticFile(`${prefix}game.html`, /navigator\.serviceWorker\.register/);
    await assertStaticFile(`${prefix}edge-policy-receipt.json`, /"appliedToHostedOrigin": false/);
    await assertStaticFile(`${prefix}.well-known/security.txt`, /football@playfranchisearchitect\.com/);
    await assertStaticPath(`${mount}styles.css`, /:root/, "text/css");
    await assertStaticPath(`${mount}setup.js`, /createApiClient/, "application/javascript");
    await assertStaticPath(`${mount}favicon.ico`, null, "image/x-icon");
  }
  await assertNoNestedMounts(manifest.publishedMounts);
  await assertShippedAssetsMinified();
  await assertManifestFitsProbe();
  const parity = await parityPromise;
  if (!parity.ok) throw new Error(`Shipped engine diverges from the authored engine: ${JSON.stringify(parity)}`);
}

// The shipped client must be the minified one. A build that silently skipped
// minification still boots, so size is the only place the regression shows.
// The provenance check reads the whole release manifest through a bounded
// probe. A manifest larger than that bound is cut short, fails to parse, and
// every identity check reports a mismatch on a correct deploy.
async function assertManifestFitsProbe() {
  const bytes = (await fs.stat(path.join(staticDir, "deploy-manifest.json"))).size;
  if (bytes >= PROBE_BODY_LIMIT) {
    throw new Error(`deploy-manifest.json is ${bytes} bytes, at or over the ${PROBE_BODY_LIMIT}-byte probe limit.`);
  }
}

async function assertShippedAssetsMinified() {
  if (process.env.VSFGM_MINIFY === "0") return;
  for (const name of ["app.js", "setup.js", "styles.css"]) {
    const authored = (await fs.stat(path.join(rootDir, "public", name))).size;
    const shipped = (await fs.stat(path.join(staticDir, name))).size;
    if (shipped > authored * 0.85) {
      throw new Error(`${name} shipped at ${shipped} bytes against ${authored} authored; expected the minified file.`);
    }
  }
}

// Every path the site used to be copied under must be a redirect, not a copy:
// declared in the manifest, written as a pair of 301 rules ahead of any shorter
// rule that would shadow it, and absent from the artifact as a directory.
async function assertRetiredMountsRedirect(manifest) {
  const declared = [...(manifest.retiredMounts || [])].sort();
  if (JSON.stringify(declared) !== JSON.stringify([...RETIRED_MOUNTS].sort())) {
    throw new Error(`Deploy manifest retired mounts differ from the known list: ${JSON.stringify(declared)}`);
  }
  const rules = (await fs.readFile(path.join(staticDir, "_redirects"), "utf8")).split("\n").map((line) => line.trim());
  for (const mount of RETIRED_MOUNTS) {
    const bare = mount.replace(/\/$/, "");
    const exact = rules.indexOf(`${bare} / 301`);
    const splat = rules.indexOf(`${bare}/* /:splat 301`);
    if (exact < 0 || splat < 0) throw new Error(`No redirect pair for retired mount ${mount}`);
    const shadow = rules.findIndex((rule) => {
      const match = /^(\/\S+)\/\* \/:splat 301$/.exec(rule);
      return match && match[1] !== bare && bare.startsWith(`${match[1]}/`);
    });
    if (shadow >= 0 && shadow < splat) throw new Error(`Redirect for ${mount} is shadowed by an earlier rule: ${rules[shadow]}`);
    const root = bare.split("/")[1];
    if (await fileExists(path.join(staticDir, root))) throw new Error(`Retired mount directory still published: ${root}/`);
  }
}

// One service worker per declared mount and no more. A mount copied inside
// another mount ships a second site and a second worker at an undeclared path.
async function assertNoNestedMounts(publishedMounts) {
  const declared = new Set(publishedMounts.map((mount) => {
    const relativeMount = String(mount).replace(/^\/+|\/+$/g, "");
    return relativeMount ? `${relativeMount}/sw.js` : "sw.js";
  }));
  const entries = await fs.readdir(staticDir, { recursive: true });
  const found = entries
    .map((entry) => String(entry).replace(/\\/g, "/"))
    .filter((entry) => entry === "sw.js" || entry.endsWith("/sw.js"));
  const undeclared = found.filter((entry) => !declared.has(entry));
  if (undeclared.length) {
    throw new Error(`Service workers published outside the declared mounts: ${undeclared.join(", ")}`);
  }
}

async function readOpeningCall(page) {
  return page.evaluate(async () => {
    const { api } = await import("/lib/appState.js");
    const dashboard = await api("/api/state");
    return {
      franchiseId: dashboard.franchiseId,
      team: dashboard.controlledTeamId,
      call: dashboard.startScenarioReceipt?.selections?.firstCall,
      reservedScouting: dashboard.startScenarioReceipt?.effects?.scouting?.pointsReserved
    };
  });
}

async function main() {
  const server = await createServer();
  const controller = new AbortController();
  let browser, parityPromise;
  try {
    await new Promise((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, host, resolve);
    });
    baseUrl = `http://${host}:${server.address().port}/`;
    // The independent engine work overlaps the browser journey. The exact
    // authored/shipped samples are unchanged; all workers are awaited below.
    parityPromise = checkMinifiedEngineParity({ signal: controller.signal });
    parityPromise.catch(() => {}); // observed at the contract gate, or cancelled on an earlier browser failure
    browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {}) });
    const page = await browser.newPage();
    await page.route("https://api-franchise-architect-football.vaultsparkstudios.com/**", (route) =>
      route.request().method() === "GET" ? route.continue() : route.fulfill({ status: 202, json: { ok: true } }));
    await page.goto(baseUrl, { waitUntil: "networkidle" });
    await page.evaluate(() => window.localStorage.clear());
    await page.goto(baseUrl, { waitUntil: "networkidle" });
    await page.waitForSelector("#createLeagueBtn");
    const runtimeMode = await page.$eval("#runtimeModeSelect", (el) => el.value);
    if (runtimeMode !== "client") throw new Error(`Expected client runtime default, received ${runtimeMode}`);
    // The Pages build has no server, so it ships no developer runtime controls at all.
    const devControls = await page.$$eval("#runtimeModeSelect option[value=\"server\"], #dataPathsSection, #pfrPathInput", (els) => els.length);
    if (devControls !== 0) throw new Error(`Expected no developer runtime controls in the Pages build, found ${devControls}.`);
    const runtimeDescription = await page.$eval("#runtimeModeDescription", (el) => el.textContent || "");
    if (!runtimeDescription.includes("in this browser")) {
      throw new Error(`Expected Pages runtime description to explain browser-local persistence, received: ${runtimeDescription}`);
    }

    await page.click("#createLeagueBtn");
    await page.waitForURL(`**/game.html?resume=tab`, { timeout: 15000 });
    await page.getByRole("button", { name: /Request More Scouting/ }).click();
    await page.getByRole("button", { name: "Confirm Call" }).click();
    await page.locator(".tutorial-overlay").waitFor({ state: "detached" });
    const opened = await readOpeningCall(page);
    if (!opened.franchiseId || !opened.team || opened.call !== "wait-more-info" || opened.reservedScouting !== 6) {
      throw new Error("The opening scouting choice did not reserve six points for the new franchise.");
    }

    await page.goto(`${baseUrl}game.html`, { waitUntil: "networkidle" });
    await page.waitForFunction(() => document.getElementById("statusChip")?.textContent === "Ready");
    const resumed = await readOpeningCall(page);
    if (JSON.stringify(resumed) !== JSON.stringify(opened)) throw new Error("Pages did not recover the same franchise and opening choice.");

    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
    await page.context().setOffline(true);
    try {
      await page.reload({ waitUntil: "load" });
      await page.waitForFunction(() => document.getElementById("statusChip")?.textContent === "Ready");
      if (JSON.stringify(await readOpeningCall(page)) !== JSON.stringify(opened)) {
        throw new Error("The installed Pages build did not recover the same franchise and choice offline.");
      }
    } finally {
      await page.context().setOffline(false);
    }

    const missing = await page.goto(`${baseUrl}missing/nested/route`, { waitUntil: "networkidle" });
    if (missing?.status() !== 404) throw new Error("A missing nested route should return a 404.");
    await page.waitForSelector("#notFoundHomeLink");
    const helpLink = page.getByRole("main").getByRole("link", { name: "Help", exact: true });
    await helpLink.press("Enter");
    await page.getByRole("heading", { name: "Help", exact: true }).waitFor();
    await assertStaticPath(`/about.html`, /football@playfranchisearchitect\.com/);
    await assertStaticPath(`/contact.html`, /<h1>Contact<\/h1>/);
    await assertStaticPath("/privacy.html", /Browser-First Play/);
    await assertStaticPath("/stats.html", /Community Stats/);
    await assertStaticPath("/stats-surface.json", /participating anonymous browsers/);
    await assertStaticPath(`/terms.html`, /All rights reserved/);
    await assertStaticPath(`/agents.json`, /Proprietary - All Rights Reserved/);
    await assertStaticPath(`/.well-known/llms.txt`, /Franchise Architect: Football/);
    await assertStaticPath(`/llms.txt`, /\?challenge=weekly/);
    await assertStaticPath(`/sitemap.xml`, /\/about<\/loc>/);
    await assertStaticPath(`/sitemap.xml`, /\/contact<\/loc>/);
    await assertStaticPath(`/_health`, /"launchReady": false/);
    await assertStaticPath(`/deploy-manifest.json`, /"repository": "VaultSparkStudios\/vaultspark-football-gm"/);
    await assertStaticPath(`/_headers`, /Strict-Transport-Security:[^\n]*includeSubDomains/);
    await assertStaticPath(`/edge-policy-receipt.json`, /"status": "source-authored"/);
    await assertStaticPath(`/.well-known/security.txt`, /Canonical: https:\/\/playfranchisearchitect\.com/);

    await assertPublishedMountContract(parityPromise);
  } finally {
    controller.abort();
    await Promise.allSettled(parityPromise ? [parityPromise] : []);
    await closeSmokeResources({ browser, server });
  }
  console.log("Static Pages smoke pass completed.");
}

// Watchdog: the smoke must never be the step that hangs a ship pipeline.
// unref() lets a healthy run exit naturally; a wedged run is force-failed.
const WATCHDOG_MS = 180_000;
const watchdog = setTimeout(() => {
  console.error(`Smoke watchdog: exceeded ${WATCHDOG_MS / 1000}s, forcing failure exit.`);
  process.exit(1);
}, WATCHDOG_MS);
watchdog.unref();

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
