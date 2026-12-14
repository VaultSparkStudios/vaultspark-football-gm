import { cleanSitemap } from "./lib/sitemap-clean.mjs";
import fs from "node:fs/promises";
import fsSync from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { assertBrowserModuleReachability } from "./check-browser-module-reachability.mjs";
import { assertBrowserPromiseObservability } from "./check-browser-promise-observability.mjs";
import { assertApiContractParity } from "./check-api-contract-parity.mjs";
import { assertPublicFooterContract } from "./lib/public-footer.mjs";
import { assertPublicTruth, engineModuleCount } from "./check-public-truth.mjs";
import { emitEdgeSecurityPolicy } from "./lib/edge-security-policy.mjs";
import { emitServiceWorker, OFFLINE_SHELLS, SW_REGISTRATION_SNIPPET } from "./lib/service-worker.mjs";
import { compactArtifactFingerprint, fingerprintArtifactDirectory } from "./lib/artifact-fingerprint.mjs";
import { staticGraphFor } from "./check-browser-boot-budget.mjs";
import { replaceSimulationAnchor, SIMULATION_ANCHOR_START } from "./lib/simulation-methodology.mjs";
import { ensurePageMetadata, inspectIndexFooter, linkDocumentFragments, renderChangelogFeed, renderPublicChrome, splitStatusNotes, stripXmlComments } from "./lib/public-chrome.mjs";
import { applyClaimBlocks, findUnfilledMarkers, loadClaims } from "./lib/public-claims.mjs";
import { inspectBuiltPublicVocabulary } from "./check-public-truth.mjs";
import { inlinePublicEntry, loadHomepageHeroWebp } from "./lib/inline-public-entry.mjs";
import { collectSiteCorpus, corpusVocabulary, subsetStylesheet } from "./lib/site-stylesheet-subset.mjs";
// CANON-016: never the raw module — safe-spawn forces windowsHide so a build
// does not flash a console window per git call on Windows.
import { execFileSync } from "./lib/safe-spawn.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const publicDir = path.join(rootDir, "public");
const srcDir = path.join(rootDir, "src");
const outDir = path.join(rootDir, "static");
const slug = process.env.GAME_SLUG || "franchise-architect-football";
const legacySlugs = [
  "vaultspark-football-gm",
  "franchise-architect",
  "games/vaultspark-football-gm",
  "games/franchise-architect",
  "games/franchise-architect-football"
];
const runtimeDefault = process.env.VSFGM_RUNTIME_DEFAULT || "client";
const explicitServerBaseUrl = (process.env.VITE_API_ORIGIN || "").trim()
  || (process.env.API_ORIGIN || "").trim()
  || (process.env.VITE_GAME_SERVICE_ORIGIN || "").trim()
  || ((process.env.API_DOMAIN || "").trim() ? `https://${String(process.env.API_DOMAIN).trim()}` : "");
const serverAvailable = explicitServerBaseUrl ? "true" : "false";
const browserEntryPoints = [path.join(srcDir, "app", "api", "localApiRuntime.js")];

// Cache-busting: playfranchisearchitect.com is Cloudflare-proxied with a 4h edge
// cache on styles.css and Cloudflare ignores query strings in its cache key, so
// `styles.css?v=` never busts. We emit a content-hashed copy (styles.<hash>.css)
// and point every HTML <link> at it, so each deploy that changes the theme
// serves fresh CSS via a brand-new URL (guaranteed cache miss) — no stale-theme
// window. styles.css is still emitted for back-compat / smoke assertions.
let hashedStyleHref = "styles.css";
let hashedSiteStyleHref = "site.css";
// S133: public pages get the part of styles.css their markup can use (in source
// order); only the game page loads the whole sheet. See site-stylesheet-subset.mjs.
let hashedPublicStyleHref = "styles.css";
const FULL_STYLESHEET_PAGES = new Set(["game.html"]);
let hashedCommunityStatsSrc = "community-stats.js";

// S94: module preload hints.
//
// Every page here loads its entry with <script type="module">, and a module's
// static imports are invisible to the browser's preload scanner — they are only
// discovered once the entry has been fetched, parsed, and its import list read.
// game.html's entry pulls a 49-module graph that way, so the browser spends a
// full round trip learning what it needs before it can begin fetching any of it.
// `rel="modulepreload"` moves that discovery into the HTML, where the scanner
// sees it immediately.
//
// The list is DERIVED from the same walk the boot-byte budget performs rather
// than hand-maintained, because a hand-maintained preload list is a second
// declaration of the boot graph and would drift from the first. Declared lazy
// roots are excluded and asserted absent: preloading a deliberately-lazy island
// would quietly pull it back onto the boot path and undo the island split
// without tripping the byte budget, which only measures the static graph.
const MODULE_PRELOAD_ENTRIES = Object.freeze({ "game.html": "app.js", "index.html": "setup.js" });
const modulePreloadLinks = new Map();

