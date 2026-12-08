import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { inspectSimulationClaims } from "./lib/simulation-methodology.mjs";

// Public-truth gate (S70): every numeric or architectural claim on a public
// page must match derived source truth, and internal Studio governance
// vocabulary may never ship on a public surface. Fails closed at build.

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

const TEAM_COUNT = 32;

export function engineModuleCount(root = rootDir) {
  return fs.readdirSync(path.join(root, "src", "engine")).filter((name) => name.endsWith(".js")).length;
}

// Claims that were previously published and proven false or dev-facing.
// Comments are stripped before matching, so this guards shipped text.
const FORBIDDEN_PUBLIC_CLAIMS = [
  /IndexedDB \(250MB\)/i,
  /API Routes/,
  /last 10 major decisions/i,
  /Three Persistence Layers/i
];

// Internal lifecycle/governance vocabulary that must stay in the ops plane.
const FORBIDDEN_INTERNAL_VOCAB = [
  /\bSPARKED\b/,
  /\bFORGE\b/,
  /founder/i,
  /Vault Salvage/i,
  /Studio OS/
];

// Ops-plane words that read as jargon or leak process on the marketing and
// legal pages (S113). Scoped to the public website (top-level pages, their
// metadata and the generated changelog), not to in-game modules, where a word
// like "receipt" is a deliberate piece of game vocabulary.
export const FORBIDDEN_MARKETING_VOCAB = [
  /\breceipts?\b/i,
  /\bshards?\b/i,
  /\bSIL\b/,
  /\bS\d{2,3}\b/,
  /\bcanon(?!ical)\w*/i,
  /\bschema \d/i,
  /\ballowlist/i,
  /Studio OS/
];

// The website surfaces the marketing gate reads. game.html is the app shell and
// is covered by FORBIDDEN_INTERNAL_VOCAB only.
export const MARKETING_JSON_SURFACES = ["public-identity.json", "agents.json", "footer-manifest.json", "content/claims.json", "stats-surface.json", "manifest.webmanifest", ".well-known/llms.txt"];

export function marketingVocabularyProblems(name, text) {
  const problems = [];
  for (const pattern of FORBIDDEN_MARKETING_VOCAB) {
    const match = text.match(pattern);
    if (match) problems.push(`${name} uses internal/jargon wording "${match[0]}" (${pattern})`);
  }
  return problems;
}

// Visible text only: markup attributes such as rel="canonical" or a JSON-LD
// "@context": "https://schema.org" are not copy.
function visibleCopy(html) {
  return stripComments(html)
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<(?!meta\b)[^>]+>/gi, " ")
    .replace(/<meta\b[^>]*\bcontent="([^"]*)"[^>]*>/gi, " $1 ");
}

/** Scan built output (pages, generated changelog and feed) for the same words. */
export function inspectBuiltPublicVocabulary(outDir, files) {
  const problems = [];
  for (const name of files) {
    const file = path.join(outDir, name);
    if (!fs.existsSync(file)) continue;
    if (name === "game.html") continue;
    const raw = fs.readFileSync(file, "utf8");
    const text = name.endsWith(".html") ? visibleCopy(raw) : raw;
    problems.push(...marketingVocabularyProblems(name, text));
  }
  return { ok: problems.length === 0, problems };
}

function stripComments(html) {
  return html.replace(/<!--[\s\S]*?-->/g, "");
}

// S94: a claim can be false by going stale, and nothing above can see that.
// Every check in this file compares a published value to a derived one, so the
// gate stays green for a page whose newest release note predates the newest
// shipped session by any margin at all -- which is how status.html came to tell
// visitors the game had been idle for three weeks while four of the project's
// most significant arcs shipped unannounced. One session is the honest
// tolerance: the note lands at closeout, so being one behind is in-flight and
// being two behind is a page that stopped tracking the product.
const RELEASE_NOTE_SESSION_TOLERANCE = 1;

function newestReleaseNoteDate(html) {
  const dates = [...html.matchAll(/<h3>\s*(\d{4}-\d{2}-\d{2})\s*[—-]/g)].map((match) => match[1]).sort();
  return dates.length ? dates[dates.length - 1] : null;
}

