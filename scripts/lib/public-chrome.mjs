/**
 * public-chrome.mjs — one header, one footer, one theme toggle for every
 * public page, rendered at build from public/footer-manifest.json.
 *
 * S109. Nine source pages carried nine hand-copied footers (about.html had no
 * Privacy or Terms link, stats.html had no About or Status link, contact and
 * the legal pages carried a lone "Return" link), three pages carried a theme
 * toggle and two of those never wired it (simulation.html had no init script;
 * stats.html passed an object to a function that takes an element id). The
 * footer contract only ever asserted the copyright line and the Studio
 * link-back, so none of that could fail a build.
 *
 * Source pages keep a minimal footer so the source-tree contract still holds
 * and the dev server still renders; the build replaces it with the canonical
 * one. Everything here is a pure string transform so it can be tested without
 * building.
 */

export const THEME_INIT_SCRIPT =
  '<script type="module">import { initThemeCustomizer } from "./lib/themeCustomizer.js"; initThemeCustomizer("setupThemeToggleBtn");</script>';

export const THEME_TOGGLE_BUTTON =
  '<button id="setupThemeToggleBtn" class="theme-toggle-btn" type="button" title="Theme" aria-label="Customize theme">◐</button>';

// index.html owns its own footer (runtime picker, the full link set — asserted
// below rather than replaced) and game.html is the app shell. index.html still
// receives the shared site header; game.html receives nothing.
export const CHROME_EXEMPT_PAGES = new Set(["index.html", "game.html"]);
export const HEADER_EXEMPT_PAGES = new Set(["game.html"]);

const STUDIO_LEGAL =
  '<span class="studio-copyright" data-studio-copyright>© 2026 VaultSpark Studios LLC. All rights reserved.</span> · <a href="https://vaultsparkstudios.com/" rel="author">Studio home</a>';

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}