async function computeModulePreloads() {
  const manifest = JSON.parse(await fs.readFile(path.join(publicDir, "boot-manifest.json"), "utf8"));
  const lazyRoots = new Set(manifest.lazyRoots || []);
  for (const [page, entry] of Object.entries(MODULE_PRELOAD_ENTRIES)) {
    const graph = await staticGraphFor(entry);
    const leaked = graph.filter((module) => lazyRoots.has(module));
    if (leaked.length) {
      throw new Error(
        `modulepreload refuses to preload declared lazy roots reached from ${entry}: ${leaked.join(", ")}. ` +
        "Either the island regressed into the boot graph or boot-manifest.lazyRoots is stale."
      );
    }
    modulePreloadLinks.set(
      page,
      graph.map((module) => `    <link rel="modulepreload" href="./${module}" />`).join("\n")
    );
  }
  return modulePreloadLinks;
}
const htmlPages = [
  "index.html",
  "stats.html",
  "game.html",
  "about.html",
  "contact.html",
  "challenges.html",
  "privacy.html",
  "terms.html",
  "status.html",
  "simulation.html",
  "features.html",
  "faq.html",
  "guides.html",
  "media.html",
  "help.html",
  "404.html"
];
// Generated at build from status.html; there is no source page to drift.
// Served as the changelog: /changelog.html 301s here, and changelog.xml is the
// RSS feed of the same notes.
const STATUS_ARCHIVE_PAGE = "status-archive.html";
const CHANGELOG_FEED = "changelog.xml";
const STATUS_NOTES_KEPT = 4;
let footerManifest = null;
let publicClaims = null;

function normalizeBasePath(value) {
  const trimmed = String(value || "").trim() || `/${slug}/`;
  const withLeadingSlash = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return withLeadingSlash.endsWith("/") ? withLeadingSlash : `${withLeadingSlash}/`;
}

const basePath = normalizeBasePath(process.env.VITE_APP_BASE_PATH || "/");
// Keep browser assets relative to the document directory so the same HTML is
// valid at the origin root and under a GitHub Pages project path.
const assetBasePath = "./";
const canonicalBase = process.env.VITE_CANONICAL_URL || `https://playfranchisearchitect.com${basePath}`;
const sourceRevision = String(process.env.SOURCE_REVISION || process.env.GITHUB_SHA || process.env.VERCEL_GIT_COMMIT_SHA || "local-worktree").trim();
const ogImageUrl = process.env.VITE_OG_IMAGE_URL || `https://playfranchisearchitect.com${basePath}images/cover.png`;
// One copy of the site ships. The paths it used to be copied under are served
// as redirects (see emitRetiredRouteRedirects), so they are not mounts.
const publishedMounts = [basePath];
const retiredMounts = [slug, ...legacySlugs].map((mount) => normalizeBasePath(mount));

async function ensureCleanDir(dir) {
  await fs.rm(dir, { recursive: true, force: true });
  await fs.mkdir(dir, { recursive: true });
}

// Artifact determinism (S70): a Windows checkout carries CRLF text while CI's
// Linux checkout carries LF, so byte-identical trees produced different
// artifact fingerprints and production parity could never verify against a
// locally built expectation. Every text asset is normalized to LF at copy
// time, making the artifact platform-independent.
const TEXT_EXTENSIONS = new Set([".html", ".js", ".mjs", ".css", ".json", ".svg", ".txt", ".xml", ".webmanifest", ".md"]);

function isTextAsset(filePath) {
  return TEXT_EXTENSIONS.has(path.extname(filePath).toLowerCase()) || path.basename(filePath) === "_headers";
}

async function copyFileNormalized(source, destination) {
  if (!isTextAsset(source)) {
    await fs.copyFile(source, destination);
    return;
  }
  const content = await fs.readFile(source, "utf8");
  await fs.writeFile(destination, content.replace(/\r\n/g, "\n"), "utf8");
}

async function copyDir(source, destination) {
  await fs.mkdir(destination, { recursive: true });
  const entries = await fs.readdir(source, { withFileTypes: true });
  for (const entry of entries) {
    const from = path.join(source, entry.name);
    const to = path.join(destination, entry.name);
    if (entry.isDirectory()) await copyDir(from, to);
    else if (entry.isFile()) await copyFileNormalized(from, to);
  }
}

// Self-hosted typography. The faces come from exact-pinned @fontsource
// devDependencies (SIL OFL 1.1) and only the files styles.css names are
// copied, so the site ships four latin WOFF2 files instead of a font package,
// and nothing is ever requested from a third-party host.
//
// The @font-face rules are generated from this one list and written into each
// page as a single <style> block (one shared CSP hash). They cannot live in
// styles.css: that stylesheet is inlined into the landing page, and the inliner
// refuses any stylesheet that carries a URL.
const SELF_HOSTED_FONTS = Object.freeze([
  ["@fontsource/barlow", "barlow-latin-400-normal.woff2", "Barlow", 400],
  ["@fontsource/barlow", "barlow-latin-600-normal.woff2", "Barlow", 600],
  ["@fontsource/barlow", "barlow-latin-700-normal.woff2", "Barlow", 700],
  ["@fontsource/barlow-semi-condensed", "barlow-semi-condensed-latin-700-normal.woff2", "Barlow Semi Condensed", 700]
]);
const SELF_HOSTED_FONT_MAX_BYTES = 150 * 1024;
const FONT_FACE_STYLE = `<style>${SELF_HOSTED_FONTS
  .map(([, file, family, weight]) => `@font-face{font-family:"${family}";font-style:normal;font-weight:${weight};font-display:swap;src:url("./fonts/${file}") format("woff2")}`)
  .join("")}</style>`;