export function inspectReleaseNoteFreshness(root = rootDir) {
  const statusPath = path.join(root, "public", "status.html");
  const statusPath_exists = fs.existsSync(statusPath);
  if (!statusPath_exists) return { ok: true, problems: [], skipped: "status.html absent" };
  const published = newestReleaseNoteDate(stripComments(fs.readFileSync(statusPath, "utf8")));
  if (!published) {
    return {
      ok: false,
      problems: ["status.html no longer carries a dated release note; the freshness gate cannot see the page"],
      published: null
    };
  }
  const status = JSON.parse(fs.readFileSync(path.join(root, "context", "PROJECT_STATUS.json"), "utf8"));
  const shippedAt = String(status.lastUpdated || "").slice(0, 10);
  const lastSession = Number(status.lastSession || status.currentSession || 0);
  if (!shippedAt || !lastSession) return { ok: true, problems: [], skipped: "no shipped session recorded" };

  // Count sessions, not days. Days punish a quiet week; sessions measure the
  // thing that actually goes unannounced.
  const publishedSession = sessionForDate(root, published);
  const behind = publishedSession === null ? null : lastSession - publishedSession;
  const problems = [];
  // S136: CURRENT_STATE moved from "- date: Session N" bullets to
  // "## date — Session N" headings and this lookup returned nothing, so the
  // gate skipped itself for weeks and stayed green. A ledger this reader
  // cannot parse at all is a blind gate, and a blind gate must say so.
  if (sessionLedgerUnreadable(root)) {
    problems.push(
      "context/CURRENT_STATE.md carries no session entry this gate can read " +
      "(expected '## YYYY-MM-DD — Session N' or '- YYYY-MM-DD: Session N'); release-note freshness is unverified."
    );
  }
  if (behind !== null && behind > RELEASE_NOTE_SESSION_TOLERANCE) {
    problems.push(
      `status.html newest release note is ${published} (session ${publishedSession}); ` +
      `PROJECT_STATUS lastSession is ${lastSession} dated ${shippedAt} — ${behind} sessions unpublished ` +
      `(tolerance ${RELEASE_NOTE_SESSION_TOLERANCE}). Write the player-facing note for what shipped.`
    );
  }
  return { ok: problems.length === 0, problems, published, publishedSession, lastSession, behind };
}

// Resolve a published date to the newest session recorded on or before it, so
// the gate tracks a moving target instead of a one-time literal.
const SESSION_ENTRY = /^(?:- |#{2,3} )(\d{4}-\d{2}-\d{2})\s*(?::|—|-)\s*Session (\d+)/gm;

function sessionEntries(root) {
  const statePath = path.join(root, "context", "CURRENT_STATE.md");
  if (!fs.existsSync(statePath)) return null;
  return [...fs.readFileSync(statePath, "utf8").matchAll(SESSION_ENTRY)]
    .map((match) => ({ date: match[1], session: Number(match[2]) }));
}

function sessionLedgerUnreadable(root) {
  const entries = sessionEntries(root);
  return entries !== null && entries.length === 0;
}

function sessionForDate(root, isoDate) {
  const all = sessionEntries(root);
  if (all === null) return null;
  const entries = all
    .filter((entry) => entry.date <= isoDate)
    .sort((a, b) => b.session - a.session);
  return entries.length ? entries[0].session : null;
}

/**
 * Every file actually shipped to players from public/ that could carry a claim:
 * markup and browser modules, recursively. Build output and vendored assets are
 * excluded by extension rather than by directory, so a new subdirectory is
 * covered the day it appears instead of the day someone remembers to add it.
 */
function collectShippedSurfaces(dir, prefix = "") {
  const found = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
      found.push(...collectShippedSurfaces(path.join(dir, entry.name), relative));
    } else if (/\.(html|js)$/i.test(entry.name)) {
      found.push(relative);
    }
  }
  return found.sort();
}