function pageKey(value) {
  return String(value || "").replace(/^\.?\//, "").replace(/\.html$/, "");
}

function samePage(href, currentPage) {
  return Boolean(currentPage) && !/^https?:/.test(href) && pageKey(href) === pageKey(currentPage);
}

export function footerLinkLabel(href, manifest) {
  const labels = manifest?.labels || {};
  if (labels[href]) return labels[href];
  const name = href.replace(/^\.\//, "").replace(/\.html$/, "").replace(/^\//, "");
  return name ? name.charAt(0).toUpperCase() + name.slice(1) : href;
}

function renderFooterLink(href, manifest, currentPage) {
  const label = escapeHtml(footerLinkLabel(href, manifest));
  const external = /^https?:\/\//.test(href);
  const isCurrent = samePage(href, currentPage);
  const attrs = [
    `href="${escapeHtml(href)}"`,
    external ? 'target="_blank" rel="noopener"' : "",
    isCurrent ? 'aria-current="page"' : ""
  ].filter(Boolean).join(" ");
  return `<a ${attrs}>${label}</a>`;
}

function footerGroups(manifest) {
  return (Array.isArray(manifest?.footerGroups) ? manifest.footerGroups : [])
    .filter((group) => group && Array.isArray(group.links) && group.links.length);
}

/**
 * footerGroups is a presentation of footerLinks, not a second list: every
 * destination sits in exactly one group, and a group cannot introduce one.
 * Without this a link could be dropped from the rendered footer while every
 * check that reads footerLinks stayed green.
 */
export function inspectFooterGroups(manifest) {
  const groups = footerGroups(manifest);
  if (!groups.length) return { ok: true, grouped: false, missing: [], unknown: [], duplicated: [], unlabelled: [] };
  const flat = manifest?.footerLinks || [];
  const seen = new Map();
  for (const group of groups) for (const href of group.links) seen.set(href, (seen.get(href) || 0) + 1);
  const missing = flat.filter((href) => !seen.has(href));
  const unknown = [...seen.keys()].filter((href) => !flat.includes(href));
  const duplicated = [...seen].filter(([, count]) => count > 1).map(([href]) => href);
  const unlabelled = groups.filter((group) => typeof group.label !== "string" || !group.label.trim()).map((group) => group.links[0]);
  return { ok: !missing.length && !unknown.length && !duplicated.length && !unlabelled.length, grouped: true, missing, unknown, duplicated, unlabelled };
}

/**
 * The footer renders as labelled groups when the manifest declares
 * footerGroups, and as the flat footerLinks list when it does not.
 */
export function renderFooter(manifest, { currentPage = "" } = {}) {
  const groups = footerGroups(manifest);
  let nav;
  if (groups.length) {
    const report = inspectFooterGroups(manifest);
    if (!report.ok) {
      throw new Error(
        "footer-manifest.json footerGroups disagree with footerLinks: " +
        `missing ${report.missing.join(", ") || "-"}; unknown ${report.unknown.join(", ") || "-"}; ` +
        `duplicated ${report.duplicated.join(", ") || "-"}; unlabelled groups ${report.unlabelled.length}`
      );
    }
    const columns = groups.map((group) => {
      const items = group.links.map((href) => `<li>${renderFooterLink(href, manifest, currentPage)}</li>`).join("");
      const label = escapeHtml(group.label);
      return `<div class="public-chrome-group"><span class="public-chrome-group-title" aria-hidden="true">${label}</span><ul aria-label="${label}">${items}</ul></div>`;
    });
    nav = `  <nav class="public-chrome-nav public-chrome-nav--groups" aria-label="Site">${columns.join("")}</nav>`;
  } else {
    const links = (manifest?.footerLinks || []).map((href) => renderFooterLink(href, manifest, currentPage));
    nav = `  <nav class="public-chrome-nav" aria-label="Site">${links.join(" · ")}</nav>`;
  }
  return [
    '<footer class="setup-footer public-chrome-footer">',
    nav,
    `  ${STUDIO_LEGAL}`,
    "</footer>"
  ].join("\n");
}

/**
 * One primary navigation for every public page, from manifest.headerLinks.
 * Carries the theme toggle, so no page needs a second one.
 */
export function renderSiteHeader(manifest, { currentPage = "" } = {}) {
  const links = (manifest?.headerLinks || []).filter((href) => href !== "./index.html").map((href) => {
    const isCurrent = samePage(href, currentPage);
    const attrs = [`href="${escapeHtml(href)}"`, isCurrent ? 'aria-current="page"' : ""].filter(Boolean).join(" ");
    const label = manifest?.headerLabels?.[href] || footerLinkLabel(href, manifest);
    return `<a ${attrs}>${escapeHtml(label)}</a>`;
  });
  // The landing page's own hero button is its one primary call to action.
  const play = samePage("./index.html", currentPage) ? "" : '    <a class="site-play btn-primary" href="./index.html">Play free</a>';
  return [
    '<header class="site-header" data-site-header>',
    '  <div class="site-header-inner">',
    '    <a class="site-brand" href="./index.html"><img src="./images/franchise-architect-mark.svg" alt="" width="28" height="28" /><span>Franchise Architect</span></a>',
    `    <nav class="site-nav" aria-label="Primary">${links.join("")}</nav>`,
    play,
    `    ${THEME_TOGGLE_BUTTON}`,
    "  </div>",
    "</header>"
  ].filter(Boolean).join("\n");
}

const SITE_HEADER = /<header class="site-header"[^>]*>[\s\S]*?<\/header>/;
const SOURCE_BREADCRUMB = /[ \t]*<nav class="community-breadcrumb"[^>]*>[\s\S]*?<\/nav>[ \t]*\r?\n?/g;

function injectMainContentShortcut(html) {
  if (html.includes('class="skip-link"')) return html;
  const main = html.match(/<main\b[^>]*>/i)?.[0];
  if (!main) return html;
  const existingId = main.match(/\sid\s*=\s*(["'])([^"']+)\1/i)?.[2];
  const target = existingId || "main-content";
  const id = existingId ? "" : ` id="${target}"`;
  const tabindex = /\stabindex\s*=/i.test(main) ? "" : ' tabindex="-1"';
  const link = `<a class="skip-link" href="#${encodeURIComponent(target)}">Skip to main content</a>`;
  return html.replace(main, `${main.slice(0, -1)}${id}${tabindex}>`)
    .replace(/<body\b[^>]*>/i, body => `${body}\n    ${link}`);
}

export function injectSiteHeader(html, { pageName, manifest }) {
  if (HEADER_EXEMPT_PAGES.has(pageName)) return html;
  const header = renderSiteHeader(manifest, { currentPage: pageName });
  if (SITE_HEADER.test(html)) return html.replace(SITE_HEADER, header);
  return html.replace(/(<main\b)/, `${header}\n$1`);
}

export function renderBreadcrumb(title) {
  return (
    '<nav class="community-breadcrumb" aria-label="Breadcrumb">' +
    '<a href="./index.html">Franchise Architect</a><span aria-hidden="true">/</span>' +
    `<span>${escapeHtml(title)}</span>${THEME_TOGGLE_BUTTON}</nav>`
  );
}


// Repeated link groups and lone "Return to" links are navigation that the
// canonical footer owns. Other single links can be primary actions or contact.
const LINK_ONLY_PARAGRAPH = /[ \t]*<p(?:\s+class="[^"]*")?>\s*(?:<a\b[^>]*>[^<]*<\/a>\s*(?:·|&middot;|\|)?\s*)+<\/p>[ \t]*\r?\n?/g;
const LEGACY_FOOTER = /<footer class="(?:studio-legal-footer|setup-footer)"[^>]*>[\s\S]*?<\/footer>/;
const INLINE_THEME_INIT = /[ \t]*<script type="module">\s*import \{ initThemeCustomizer \}[^<]*<\/script>[ \t]*\r?\n?/g;

/**
 * Transform one built page. Idempotent: running it on its own output changes
 * nothing, which is what lets the build call it without tracking state.
 */
export function renderPublicChrome(html, { pageName, manifest }) {
  if (HEADER_EXEMPT_PAGES.has(pageName)) return html;
  let next = injectMainContentShortcut(String(html));
  if (CHROME_EXEMPT_PAGES.has(pageName)) return injectSiteHeader(next, { pageName, manifest });

  next = next.replace(LINK_ONLY_PARAGRAPH, (paragraph) => {
    const links = [...paragraph.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([^<]*)<\/a>/g)];
    if (links.length > 1) return "";
    if (links.length === 1 && links[0][1] === "./index.html" && /^Return to\b/i.test(links[0][2].trim())) return "";
    return paragraph;
  });

  const footer = renderFooter(manifest, { currentPage: pageName });
  if (next.includes("public-chrome-footer")) {
    next = next.replace(/<footer class="setup-footer public-chrome-footer">[\s\S]*?<\/footer>/, footer);
  } else if (LEGACY_FOOTER.test(next)) {
    next = next.replace(LEGACY_FOOTER, footer);
  } else {
    next = next.replace("</body>", `${footer}\n</body>`);
  }

  // The shared site header carries navigation and the theme toggle, so
  // the per-page breadcrumb (and the toggle inside it) is retired.
  next = next.replace(SOURCE_BREADCRUMB, "");
  next = injectSiteHeader(next, { pageName, manifest });

  next = next.replace(INLINE_THEME_INIT, "");
  next = next.replace(/[ \t]*<\/body>/, `${THEME_INIT_SCRIPT}\n</body>`);
  return next;
}

// XML has no view-source exemption either: the sitemap carried an internal
// rationale comment naming a session.
export function stripXmlComments(xml) {
  return String(xml).replace(/[ \t]*<!--[\s\S]*?-->[ \t]*\r?\n?/g, "");
}

// A built note carries an id anchor (<h3 id="note-…">); the source does not.
// Both shapes parse, so the transform stays idempotent.
const NOTE_PATTERN = /<h3(?:\s+id="[^"]*")?>(\d{4}-\d{2}-\d{2})\s*—\s*([\s\S]*?)<\/h3>\s*([\s\S]*?)(?=<h3(?:\s+id="[^"]*")?>\d{4}-\d{2}-\d{2}|<p class="small">Earlier notes|<\/section>)/g;

export function parseReleaseNotes(html) {
  const section = html.match(/<h2>(?:Release Notes|Every release note)<\/h2>([\s\S]*?)<\/section>/);
  if (!section) return [];
  const notes = [];
  // The capture stops before </section>; the last note needs that terminator
  // back or its body never closes and the oldest note silently vanishes.
  for (const match of `${section[1]}</section>`.matchAll(NOTE_PATTERN)) {
    notes.push({ date: match[1], title: match[2].trim(), body: match[3].trim() });
  }
  return assignNoteIds(notes);
}

// Stable, linkable anchors: note-YYYY-MM-DD, with -2, -3 for a second note
// on the same day (counted oldest first so an older anchor never moves).
function assignNoteIds(notes) {
  const seen = new Map();
  for (const note of [...notes].reverse()) {
    const count = (seen.get(note.date) || 0) + 1;
    seen.set(note.date, count);
    note.id = count === 1 ? `note-${note.date}` : `note-${note.date}-${count}`;
  }
  return notes;
}

function renderNote(note) {
  return `<h3 id="${note.id}">${note.date} — ${note.title}</h3>\n${note.body}`;
}

function xmlEscape(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function plainText(html) {
  return String(html)
    .replace(/<[^>]+>/g, " ")
    .replace(/&ldquo;|&rdquo;/g, '"')
    .replace(/&rsquo;|&lsquo;/g, "'")
    .replace(/&mdash;/g, "—")
    .replace(/&amp;/g, "&")
    .replace(/&[a-z]+;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * RSS 2.0 feed of every release note, generated from the same parse as the
 * status and changelog pages, so the feed cannot say something they do not.
 */
export function renderChangelogFeed(notes, { siteUrl, pagePath = "changelog.html", feedPath = "changelog.xml", title = "Franchise Architect: Football — Changelog" } = {}) {
  const base = String(siteUrl).replace(/\/?$/, "/");
  const items = notes.map((note) => {
    const link = `${base}${pagePath}#${note.id}`;
    return [
      "    <item>",
      `      <title>${xmlEscape(note.title)}</title>`,
      `      <link>${xmlEscape(link)}</link>`,
      `      <guid isPermaLink="true">${xmlEscape(link)}</guid>`,
      `      <pubDate>${new Date(`${note.date}T12:00:00Z`).toUTCString()}</pubDate>`,
      `      <description>${xmlEscape(plainText(note.body))}</description>`,
      "    </item>"
    ].join("\n");
  });
  const newest = notes[0] ? new Date(`${notes[0].date}T12:00:00Z`).toUTCString() : new Date(0).toUTCString();
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    "  <channel>",
    `    <title>${xmlEscape(title)}</title>`,
    `    <link>${xmlEscape(`${base}${pagePath}`)}</link>`,
    `    <atom:link href="${xmlEscape(`${base}${feedPath}`)}" rel="self" type="application/rss+xml" />`,
    "    <description>Every dated change to Franchise Architect: Football, newest first.</description>",
    "    <language>en</language>",
    `    <lastBuildDate>${newest}</lastBuildDate>`,
    ...items,
    "  </channel>",
    "</rss>",
    ""
  ].join("\n");
}

/**
 * status.html keeps the newest `keep` notes and points at the archive; the
 * archive page carries every note. The source page stays complete so the
 * public-truth freshness gate (which reads the source) and the history both
 * keep one home.
 */
const CURRENT_STATUS_SECTIONS = /[ \t]*<section\b[^>]*\bid="(?:status|early-access|whats-next|known-issues)"[^>]*>[\s\S]*?<\/section>[ \t]*\r?\n?/g;

export function splitStatusNotes(html, { keep = 4, archiveHref = "./status-archive.html" } = {}) {
  const notes = parseReleaseNotes(html);
  if (notes.length <= keep) return { latest: html, archive: null, notes };
  const kept = notes.slice(0, keep).map(renderNote).join("\n");
  const pointer =
    `<p class="small">Earlier notes — ${notes.length - keep} more, back to ${notes[notes.length - 1].date} — are in the ` +
    `<a href="${archiveHref}">changelog</a>, also available as an <a href="./changelog.xml">RSS feed</a>.</p>`;
  const latest = html.replace(
    /(<h2>Release Notes<\/h2>)([\s\S]*?)(<\/section>)/,
    (whole, open, body, close) => `${open}\n${kept}\n${pointer}\n${close}`
  );
  const archiveDescription = "Every dated change to Franchise Architect: Football, newest first.";
  const archive = html
    .replace(/<title>[^<]*<\/title>/, "<title>Changelog — Franchise Architect: Football</title>")
    .replace(/<meta name="description" content="[^"]*"/, `<meta name="description" content="${archiveDescription}"`)
    .replace(/<meta property="og:title" content="[^"]*"/, '<meta property="og:title" content="Changelog — Franchise Architect: Football"')
    .replace(/<meta property="og:description" content="[^"]*"/, `<meta property="og:description" content="${archiveDescription}"`)
    .replace(/<h1>[^<]*<\/h1>/, "<h1>Changelog</h1>")
    .replace(CURRENT_STATUS_SECTIONS, "")
    .replace(/(<h2>Release Notes<\/h2>)([\s\S]*?)(<\/section>)/, (whole, open, body, close) =>
      `<h2>Every release note</h2>\n<p class="small">Newest first. The <a href="./status.html">updates page</a> carries the latest ${keep} and the <a href="./status.html#known-issues">known issues</a>; subscribe with the <a href="./changelog.xml">RSS feed</a>.</p>\n${notes.map(renderNote).join("\n")}\n${close}`
    );
  return { latest, archive, notes };
}

export function linkDocumentFragments(html, pagePath) {
  const route = pagePath.replace(/\.html$/, "");
  if (route === "./" || route === "index") return html;
  // The asset base points at the containing folder. A bare href="#section"
  // would resolve against that folder instead of this page's clean URL.
  return html.replace(/(<a\b[^>]*?\shref\s*=\s*)(["'])(#[^"']+)\2/gi,
    (match, attribute, quote, fragment) => `${attribute}${quote}./${route}${fragment}${quote}`);
}

/**
 * index.html is exempt from replacement, so it is asserted instead: its own
 * footer must carry every manifest destination or the exemption hides drift.
 */
export function inspectIndexFooter(html, manifest) {
  const footer = html.match(/<footer class="setup-footer"[^>]*>[\s\S]*?<\/footer>/)?.[0] || "";
  const hrefs = new Set([...footer.matchAll(/href="([^"]+)"/g)].map((m) => m[1]));
  // The root page does not link to itself.
  const missing = (manifest?.footerLinks || []).filter((href) => href !== "./index.html" && !hrefs.has(href));
  return { ok: missing.length === 0, missing };
}

// Social and install metadata, guaranteed on every public page at build. A
// page that declares its own og:title/description keeps it; one that does not
// inherits its <title> and meta description, so no page shares as a bare URL.
const THEME_COLOR_DARK = "#090c0e";
const THEME_COLOR_LIGHT = "#f3f6f2";

function attributeText(value) {
  return String(value || "").replace(/\s+/g, " ").trim().replace(/"/g, "&quot;");
}

export function ensurePageMetadata(html, { ogImageUrl = "https://playfranchisearchitect.com/images/cover.png" } = {}) {
  let next = html;
  const title = attributeText(next.match(/<title>([^<]*)<\/title>/)?.[1]);
  const description = attributeText(next.match(/<meta name="description" content="([^"]*)"/)?.[1]);
  const ogTitle = next.match(/<meta property="og:title" content="([^"]*)"/)?.[1] || title;
  const ogDescription = next.match(/<meta property="og:description" content="([^"]*)"/)?.[1] || description;
  const tags = [];
  const missing = (pattern) => !pattern.test(next);
  if (missing(/property="og:title"/)) tags.push(`<meta property="og:title" content="${title}" />`);
  if (missing(/property="og:description"/) && description) tags.push(`<meta property="og:description" content="${description}" />`);
  if (missing(/property="og:type"/)) tags.push('<meta property="og:type" content="website" />');
  if (missing(/property="og:site_name"/)) tags.push('<meta property="og:site_name" content="Franchise Architect: Football" />');
  // Every share image this site publishes is a 1200x630 card.
  if (missing(/property="og:image:width"/)) tags.push('<meta property="og:image:width" content="1200" />', '<meta property="og:image:height" content="630" />');
  if (missing(/property="og:image:alt"/)) tags.push(`<meta property="og:image:alt" content="${ogTitle}" />`);
  if (missing(/name="twitter:card"/)) tags.push('<meta name="twitter:card" content="summary_large_image" />');
  if (missing(/name="twitter:title"/)) tags.push(`<meta name="twitter:title" content="${ogTitle}" />`);
  if (missing(/name="twitter:description"/) && ogDescription) tags.push(`<meta name="twitter:description" content="${ogDescription}" />`);
  if (missing(/name="twitter:image"/)) tags.push(`<meta name="twitter:image" content="${ogImageUrl}" />`);
  if (missing(/name="theme-color"/)) {
    tags.push(`<meta name="theme-color" content="${THEME_COLOR_DARK}" media="(prefers-color-scheme: dark)" />`);
    tags.push(`<meta name="theme-color" content="${THEME_COLOR_LIGHT}" media="(prefers-color-scheme: light)" />`);
  }
  if (missing(/rel="icon"/)) tags.push('<link rel="icon" href="./favicon.svg" type="image/svg+xml" />');
  if (missing(/rel="apple-touch-icon"/)) tags.push('<link rel="apple-touch-icon" href="./images/apple-touch-icon.png" />');
  if (missing(/rel="manifest"/)) tags.push('<link rel="manifest" href="./manifest.webmanifest" />');
  if (tags.length) next = next.replace("</head>", `    ${tags.join("\n    ")}\n  </head>`);
  return ensureStructuredData(next);
}

// ── Structured data ──────────────────────────────────────────────
//
// One JSON-LD block per secondary page, generated here so there is a single
// implementation: a BreadcrumbList for every indexable page below the root,
// plus a FAQPage built from the page's own <details><summary> questions, so
// the markup cannot say something the visible page does not.
//
// The block is data (type application/ld+json), never executed. The edge
// policy still hashes every inline <script> body, so each page that carries a
// block adds one hash to the site-wide Content-Security-Policy header. That is
// why a page gets exactly one block (an @graph), and why the root page, the
// app shell and noindex pages get none from here.
const STRUCTURED_DATA_BLOCK = /[ \t]*<script type="application\/ld\+json" data-structured-data>[\s\S]*?<\/script>[ \t]*\r?\n?/;
const SITE_NAME = "Franchise Architect: Football";

const NAMED_ENTITIES = Object.freeze({
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
  ldquo: "“", rdquo: "”", lsquo: "‘", rsquo: "’",
  mdash: "—", ndash: "–", hellip: "…", middot: "·", divide: "÷"
});

function textFromHtml(html) {
  return String(html ?? "")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#(\d+);/g, (whole, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (whole, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&([a-z]+);/gi, (whole, name) => NAMED_ENTITIES[name.toLowerCase()] ?? " ")
    .replace(/\s+/g, " ")
    .replace(/\s+([.,;:!?])/g, "$1")
    .trim();
}

/** Question and answer text for every <details><summary> pair in a page. */
export function parseFaqEntries(html) {
  const entries = [];
  for (const match of String(html).matchAll(/<details\b[^>]*>\s*<summary\b[^>]*>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/g)) {
    const question = textFromHtml(match[1]);
    const answer = textFromHtml(match[2]);
    if (question && answer) entries.push({ question, answer });
  }
  return entries;
}

/**
 * The JSON-LD graph for a built page, or null when the page should carry
 * none. Reads the canonical link the build has already written, so the URLs
 * in the markup are the URLs the page declares for itself.
 */
export function buildStructuredData(html) {
  const source = String(html);
  const canonical = source.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
  if (!canonical || /<meta name="robots" content="[^"]*noindex/i.test(source)) return null;
  let url;
  try {
    url = new URL(textFromHtml(canonical));
  } catch {
    return null;
  }
  if (url.pathname === "/" || /\/index\.html$/.test(url.pathname)) return null;
  const pageName = textFromHtml(source.match(/<title>([^<]*)<\/title>/)?.[1]).split(" — ")[0].trim();
  if (!pageName) return null;
  const graph = [{
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: SITE_NAME, item: `${url.origin}/` },
      { "@type": "ListItem", position: 2, name: pageName, item: url.href }
    ]
  }];
  // Only a page laid out as a FAQ is described as one; a stray <details>
  // elsewhere is not a published question.
  const faq = /class="site-faq"/.test(source) ? parseFaqEntries(source) : [];
  if (faq.length) {
    graph.push({
      "@type": "FAQPage",
      url: url.href,
      mainEntity: faq.map((entry) => ({
        "@type": "Question",
        name: entry.question,
        acceptedAnswer: { "@type": "Answer", text: entry.answer }
      }))
    });
  }
  return { "@context": "https://schema.org", "@graph": graph };
}

/** Write (or refresh) the page's single structured-data block. Idempotent. */
export function ensureStructuredData(html) {
  const data = buildStructuredData(html);
  const without = String(html).replace(STRUCTURED_DATA_BLOCK, "");
  if (!data) return without;
  // "<" never appears raw inside the block, so no text can close the element.
  const json = JSON.stringify(data).replaceAll("<", "\\u003c");
  return without.replace("</head>", `    <script type="application/ld+json" data-structured-data>${json}</script>\n  </head>`);
}