const FONT_PRELOAD_LINKS = ["barlow-latin-400-normal.woff2", "barlow-semi-condensed-latin-700-normal.woff2"]
  .map((file) => `    <link rel="preload" href="./fonts/${file}" as="font" type="font/woff2" crossorigin />`)
  .join("\n");

async function copySelfHostedFonts() {
  const fontsDir = path.join(outDir, "fonts");
  await fs.mkdir(fontsDir, { recursive: true });
  let bytes = 0;
  for (const [packageName, file] of SELF_HOSTED_FONTS) {
    const source = path.join(rootDir, "node_modules", ...packageName.split("/"), "files", file);
    await fs.copyFile(source, path.join(fontsDir, file));
    bytes += (await fs.stat(source)).size;
  }
  if (bytes > SELF_HOSTED_FONT_MAX_BYTES) throw new Error(`self-hosted fonts are ${bytes} bytes, over the ${SELF_HOSTED_FONT_MAX_BYTES} byte ceiling`);
  // The OFL asks that the licence travel with the font files.
  await fs.copyFile(path.join(rootDir, "node_modules", "@fontsource", "barlow", "LICENSE"), path.join(fontsDir, "LICENSE"));
  // A family the stylesheet asks for but the build does not ship would fall
  // back silently on every platform, which is the defect this replaces.
  const css = await fs.readFile(path.join(publicDir, "styles.css"), "utf8");
  for (const family of new Set(SELF_HOSTED_FONTS.map(([, , name]) => name))) {
    if (!css.includes(`"${family}", "${family} Fallback"`)) throw new Error(`styles.css does not use the self-hosted family ${family}`);
  }
  return { files: SELF_HOSTED_FONTS.length, bytes };
}

async function pathExists(targetPath) {
  try {
    await fs.access(targetPath);
    return true;
  } catch {
    return false;
  }
}

async function resolveImport(fromFile, specifier) {
  const baseDir = path.dirname(fromFile);
  const candidates = [
    path.resolve(baseDir, specifier),
    path.resolve(baseDir, `${specifier}.js`),
    path.resolve(baseDir, specifier, "index.js")
  ];
  for (const candidate of candidates) {
    if (await pathExists(candidate)) return candidate;
  }
  throw new Error(`Unable to resolve browser import '${specifier}' from ${fromFile}`);
}