export function inspectPublicTruth(root = rootDir) {
  const publicDir = path.join(root, "public");
  const problems = [];
  problems.push(...inspectReleaseNoteFreshness(root).problems);

  // S94: the methodology page publishes the engine's own gate constants. If the
  // engine's ceiling moves and the page does not, the page becomes a confident
  // lie about a number the build is simultaneously enforcing.
  // Checked on the SOURCE page, not only the built one: the block lives in
  // source so the dev server and the browser suite see real figures, which means
  // source is also where a hand-edit would land. Checking only the build output
  // would let a drifted source pass until someone happened to run a build.
  for (const candidate of [
    path.join(root, "public", "simulation.html"),
    path.join(root, "static", "simulation.html")
  ]) {
    if (fs.existsSync(candidate)) {
      problems.push(...inspectSimulationClaims(fs.readFileSync(candidate, "utf8")).problems);
    }
  }

  const engineCount = engineModuleCount(root);
  // S94: landing.html was merged into index.html and is now an edge 301. The
  // engine-system and rival-club claims moved with it, so this gate follows
  // them rather than silently losing its subject.
  const landing = stripComments(fs.readFileSync(path.join(publicDir, "index.html"), "utf8"));

  // S113: the landing page no longer publishes a source-file count (a count of
  // modules is not a player-facing fact). The gate still refuses a literal
  // count that disagrees with src/engine, should one ever come back.
  const statedEngineCounts = [...landing.matchAll(/(\d+) Engine Systems|class="stat-num">(\d+)<\/strong><span class="stat-label">Engine Systems/g)]
    .map((m) => Number(m[1] ?? m[2]));
  const derivedEngineCount = landing.includes("{{ENGINE_SYSTEM_COUNT}}");
  if (statedEngineCounts.length && derivedEngineCount) problems.push("index.html has conflicting derived and literal engine-system counts");
  for (const stated of statedEngineCounts) {
    if (stated !== engineCount) {
      problems.push(`index.html claims ${stated} engine systems but src/engine contains ${engineCount} modules`);
    }
  }

  // Whitespace-tolerant, and it fails when it stops matching at all. The
  // engine-count branch above already pushes a problem on an empty match set;
  // this one silently passed instead — and S94 had to hand-repair this exact
  // pattern when the markup moved from <div> to <strong>. A gate that goes quiet
  // when its subject moves is worse than no gate, because its green is read as
  // evidence.
  const rivalMatch = landing.match(/class="stat-num"\s*>\s*(\d+)\s*<\/strong>\s*<span class="stat-label"\s*>\s*Rival Front Offices/);
  if (!rivalMatch) {
    problems.push("index.html no longer states the rival-front-office count in a shape this gate can read; update check-public-truth.mjs if that is intentional");
  }
  if (rivalMatch && Number(rivalMatch[1]) !== TEAM_COUNT - 1) {
    problems.push(`index.html claims ${rivalMatch[1]} rival front offices but the league has ${TEAM_COUNT - 1}`);
  }

  // S109: the engine and rival counts were gated; the legacy-tier count beside
  // them was not. Derived from the tier table the engine actually uses.
  const legacyPath = path.join(root, "src", "engine", "gmLegacyScore.js");
  if (fs.existsSync(legacyPath)) {
    const tierCount = (fs.readFileSync(legacyPath, "utf8").match(/^\s*tier:\s*\d+,/gm) || []).length;
    const tierMatch = landing.match(/<strong(?: class="stat-num")?>\s*(\d+)\s*<\/strong>\s*<span class="stat-label">\s*GM Legacy Tiers/);
    if (!tierMatch) {
      problems.push("index.html no longer states the GM legacy tier count in a shape this gate can read; update check-public-truth.mjs if that is intentional");
    } else if (Number(tierMatch[1]) !== tierCount) {
      problems.push(`index.html claims ${tierMatch[1]} GM legacy tiers but gmLegacyScore.js declares ${tierCount}`);
    }
  }

  // S101 — this walked only the TOP level of public/ and only `.html`, so
  // `public/lib/*.js` (87 shipped modules) and any future subdirectory sat
  // outside the gate's denominator entirely. The surface is clean today; it was
  // simply unguarded. A gate that does not declare its population cannot promise
  // anything about the files it never looked at.
  const shippedFiles = collectShippedSurfaces(publicDir);
  for (const relativeName of shippedFiles) {
    const name = relativeName;
    const source = stripComments(fs.readFileSync(path.join(publicDir, relativeName), "utf8"));
    for (const pattern of FORBIDDEN_PUBLIC_CLAIMS) {
      if (pattern.test(source)) problems.push(`${name} ships a retired/false claim matching ${pattern}`);
    }
    for (const pattern of FORBIDDEN_INTERNAL_VOCAB) {
      if (pattern.test(source)) problems.push(`${name} leaks internal vocabulary matching ${pattern}`);
    }
  }

  for (const jsonName of ["public-identity.json", "agents.json", "footer-manifest.json"]) {
    const source = fs.readFileSync(path.join(publicDir, jsonName), "utf8");
    for (const pattern of FORBIDDEN_INTERNAL_VOCAB) {
      if (pattern.test(source)) problems.push(`${jsonName} leaks internal vocabulary matching ${pattern}`);
    }
  }

  // Website copy: every top-level page except the app shell, plus the
  // metadata and claims sources it is rendered from.
  const marketingPages = shippedFiles.filter((name) => /^[^/]+\.html$/.test(name) && name !== "game.html");
  for (const name of marketingPages) {
    problems.push(...marketingVocabularyProblems(name, visibleCopy(fs.readFileSync(path.join(publicDir, name), "utf8"))));
  }
  for (const name of MARKETING_JSON_SURFACES) {
    const file = path.join(publicDir, name);
    if (fs.existsSync(file)) problems.push(...marketingVocabularyProblems(name, fs.readFileSync(file, "utf8")));
  }

  const surfaceCount = shippedFiles.length;

  const ogImage = path.join(publicDir, "images", "cover.png");
  const referencesCover = shippedFiles.some((name) =>
    fs.readFileSync(path.join(publicDir, name), "utf8").includes("images/cover.png")
  );
  if (referencesCover && !fs.existsSync(ogImage)) {
    problems.push("public pages reference images/cover.png but the file does not exist (broken social shares)");
  }

  return { problems, engineCount, surfaceCount, ok: problems.length === 0 };
}

export function assertPublicTruth(root = rootDir) {
  const report = inspectPublicTruth(root);
  if (!report.ok) {
    throw new Error(`public-truth gate failed:\n- ${report.problems.join("\n- ")}`);
  }
  return report;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const report = assertPublicTruth();
    console.log(`public-truth gate: OK (${report.engineCount} engine systems verified · ${report.surfaceCount} shipped surfaces scanned)`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
