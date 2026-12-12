/**
 * Precache service worker (S62) — the ~110-module static bundle loads once,
 * then boots from cache. Generator is deterministic, dependency-free,
 * static-host-safe, and never caches freshness/evidence surfaces.
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import vm from "node:vm";
import {
  buildPrecacheManifest,
  renderServiceWorker,
  emitServiceWorker,
  shouldPrecache,
  SW_REGISTRATION_SNIPPET,
  PRECACHE_EXCLUDES
} from "../scripts/lib/service-worker.mjs";

async function fixtureMount() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "vsfgm-sw-"));
  await fs.writeFile(path.join(dir, "index.html"), "<html>app</html>");
  await fs.writeFile(path.join(dir, "app.js"), "console.log('app');");
  await fs.mkdir(path.join(dir, "lib"));
  await fs.writeFile(path.join(dir, "lib", "core.js"), "export const x = 1;");
  await fs.writeFile(path.join(dir, "styles.css"), ":root{}");
  await fs.writeFile(path.join(dir, "styles.abc123def0.css"), ":root{}");
  await fs.writeFile(path.join(dir, "community-stats.js"), "export const copy = 'old';");
  await fs.writeFile(path.join(dir, "community-stats.abc123def0.js"), "export const copy = 'new';");
  await fs.writeFile(path.join(dir, "_health"), "{}");
  await fs.writeFile(path.join(dir, "deploy-manifest.json"), "{}");
  await fs.writeFile(path.join(dir, "_headers"), "X: y");
  await fs.writeFile(path.join(dir, "photo.bin"), "binary");
  return dir;
}

test("evidence and freshness surfaces are never precached", () => {
  for (const excluded of PRECACHE_EXCLUDES) {
    assert.equal(shouldPrecache(excluded), false, `${excluded} must stay network-only`);
  }
  assert.equal(shouldPrecache("lib/gameFlow.js"), true);
  assert.equal(shouldPrecache("game.html"), true, "the exact game shell is available when the network is down");
  assert.equal(shouldPrecache("index.html"), true, "the exact landing shell can reopen a local league");
  assert.equal(shouldPrecache("challenges.html"), true, "private challenge practice can reopen offline");
  assert.equal(shouldPrecache("contact.html"), false, "public information stays on the network");
  assert.equal(shouldPrecache("src/runtime/GameSession.js"), true);
  assert.equal(shouldPrecache("photo.bin"), false, "unknown binaries stay out of the manifest");
  assert.equal(shouldPrecache("styles.css"), false, "plain styles.css duplicates the hashed stylesheet (S70)");
  assert.equal(shouldPrecache("site.css"), false, "plain site.css duplicates the hashed website stylesheet");
  assert.equal(shouldPrecache("styles.abc123def0.css"), true, "the hashed stylesheet is the one HTML references");
  assert.equal(shouldPrecache("community-stats.js"), false, "the stale-prone plain Community Pulse module is not precached");
  assert.equal(shouldPrecache("community-stats.abc123def0.js"), true, "the content-hashed Community Pulse module is precached");
  assert.equal(shouldPrecache("images/cover.png"), false, "the 378 KB social card is never needed by the game shell (S113)");
  assert.equal(shouldPrecache("images/screens/desk.png"), false, "marketing screenshots stay off the install path (S113)");
  assert.equal(shouldPrecache("images/mark.svg"), true, "brand icons the shell renders stay precached");
  assert.equal(shouldPrecache("og/faq.png"), false, "per-page share cards are for link previews, never the install path");
  assert.equal(shouldPrecache("fonts/barlow-latin-400-normal.woff2"), true, "the self-hosted faces the shell renders in are available offline");
});

test("manifest is deterministic, content-versioned, and byte-accounted", async () => {
  const dir = await fixtureMount();
  const first = await buildPrecacheManifest(dir);
  const second = await buildPrecacheManifest(dir);
  assert.deepEqual(first, second, "same content, same manifest");
  assert.equal(first.assetCount, 5, "two js + hashed CSS + hashed Community Pulse + the landing shell");
  assert.ok(!first.assets.some((asset) => asset.url === "./styles.css"), "plain styles.css never precached twice");
  assert.ok(!first.assets.some((asset) => asset.url === "./community-stats.js"), "plain Community Pulse module is never precached");
  assert.ok(first.totalBytes > 0);
  assert.ok(first.assets.every((asset) => asset.url.startsWith("./")));
  assert.ok(!first.assets.some((asset) => asset.url.includes("_health")));

  await fs.writeFile(path.join(dir, "app.js"), "console.log('changed');");
  const third = await buildPrecacheManifest(dir);
  assert.notEqual(third.version, first.version, "content change rolls the cache version");
});

test("rendered worker is dependency-free with the right cache policy", async () => {
  const dir = await fixtureMount();
  const manifest = await emitServiceWorker(dir);
  const source = await fs.readFile(path.join(dir, "sw.js"), "utf8");
  assert.match(source, new RegExp(`vsfgm-precache-${manifest.version}`));
  assert.match(source, /Promise\.allSettled\(PRECACHE_URLS\.map/, "install caches each URL independently (S70: one 404 cannot kill offline)");
  assert.match(source, /precache incomplete/, "failed precache URLs are logged, not swallowed");
  assert.doesNotMatch(source, /cache\.addAll\(/, "atomic addAll retired — it silently disabled offline on any 404");
  assert.match(source, /caches\.delete\(name\)/, "activate swaps old caches atomically");
  assert.match(source, /_health\$/, "health stays network-only");
  assert.match(source, /fetch\(request\)\.catch\(\(\) => offlineAppResponse\(shell\)\)/, "the app navigates from the network first");
  assert.doesNotMatch(source, /import |require\(/, "worker is dependency-free");
  assert.doesNotMatch(source, /https?:\/\//, "worker makes no hard-coded external requests");
  const written = JSON.parse(await fs.readFile(path.join(dir, "precache-manifest.json"), "utf8"));
  assert.equal(written.version, manifest.version);
});

test("registration snippet is scoped, resilient, and update-aware", () => {
  assert.match(SW_REGISTRATION_SNIPPET, /register\("\.\/sw\.js"\)/, "mount-relative scope");
  assert.match(SW_REGISTRATION_SNIPPET, /catch\(\(\) => \{\}\)/, "registration failure never breaks the app");
  assert.match(SW_REGISTRATION_SNIPPET, /vsfgm:sw-updated/, "updates surface to the app toast");
  assert.match(SW_REGISTRATION_SNIPPET, /postMessage\(\{ type: "SKIP_WAITING" \}\)/, "the page asks the waiting build to take over");
  assert.match(SW_REGISTRATION_SNIPPET, /controllerchange/, "and reloads once it has");
  assert.match(SW_REGISTRATION_SNIPPET, /registration\.unregister\(\)\.catch\(\(\) => \{\}\)\.then\(\(\) => location\.reload\(\)\)/, "an unconfirmed hand-over falls back to a clean network load");
});

// S137 — one build per session. A fake worker runtime drives the real source.
function workerHarness(version, assets, network) {
  const listeners = new Map();
  const stores = new Map();
  const open = (name) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name);
    return Promise.resolve({
      add: async (request) => {
        const pathname = new URL(request.url || request, "https://example.test").pathname;
        store.set(pathname, await network(pathname));
      },
      put: async (request, response) => { store.set(new URL(request.url).pathname, response); },
      match: async (request) => store.get(new URL(request.url || request).pathname)
    });
  };
  const state = { skipped: 0, claimed: 0 };
  const scope = {
    URL, Headers, console: { warn() {} }, Promise,
    Request: class { constructor(url, init) { this.url = url; this.cache = init?.cache; } },
    Response,
    caches: { open, keys: async () => [...stores.keys()], delete: async (name) => stores.delete(name) },
    fetch: async (request) => network(new URL(request.url).pathname),
    self: {
      location: { origin: "https://example.test" },
      registration: { scope: "https://example.test/" },
      addEventListener: (name, handler) => listeners.set(name, handler),
      skipWaiting: () => { state.skipped += 1; },
      clients: { claim: async () => { state.claimed += 1; } }
    }
  };
  vm.runInNewContext(renderServiceWorker({ version, assets }), scope);
  const run = async (name, event = {}) => { let pending; listeners.get(name)({ ...event, waitUntil: (p) => { pending = p; }, respondWith: (p) => { pending = p; } }); return pending; };
  return { run, stores, state };
}
const body = (text) => ({ ok: true, text, clone() { return this; } });

test("game navigation preserves online redirects and uses the same shell for offline aliases", async () => {
  let online = true;
  const redirected = { redirected: true, url: "https://example.test/game", status: 200,
    headers: { "Content-Type": "text/html", "Content-Security-Policy": "default-src 'self'",
      "Content-Encoding": "gzip", "Content-Length": "45" }, body: "installed shell" };
  const networkRedirect = { type: "opaqueredirect" };
  const worker = workerHarness("offline-fixture", [{ url: "./game.html" }], async (pathname) => {
    if (!online) throw new Error("offline");
    return pathname === "/game.html" ? redirected : networkRedirect;
  });
  await worker.run("install");
  const navigate = (pathname) => worker.run("fetch", {
    request: { method: "GET", mode: "navigate", redirect: "manual", url: `https://example.test${pathname}` }
  });
  assert.equal(await navigate("/game"), networkRedirect, "online redirects pass through unchanged");
  online = false;
  for (const pathname of ["/game", "/game.html?resume=tab&runtime=client"]) {
    const offline = await navigate(pathname);
    assert.equal(await offline.text(), "installed shell");
    assert.equal(offline.redirected, false);
    assert.equal(offline.headers.get("Content-Security-Policy"), "default-src 'self'");
    assert.equal(offline.headers.has("Content-Encoding"), false);
  }
  assert.equal(await navigate("/contact"), undefined);
  assert.equal(await navigate("/_health"), undefined);
  redirected.url = "https://foreign.test/game";
  assert.equal((await navigate("/game")).type, "error");
});

test("local runtime modules inside an api directory are cached while actual API requests stay network-only", async () => {
  const asset = "/lib/api/createApiClient.js";
  let online = true;
  const worker = workerHarness("runtime-fixture", [{ url: `.${asset}` }], async () => {
    if (!online) throw new Error("offline");
    return body("installed browser runtime");
  });
  await worker.run("install");
  online = false;
  const read = (pathname) => worker.run("fetch", { request: { method: "GET", mode: "cors", url: `https://example.test${pathname}` } });
  assert.equal((await read(asset)).text, "installed browser runtime");
  assert.equal(await read("/api/state"), undefined, "live API state is never cached");
  assert.equal(await read("/community/v1/snapshot"), undefined, "live community results are never cached");
});

test("the installed practice shell accepts both replay URLs and keeps live scores on the network", async () => {
  let online = true;
  const worker = workerHarness("practice-fixture", [{ url: "./challenges.html" }], async () => {
    if (!online) throw new Error("offline");
    return body("installed practice shell");
  });
  await worker.run("install");
  online = false;
  const request = (pathname, mode = "navigate") => worker.run("fetch", {
    request: { method: "GET", mode, url: `https://example.test${pathname}` }
  });
  for (const route of ["/challenges", "/challenges.html"]) {
    assert.equal((await request(`${route}?practice=deadline-practice-v1&rules=1.0&branch=buy`)).text, "installed practice shell");
  }
  assert.equal(await request("/challenges/unpublished"), undefined);
  assert.equal(await request("/community/v1/weekly-challenge", "cors"), undefined);
});

test("a new build installs without taking over, and takes over only when asked", async () => {
  const worker = workerHarness("v2", [{ url: "./app.js" }], async () => body("v2"));
  await worker.run("install");
  assert.equal(worker.state.skipped, 0, "NEGATIVE CONTROL: the old worker called skipWaiting on install");
  await worker.run("message", { data: { type: "other" } });
  assert.equal(worker.state.skipped, 0);
  await worker.run("message", { data: { type: "SKIP_WAITING" } });
  assert.equal(worker.state.skipped, 1);
});

test("a precached file is served from this build's cache and never rewritten in place", async () => {
  let served = "v1";
  const worker = workerHarness("v1", [{ url: "./app.js" }], async () => body(served));
  await worker.run("install");
  served = "v2-on-the-server";
  const request = { method: "GET", mode: "cors", url: "https://example.test/app.js" };
  assert.equal((await worker.run("fetch", { request })).text, "v1");
  await new Promise((resolve) => setTimeout(resolve, 5));
  assert.equal((await worker.run("fetch", { request })).text, "v1", "the old worker revalidated and the second read was the new build");
  assert.equal([...worker.stores.get("vsfgm-precache-v1").values()].every((entry) => entry.text === "v1"), true);
});

test("a file outside the build is network-first, with the last copy as the offline fallback", async () => {
  let served = "one";
  let online = true;
  const worker = workerHarness("v1", [], async () => { if (!online) throw new Error("offline"); return body(served); });
  await worker.run("install");
  const request = { method: "GET", mode: "cors", url: "https://example.test/data/feed.json" };
  assert.equal((await worker.run("fetch", { request })).text, "one");
  served = "two";
  assert.equal((await worker.run("fetch", { request })).text, "two", "fresh from the network");
  await new Promise((resolve) => setTimeout(resolve, 5));
  online = false;
  assert.equal((await worker.run("fetch", { request })).text, "two", "offline: last good copy");
  assert.equal(worker.stores.get("vsfgm-precache-v1").size, 0, "the build cache holds only the build");
});

test("activation removes every older build's caches", async () => {
  const worker = workerHarness("v2", [], async () => body("x"));
  worker.stores.set("vsfgm-precache-v1", new Map());
  worker.stores.set("vsfgm-runtime-v1", new Map());
  worker.stores.set("unrelated", new Map());
  await worker.run("install");
  await worker.run("activate");
  assert.deepEqual([...worker.stores.keys()].sort(), ["unrelated", "vsfgm-precache-v2"]);
  assert.equal(worker.state.claimed, 1);
});

test("the build injects registration into app shells and the app listens", async () => {
  const buildSource = await fs.readFile(new URL("../scripts/build-pages.mjs", import.meta.url), "utf8");
  assert.match(buildSource, /emitServiceWorker\(outDir\)/);
  assert.match(buildSource, /SW_REGISTRATION_SNIPPET/);
  assert.match(buildSource, /emitHashedCommunityStats\(\)/, "Community Pulse ships at a cache-safe content URL");
  const appSource = await fs.readFile(new URL("../public/app.js", import.meta.url), "utf8");
  assert.match(appSource, /vsfgm:sw-updated/, "app shows the update toast");
  const devHtml = await fs.readFile(new URL("../public/game.html", import.meta.url), "utf8");
  assert.doesNotMatch(devHtml, /serviceWorker\.register/, "dev shell stays clean — registration is build-injected");
});