function findRelativeImports(source) {
  const imports = [];
  const pattern = /\b(?:import|export)\b\s+(?:[^"'`]*?\s+from\s+)?["']([^"']+)["']/g;
  let match = pattern.exec(source);
  while (match) {
    const specifier = match[1];
    if (specifier.startsWith(".")) imports.push(specifier);
    match = pattern.exec(source);
  }
  return imports;
}

async function collectBrowserModuleGraph(entryPoints) {
  const visited = new Set();
  const queue = [...entryPoints];
  while (queue.length) {
    const current = queue.pop();
    if (visited.has(current)) continue;
    visited.add(current);
    const source = await fs.readFile(current, "utf8");
    for (const specifier of findRelativeImports(source)) {
      queue.push(await resolveImport(current, specifier));
    }
  }
  return visited;
}

async function copyBrowserModules() {
  const destinationRoot = path.join(outDir, "src");
  const browserModules = await collectBrowserModuleGraph(browserEntryPoints);
  for (const modulePath of browserModules) {
    const relativePath = path.relative(srcDir, modulePath);
    const destination = path.join(destinationRoot, relativePath);
    await fs.mkdir(path.dirname(destination), { recursive: true });
    await copyFileNormalized(modulePath, destination);
  }
}

// Each public page shares its own 1200x630 card from public/og/<page>.png, so a
// link to the FAQ does not preview as the landing page. The app shell and the
// not-found page keep the cover. VITE_OG_IMAGE_URL names that cover only: the
// promotion workflow sets it, and a page card that gave way to it would make
// the hosted build differ from the staged one.
const SHARE_IMAGE_EXEMPT = new Set(["game.html", "404.html"]);

function shareImageUrlFor(pagePath) {
  const pageName = pagePath === "./" ? "index.html" : pagePath;
  if (SHARE_IMAGE_EXEMPT.has(pageName)) return ogImageUrl;
  const card = `og/${pageName.replace(/\.html$/, "")}.png`;
  if (!fsSync.existsSync(path.join(publicDir, card))) {
    throw new Error(`${pageName} has no share image at public/${card}`);
  }
  return `https://playfranchisearchitect.com${basePath}${card}`;
}

function injectHtmlDefaults(html, pagePath) {
  // S136: the host answers /features.html with a redirect to /features, so a
  // canonical (and og:url, and the breadcrumb data read from it) that named the
  // .html address pointed every page at a redirect. The canonical is now the
  // address the page is actually served at. /stats already worked this way.
  const canonicalUrl = new URL(pagePath.replace(/\.html$/, ""), canonicalBase).toString();
  // Served HTML carries no development comments (internal sprint annotations
  // are for the source tree, not view-source on the product), and is always
  // LF-normalized so Windows and Linux builds emit identical bytes.
  let next = html.replace(/\r\n/g, "\n").replace(/<!--[\s\S]*?-->/g, "");
  // A build with no server ships no way to pick one: the developer runtime
  // option is removed from the markup rather than shown disabled to players.
  if (serverAvailable !== "true") {
    next = next.replace(/\n[ \t]*<option value="server"[^>]*>[^<]*<\/option>/g, "");
    next = next.replace(/\n[ \t]*<details id="dataPathsSection"[\s\S]*?<\/details>/, "");
  }
  if (!next.includes("<base ")) {
    const pageBase = pagePath === "404.html" ? new URL(basePath, canonicalBase).pathname : assetBasePath;
    next = next.replace("<head>", `<head>\n    <base href=\"${pageBase}\" />`);
  }
  if (["challenges.html", "game.html"].includes(pagePath) && /^[a-f0-9]{40}$/i.test(sourceRevision)) {
    next = next.replace("</title>", `</title>\n    <meta name="vsfgm-source-revision" content="${sourceRevision}" />`);
  }
  if (next.includes('meta name="vsfgm-runtime-default"')) {
    next = next.replace(
      /<meta name="vsfgm-runtime-default" content="[^"]*" \/>/,
      `<meta name="vsfgm-runtime-default" content="${runtimeDefault}" />`
    );
  } else {
    next = next.replace(
      '<meta name="viewport" content="width=device-width, initial-scale=1.0" />',
      `<meta name="viewport" content="width=device-width, initial-scale=1.0" />\n    <meta name="vsfgm-runtime-default" content="${runtimeDefault}" />`
    );
  }
  if (next.includes('meta name="vsfgm-server-available"')) {
    next = next.replace(
      /<meta name="vsfgm-server-available" content="[^"]*" \/>/,
      `<meta name="vsfgm-server-available" content="${serverAvailable}" />`
    );
  } else {
    next = next.replace(
      '<meta name="viewport" content="width=device-width, initial-scale=1.0" />',
      `<meta name="viewport" content="width=device-width, initial-scale=1.0" />\n    <meta name="vsfgm-server-available" content="${serverAvailable}" />`
    );
  }
  if (next.includes('meta name="vsfgm-server-base-url"')) {
    next = next.replace(
      /<meta name="vsfgm-server-base-url" content="[^"]*" \/>/,
      `<meta name="vsfgm-server-base-url" content="${explicitServerBaseUrl}" />`
    );
  } else {
    next = next.replace(
      '<meta name="viewport" content="width=device-width, initial-scale=1.0" />',
      `<meta name="viewport" content="width=device-width, initial-scale=1.0" />\n    <meta name="vsfgm-server-base-url" content="${explicitServerBaseUrl}" />`
    );
  }
  if (hashedStyleHref !== "styles.css") {
    // Rewrite ./styles.css (optionally with an existing ?query) to the hashed
    // file: the full sheet for the game, the public subset for every other page.
    const styleHref = FULL_STYLESHEET_PAGES.has(pagePath === "./" ? "index.html" : pagePath) ? hashedStyleHref : hashedPublicStyleHref;
    next = next.replace(/href="\.\/styles\.css(?:\?[^"]*)?"/g, `href="./${styleHref}"`);
  }
  if (hashedSiteStyleHref !== "site.css") {
    next = next.replace(/href="\.\/site\.css(?:\?[^"]*)?"/g, `href="./${hashedSiteStyleHref}"`);
  }
  if (hashedCommunityStatsSrc !== "community-stats.js") {
    // Community Pulse updates must not inherit a stale custom-domain edge or
    // service-worker cache entry. A content-derived URL makes every copy
    // change a new request while keeping the source module readable in public/.
    next = next.replace(/src="\.\/community-stats\.js(?:\?[^"]*)?"/g, `src="./${hashedCommunityStatsSrc}"`);
  }
  if (!next.includes('rel="canonical"')) {
    next = next.replace("</title>", `</title>\n    <link rel=\"canonical\" href=\"${canonicalUrl}\" />`);
  }
  if (!next.includes('property="og:url"')) {
    next = next.replace("</title>", `</title>\n    <meta property=\"og:url\" content=\"${canonicalUrl}\" />`);
  } else {
    next = next.replace(/<meta property="og:url" content="[^"]*" \/>/, `<meta property=\"og:url\" content=\"${canonicalUrl}\" />`);
  }
  const pageImageUrl = shareImageUrlFor(pagePath);
  if (!next.includes('property="og:image"')) {
    next = next.replace("</title>", `</title>\n    <meta property=\"og:image\" content=\"${pageImageUrl}\" />`);
  } else {
    next = next.replace(/<meta property="og:image" content="[^"]*" \/>/, `<meta property=\"og:image\" content=\"${pageImageUrl}\" />`);
  }
  next = next.replace(/<meta name="twitter:image" content="[^"]*" \/>/, `<meta name=\"twitter:image\" content=\"${pageImageUrl}\" />`);
  // S94: the methodology page's figures are rendered from the simulation's own
  // constants, so the page cannot drift from the engine it describes.
  if (next.includes(SIMULATION_ANCHOR_START)) {
    next = replaceSimulationAnchor(next);
  }
  // S109: one header, one footer, one working theme toggle, from the manifest.
  next = renderPublicChrome(next, { pageName: pagePath === "./" ? "index.html" : pagePath, manifest: footerManifest });
  next = linkDocumentFragments(next, pagePath);
  if (pagePath !== "game.html") next = ensurePageMetadata(next, { ogImageUrl: pageImageUrl });
  // The website preloads its text face and its heading face so a first visit
  // paints in them. The game keeps font-display: swap with no preload: its
  // boot path is budgeted and the shell is usable in the fallback face.
  if (pagePath !== "game.html" && !next.includes('as="font"')) {
    next = next.replace("</head>", `${FONT_PRELOAD_LINKS}\n  </head>`);
  }
  if (!next.includes("@font-face{")) next = next.replace("</head>", `    ${FONT_FACE_STYLE}\n  </head>`);
  const preloadPage = pagePath === "./" ? "index.html" : pagePath;
  const preloads = modulePreloadLinks.get(preloadPage);
  if (preloads && !next.includes('rel="modulepreload"')) {
    next = next.replace("</head>", `${preloads}\n  </head>`);
  }
  // Precache service worker (S62): registered only in built app shells, never
  // in dev public/. Mount-relative scope; the edge policy hashes this inline
  // snippet like every other.
  if ((pagePath === "./" || OFFLINE_SHELLS.includes(pagePath)) && !next.includes("navigator.serviceWorker.register")) {
    next = next.replace("</body>", `${SW_REGISTRATION_SNIPPET}\n</body>`);
  }
  return next;
}

async function writeHtml(pageName) {
  const sourcePath = path.join(publicDir, pageName);
  const outputPath = path.join(outDir, pageName);
  let source = await fs.readFile(sourcePath, "utf8");
  // A literal engine-system count is no longer published; the marker stays
  // supported so a page that opts back in gets the derived number.
  if (source.includes("{{ENGINE_SYSTEM_COUNT}}")) {
    source = source.replaceAll("{{ENGINE_SYSTEM_COUNT}}", String(engineModuleCount(rootDir)));
  }
  // Public copy has one home (public/content/claims.json). Every marker block is
  // re-rendered from it here, before comments are stripped.
  source = applyClaimBlocks(source, publicClaims).html;
  const pagePath = pageName === "index.html" ? "./" : pageName;
  const outputs = [];
  if (pageName === "status.html") {
    // The source keeps every note (the freshness gate reads it); the served
    // page keeps the newest few and the changelog page carries every note.
    const split = splitStatusNotes(source, { keep: STATUS_NOTES_KEPT, archiveHref: `./${STATUS_ARCHIVE_PAGE}` });
    source = withFeedLink(split.latest);
    if (split.archive) {
      outputs.push([STATUS_ARCHIVE_PAGE, injectHtmlDefaults(withFeedLink(split.archive), STATUS_ARCHIVE_PAGE)]);
    }
    await fs.writeFile(
      path.join(outDir, CHANGELOG_FEED),
      renderChangelogFeed(split.notes, { siteUrl: canonicalBase, pagePath: STATUS_ARCHIVE_PAGE, feedPath: CHANGELOG_FEED }),
      "utf8"
    );
  }
  outputs.push([pageName, injectHtmlDefaults(source, pagePath)]);
  for (const [name, html] of outputs) {
    const leftover = findUnfilledMarkers(html);
    if (leftover.length) throw new Error(`${name} shipped unfilled claims markers: ${leftover.join(", ")}`);
    let servedHtml = html;
    if (name === "index.html") {
      const heroJpeg = await fs.readFile(path.join(outDir, "images", "screens", "hero.jpg"));
      // The reviewed WebP is a build input, keyed by its source JPEG. When a new
      // screenshot is supplied, serve that JPEG until its own derivative is reviewed.
      const heroWebp = await loadHomepageHeroWebp(path.join(__dirname, "assets"), heroJpeg);
      const entry = inlinePublicEntry({
        pageName: name, html,
        themeBoot: await fs.readFile(path.join(outDir, "lib", "themeBoot.js"), "utf8"),
        styles: await fs.readFile(path.join(outDir, hashedPublicStyleHref), "utf8"),
        siteStyles: await fs.readFile(path.join(outDir, hashedSiteStyleHref), "utf8"),
        heroJpeg, heroWebp,
        styleHref: hashedPublicStyleHref, siteStyleHref: hashedSiteStyleHref,
        // Embedded is the default because it measured faster. Phone viewport,
        // 4x CPU slowdown, medians of 5 interleaved cold loads (2026-11-20):
        //   slow 4G  embedded FCP 908 ms, LCP 1736 ms | preloaded FCP 1260 ms, LCP 1932 ms
        //   fast 4G  embedded FCP 904 ms, LCP 1032 ms | preloaded FCP 1040 ms, LCP 1300 ms
        // VSFGM_HERO_MODE=preload builds the other variant to measure again.
        heroMode: process.env.VSFGM_HERO_MODE || "inline"
      });
      servedHtml = entry.html;
      console.log(`Public entry: ${entry.metrics.decodedBytes} decoded bytes; gzip ${entry.metrics.encodings.gzip.afterBytes}, brotli ${entry.metrics.encodings.brotli.afterBytes} cold bytes`);
    }
    await fs.writeFile(name === pageName ? outputPath : path.join(outDir, name), servedHtml, "utf8");
  }
}

function withFeedLink(html) {
  if (html.includes('type="application/rss+xml"')) return html;
  return html.replace(
    "</head>",
    `    <link rel="alternate" type="application/rss+xml" title="Franchise Architect: Football changelog" href="./${CHANGELOG_FEED}" />\n  </head>`
  );
}

// S94: sitemap lastmod, derived instead of declared.
//
// Nine of twelve URLs carried lastmod 2026-08-03 because nothing ever
// regenerated the file -- the same rot that let status.html tell visitors the
// game had been idle. A date a human has to remember to update is a date that
// will eventually be wrong, and a wrong lastmod actively misleads crawlers about
// what is worth re-reading. Git already records when each source page last
// genuinely changed, so the sitemap can read it rather than assert it.
//
// Falls back to the value already in the file when git history is unavailable
// (shallow CI clones): an unchanged stale date is honest-by-omission, whereas
// stamping "today" on every build would claim a change that did not happen.
function sitemapSourceFor(loc) {
  const route = loc.replace(/^https?:\/\/[^/]+/, "") || "/";
  if (route === "/") return "public/index.html";
  if (route === "/stats") return "public/stats.html";
  if (route === `/${STATUS_ARCHIVE_PAGE}`) return "public/status.html";
  return `public${route}`;
}

async function stampSitemapLastmod() {
  const sitemapPath = path.join(outDir, "sitemap.xml");
  let xml;
  try {
    xml = await fs.readFile(sitemapPath, "utf8");
  } catch {
    return { stamped: 0 };
  }
  let stamped = 0;
  const next = xml.replace(/<loc>([^<]+)<\/loc><lastmod>([^<]+)<\/lastmod>/g, (whole, loc, current) => {
    const source = sitemapSourceFor(loc);
    if (!fsSync.existsSync(path.join(rootDir, source))) return whole;
    let committed = "";
    try {
      committed = String(
        execFileSync("git", ["log", "-1", "--format=%cs", "--", source], { cwd: rootDir, stdio: ["ignore", "pipe", "ignore"] })
      ).trim();
    } catch {
      return whole;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(committed) || committed === current) return whole;
    stamped += 1;
    return `<loc>${loc}</loc><lastmod>${committed}</lastmod>`;
  });
  const cleaned = cleanSitemap(next);
  if (cleaned !== xml) await fs.writeFile(sitemapPath, cleaned, "utf8");
  return { stamped };
}

// S94: retired routes become real 301s instead of meta-refresh documents.
//
// changelog.html, ip.html and play.html were each a full HTML document whose
// only job was <meta http-equiv="refresh"> to somewhere else, and landing.html
// is now merged into the root page. A refresh document is slower than a redirect
// (the browser parses a page to learn it should be elsewhere), is a weaker
// signal to crawlers than a 301, and is four more files to keep in step with the
// design system. Declared once here so the route map has a single home.
const RETIRED_ROUTES = Object.freeze([
  ["/landing.html", "/#why", "merged into the root page (S94)"],
  ["/changelog.html", "/status-archive.html", "the changelog is the full release history"],
  ["/ip.html", "/terms.html", "rights notice lives on Terms"],
  ["/play.html", "/", "the root page is the play surface"],
  // S133: thin and repeated pages folded into the pages players already read.
  ["/how-to-play.html", "/guides.html#how-to-play", "How to Play is the first chapter of Guides (S133)"],
  ["/compare.html", "/faq.html#compare", "How It Compares is an FAQ answer (S133)"],
  ["/roadmap.html", "/status.html#whats-next", "the roadmap is What's next on Updates (S133)"],
  ["/beta.html", "/status.html#early-access", "the beta explainer is Early access on Updates (S133)"],
  ["/press.html", "/about.html#press", "the press kit is the Press section of About & Press (S133)"]
]);

// The site used to be copied whole under each of these paths: six extra copies
// of every file and six extra service workers on the live origin. Each path now
// answers with a redirect to the same page at the root. Saves are stored per
// origin, not per path, so a player arriving from an old link keeps them, and
// the root service worker clears the caches the old copies left behind.
// Longest path first so a nested rule is matched before its parent.
function retiredMountRules() {
  return [...retiredMounts]
    .sort((left, right) => right.length - left.length || left.localeCompare(right))
    .flatMap((mount) => {
      const bare = mount.replace(/\/$/, "");
      return [`${bare} / 301`, `${bare}/* /:splat 301`];
    });
}

async function emitRetiredRouteRedirects() {
  const routes = RETIRED_ROUTES
    .map(([from, to, why]) => [`# ${why}`, `${from} ${to} 301`].join("\n"));
  const mounts = ["# former copies of the site, now one copy at the root", ...retiredMountRules()];
  await fs.writeFile(path.join(outDir, "_redirects"), `${[...routes, ...mounts].join("\n")}\n`, "utf8");
  return RETIRED_ROUTES.length + retiredMounts.length;
}

// Shipped scripts and stylesheets are minified in place, one file to one file,
// so every URL, import specifier and module boundary stays exactly as authored.
// No `format` is set: top-level names are left alone, which keeps classic
// scripts that share globals working and keeps exported names readable.
// VSFGM_MINIFY=0 ships the authored text for debugging.
async function minifyShippedAssets() {
  if (process.env.VSFGM_MINIFY === "0") return { files: 0, before: 0, after: 0 };
  const { transform } = await import("esbuild");
  const totals = { files: 0, before: 0, after: 0 };
  async function walk(dir) {
    for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
      const target = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(target);
        continue;
      }
      const loader = entry.name.endsWith(".js") ? "js" : entry.name.endsWith(".css") ? "css" : null;
      if (!loader) continue;
      const source = await fs.readFile(target, "utf8");
      const result = await transform(source, { loader, minify: true, legalComments: "none", charset: "utf8", target: "es2022" });
      const code = result.code.endsWith("\n") ? result.code : `${result.code}\n`;
      if (code.length >= source.length) continue;
      await fs.writeFile(target, code, "utf8");
      totals.files += 1;
      totals.before += Buffer.byteLength(source);
      totals.after += Buffer.byteLength(code);
    }
  }
  await walk(outDir);
  return totals;
}

async function emitHashedStylesheet() {
  const cssPath = path.join(outDir, "styles.css");
  const css = await fs.readFile(cssPath, "utf8");
  const hash = createHash("sha256").update(css).digest("hex").slice(0, 10);
  hashedStyleHref = `styles.${hash}.css`;
  await fs.writeFile(path.join(outDir, hashedStyleHref), css, "utf8");
  return hashedStyleHref;
}

async function emitPublicStylesheetSubset() {
  const css = await fs.readFile(path.join(outDir, "styles.css"), "utf8");
  const pages = htmlPages.filter((page) => !FULL_STYLESHEET_PAGES.has(page));
  const libDir = path.join(rootDir, "scripts", "lib");
  const buildSources = [fileURLToPath(import.meta.url), ...(await fs.readdir(libDir)).filter((f) => f.endsWith(".mjs")).map((f) => path.join(libDir, f))];
  const vocabulary = corpusVocabulary(collectSiteCorpus({ publicDir, pages, buildSources }).texts);
  const subset = subsetStylesheet(css, vocabulary);
  const hash = createHash("sha256").update(subset).digest("hex").slice(0, 10);
  hashedPublicStyleHref = `styles.${hash}.css`;
  await fs.writeFile(path.join(outDir, hashedPublicStyleHref), subset, "utf8");
  console.log(`public stylesheet subset: ${Math.round(subset.length / 1024)} KB of ${Math.round(css.length / 1024)} KB (game keeps the full sheet)`);
  return hashedPublicStyleHref;
}

async function emitHashedSiteStylesheet() {
  const cssPath = path.join(outDir, "site.css");
  const css = await fs.readFile(cssPath, "utf8");
  const hash = createHash("sha256").update(css).digest("hex").slice(0, 10);
  hashedSiteStyleHref = `site.${hash}.css`;
  await fs.writeFile(path.join(outDir, hashedSiteStyleHref), css, "utf8");
  return hashedSiteStyleHref;
}

async function emitHashedCommunityStats() {
  const sourcePath = path.join(outDir, "community-stats.js");
  const source = await fs.readFile(sourcePath, "utf8");
  const hash = createHash("sha256").update(source).digest("hex").slice(0, 10);
  hashedCommunityStatsSrc = `community-stats.${hash}.js`;
  await fs.writeFile(path.join(outDir, hashedCommunityStatsSrc), source, "utf8");
  return hashedCommunityStatsSrc;
}

// Boot-payload receipt (S70): what a first paint actually costs vs what stays
// behind the lazy runtime import. Recomputed every build so payload regressions
// are visible in the deploy manifest instead of anecdotal.
async function measureBootPayload() {
  async function bytesOf(relative) {
    try {
      return (await fs.stat(path.join(outDir, relative))).size;
    } catch {
      return 0;
    }
  }
  async function dirBytes(relative) {
    let total = 0;
    async function walk(dir) {
      let entries;
      try {
        entries = await fs.readdir(dir, { withFileTypes: true });
      } catch {
        return;
      }
      for (const entry of entries) {
        const target = path.join(dir, entry.name);
        if (entry.isDirectory()) await walk(target);
        else if (entry.name.endsWith(".js")) total += (await fs.stat(target)).size;
      }
    }
    await walk(path.join(outDir, relative));
    return total;
  }
  const bootJsBytes = (await bytesOf("app.js")) + (await bytesOf("setup.js")) + (await dirBytes("lib"));
  const lazyEngineBytes = (await dirBytes("src")) + (await dirBytes("public"));
  const cssBytes = await bytesOf(hashedStyleHref);
  return { bootJsBytes, lazyEngineBytes, cssBytes };
}

async function emitDeployEvidence(edgePolicy, artifactFingerprint) {
  const identity = JSON.parse(await fs.readFile(path.join(publicDir, "public-identity.json"), "utf8"));
  const generatedAt = new Date().toISOString();
  const deployManifest = {
    schemaVersion: "1.1",
    service: identity.slug,
    canonicalOrigin: identity.canonicalOrigin,
    repository: identity.repository,
    sourceRevision,
    artifactFingerprint,
    styleAsset: hashedStyleHref,
    siteStyleAsset: hashedSiteStyleHref,
    communityStatsAsset: hashedCommunityStatsSrc,
    basePath,
    assetBasePath,
    publishedMounts,
    retiredMounts,
    runtimeDefault,
    serverAvailable: serverAvailable === "true",
    edgePolicyFingerprint: edgePolicy.policyFingerprint,
    edgePolicyStatus: "source-authored-not-host-observed",
    bootPayload: await measureBootPayload(),
    generatedAt
  };
  const health = {
    status: "ok",
    service: identity.slug,
    sourceRevision,
    artifactFingerprint: compactArtifactFingerprint(artifactFingerprint),
    styleAsset: hashedStyleHref,
    communityStatsAsset: hashedCommunityStatsSrc,
    edgePolicyFingerprint: edgePolicy.policyFingerprint,
    edgePolicyAppliedToHostedOrigin: false,
    generatedAt,
    launchReady: false,
    launchNote: "Runtime health is green; launch readiness still requires separate contact-channel, edge-header, deploy-currency, and release-approval evidence."
  };
  await fs.writeFile(path.join(outDir, "deploy-manifest.json"), `${JSON.stringify(deployManifest, null, 2)}\n`, "utf8");
  await fs.writeFile(path.join(outDir, "_health"), `${JSON.stringify(health, null, 2)}\n`, "utf8");
}

async function main() {
  await assertApiContractParity({ rootDir });
  assertPublicFooterContract(publicDir);
  assertPublicTruth(rootDir);
  await assertBrowserPromiseObservability({ publicDir });
  // Worker URL references are part of the graph, so an unused worker fails the
  // same reachability gate as every other browser module.
  await assertBrowserModuleReachability({ publicDir });
  footerManifest = JSON.parse(await fs.readFile(path.join(publicDir, "footer-manifest.json"), "utf8"));
  publicClaims = loadClaims(rootDir);
  const indexFooter = inspectIndexFooter(await fs.readFile(path.join(publicDir, "index.html"), "utf8"), footerManifest);
  if (!indexFooter.ok) throw new Error(`index.html footer is missing manifest destinations: ${indexFooter.missing.join(", ")}`);
  await ensureCleanDir(outDir);
  await copyDir(publicDir, outDir);
  const fonts = await copySelfHostedFonts();
  console.log(`self-hosted fonts: ${fonts.files} WOFF2 files · ${Math.round(fonts.bytes / 1024)} KB`);
  // The sitemap is copied, not rendered, so its comments need their own strip.
  const sitemapSource = path.join(outDir, "sitemap.xml");
  await fs.writeFile(sitemapSource, stripXmlComments(await fs.readFile(sitemapSource, "utf8")), "utf8");
  // Agents look for llms.txt at the root as well as under .well-known. One
  // source file serves both, so the two copies cannot drift apart.
  await fs.copyFile(path.join(outDir, ".well-known", "llms.txt"), path.join(outDir, "llms.txt"));
  await copyBrowserModules();
  const minified = await minifyShippedAssets();
  if (minified.files) {
    console.log(`minified ${minified.files} scripts and stylesheets: ${Math.round(minified.before / 1024)} KB -> ${Math.round(minified.after / 1024)} KB`);
  }
  await emitHashedStylesheet();
  await emitPublicStylesheetSubset();
  await emitHashedSiteStylesheet();
  await emitHashedCommunityStats();
  await computeModulePreloads();
  for (const pageName of htmlPages) {
    await writeHtml(pageName);
  }
  // The source gate scans public/; this one scans what actually ships,
  // including the generated changelog page and feed.
  const builtVocabulary = inspectBuiltPublicVocabulary(outDir, [...htmlPages, STATUS_ARCHIVE_PAGE, CHANGELOG_FEED]);
  if (!builtVocabulary.ok) {
    throw new Error(`built public pages leak internal vocabulary:\n- ${builtVocabulary.problems.join("\n- ")}`);
  }
  const redirects = await emitRetiredRouteRedirects();
  console.log(`retired routes served as 301s: ${redirects}`);
  const sitemap = await stampSitemapLastmod();
  if (sitemap.stamped) console.log(`sitemap lastmod refreshed from git history: ${sitemap.stamped} URL(s)`);
  const edgePolicy = await emitEdgeSecurityPolicy({ outDir, htmlPages: [...htmlPages, STATUS_ARCHIVE_PAGE], sourceRevision });
  const swManifest = await emitServiceWorker(outDir);
  console.log(
    `Service worker precache v${swManifest.version}: ${swManifest.assetCount} assets · ${Math.round(swManifest.totalBytes / 1024)} KB (repeat loads serve from cache)`
  );
  // 404.html is a real not-found page (written via writeHtml above), not an
  // index copy — a mistyped URL should say so instead of silently booting the app.
  const artifactFingerprint = await fingerprintArtifactDirectory(outDir);
  await emitDeployEvidence(edgePolicy, artifactFingerprint);
  console.log(`Built Pages bundle in ${outDir}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
