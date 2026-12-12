import test from "node:test";
import assert from "node:assert/strict";
// S186 window-storm guard: spawnSync comes from the hardened wrapper (forces
// windowsHide:true), never raw node:child_process — this file spawns ~15 children.
import { spawnSync } from "../scripts/lib/safe-spawn.mjs";
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseHumanItems, parseUnifiedItems } from "../scripts/lib/task-board.mjs";
import { ensureAges } from "../scripts/lib/human-action-ages.mjs";
import { classifyBlocker } from "../scripts/lib/blocker-rules.mjs";
import { SCAN_ROOTS, scanDirectChildProcessImports } from "../scripts/check-windows-hide.mjs";
import { RESPONSIVE_TABS, responsiveCaptureFailures } from "../scripts/lib/responsive-evidence-contract.mjs";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

test("task board parser extracts table and human-blocked items", () => {
  const markdown = `
## Human Action Required

- [ ] GitHub Pages deploy pipeline requires repo secrets configuration

| # | Item | Status |
|---|------|--------|
| 1 | Map-based player/team index | 🔜 Next sprint |
`;

  const items = parseUnifiedItems(markdown);
  assert.equal(items.length, 2);
  const mapItem = items.find((item) => item.title.includes("Map-based"));
  assert.equal(Boolean(mapItem), true);
  assert.equal(mapItem.status, "open");
  assert.equal(parseHumanItems(markdown).length, 1);
});

test("human-action age ledger consumes the canonical task-board parser", () => {
  const root = mkdtempSync(join(tmpdir(), "fa-human-ages-"));
  const markdown = `## Human Action Required\n\n- [ ] **Received email receipt** — verify delivery (~3 sessions)\n`;
  const ledger = ensureAges(markdown, { root, currentSession: 57 });
  assert.deepEqual(Object.keys(ledger), ["Received email receipt"]);
  assert.equal(ledger["Received email receipt"].session, 57);
  const persisted = JSON.parse(readFileSync(join(root, "portfolio", "HUMAN_ACTION_AGES.json"), "utf8"));
  assert.deepEqual(persisted, ledger);
});

test("architecture evidence uses non-mutating, self-validating authorities", () => {
  assert.equal(existsSync(join(repoRoot, "scripts", "split-app.mjs")), false);
  assert.equal(existsSync(join(repoRoot, "scripts", "capture-theme.mjs")), false);
  const responsive = readFileSync(join(repoRoot, "scripts", "responsive-evidence.mjs"), "utf8");
  const responsiveTabIds = new Set(RESPONSIVE_TABS.map(({ id }) => id));
  assert.match(responsive, /for \(const \{ id: tabId, label \} of RESPONSIVE_TABS\)/);
  for (const tab of ["overviewTab", "rosterTab", "contractsTab", "scoutingTab", "historyTab", "statsTab", "settingsTab"]) {
    assert.ok(responsiveTabIds.has(tab), `Missing required responsive tab ${tab}`);
  }
  assert.deepEqual(responsiveCaptureFailures([], ["desktop-game-overview-light"]), ["desktop-game-overview-light: required capture missing"]);
  assert.match(responsive, /runtimeErrors/);
});

test("every script that launches Chromium honors the PLAYWRIGHT_CHANNEL it is given", () => {
  // S119: public QA launched bare Chromium while responsive evidence honored the
  // channel, so on a host with only installed Chrome one capture ran and one failed.
  const scripts = readdirSync(join(repoRoot, "scripts"), { recursive: true })
    .filter((name) => /\.m?js$/.test(name))
    .map((name) => [name, readFileSync(join(repoRoot, "scripts", name), "utf8")])
    .filter(([, source]) => /chromium\.launch\(/.test(source));
  assert.ok(scripts.some(([name]) => name.endsWith("capture-public-qa.mjs")), "the scan sees capture-public-qa");
  for (const [name, source] of scripts) {
    for (const launch of source.match(/chromium\.launch\([^;]*\)/g) || []) {
      assert.match(launch, /channel: process\.env\.PLAYWRIGHT_CHANNEL/, `${name}: ${launch}`);
    }
  }
});

test("task board parser keeps completed three-column rows out of open queues", () => {
  const markdown = `
| # | Item | Status |
|---|------|--------|
| 1 | localStorage rewind size guard | ✅ Done |
| 2 | Next launch evidence | 🔜 Next sprint |
`;

  const items = parseUnifiedItems(markdown);
  assert.equal(items.find((item) => item.title.includes("localStorage")).status, "done");
  assert.equal(items.find((item) => item.title.includes("Next launch")).status, "open");
});

test("blocker classifier maps GitHub Pages secret work to an agent-attemptable probe", () => {
  const result = classifyBlocker("GitHub Pages deploy pipeline requires repo secrets configuration");
  assert.equal(result.attemptable, true);
  assert.equal(result.capabilities.includes("github.repo"), true);
  assert.equal(result.probeCommands.includes("gh auth status"), true);
});

test("startup and blocker protocol scripts load without missing helper modules", () => {
  const blocker = spawnSync(process.execPath, ["scripts/blocker-preflight.mjs", "--json"], {
    cwd: process.cwd(),
    encoding: "utf8"
  });
  assert.equal(blocker.status, 0, blocker.stderr);
  assert.doesNotThrow(() => JSON.parse(blocker.stdout));

  const startup = spawnSync(process.execPath, ["scripts/render-startup-brief.mjs"], {
    cwd: process.cwd(),
    encoding: "utf8"
  });
  assert.equal(startup.status, 0, startup.stderr);
});

test("documented Studio protocol shims load", () => {
  for (const args of [
    ["scripts/set-active-skill.mjs", "audit"],
    ["scripts/lib/skill-profile.mjs", "audit"],
    ["scripts/check-brief-staleness.mjs"],
    ["scripts/credential-watch.mjs", "--silent"],
    ["scripts/ark.mjs", "drain", "--silent"],
    ["scripts/record-skill-cost.mjs", "--skill", "studio-closeout", "--phase", "start"],
    ["scripts/sample-codebase.mjs", "--max-tokens", "1200", "--json"],
    ["scripts/render-audit-md.mjs", "--check"],
    ["scripts/cache-genius-list.mjs", "--write"],
    ["scripts/ops.mjs", "blocker-preflight", "--json"],
    ["scripts/ops.mjs", "genius-list"],
    ["scripts/ops.mjs", "cache-genius-list", "--check"],
    ["scripts/ops.mjs", "innovation-pack", "--dry-run"],
    ["scripts/ops.mjs", "launch-evidence", "--fixture", "test/fixtures/launch-evidence-ready.json"]
  ]) {
    const result = spawnSync(process.execPath, args, {
      cwd: process.cwd(),
      encoding: "utf8"
    });
    assert.equal(result.status, 0, `${args.join(" ")}\n${result.stderr}`);
  }
});


test("sample-codebase emits bounded JSON with prioritized live files", () => {
  const result = spawnSync(process.execPath, ["scripts/sample-codebase.mjs", "--max-tokens", "25000", "--json"], {
    cwd: process.cwd(),
    encoding: "utf8"
  });
  assert.equal(result.status, 0, result.stderr);
  const sample = JSON.parse(result.stdout);
  assert.equal(sample.maxTokens, 25000);
  assert.equal(sample.usedTokens <= 25000, true);
  assert.equal(sample.files.length > 0, true);
  assert.equal(sample.files[0].path, "public/app.js");
  assert.equal(sample.files.some((file) => file.path === "scripts/ops.mjs"), true);
  assert.equal(sample.files.some((file) => file.path.includes("node_modules")), false);
});


test("ops genius-list emits a parseable cache summary", () => {
  const result = spawnSync(process.execPath, ["scripts/ops.mjs", "genius-list"], {
    cwd: process.cwd(),
    encoding: "utf8"
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /genius list: (open|exhausted)/);
  const jsonStart = result.stdout.indexOf("{");
  assert.equal(jsonStart >= 0, true);
  const cache = JSON.parse(result.stdout.slice(jsonStart));
  assert.equal(typeof cache.status, "string");
  assert.equal(Array.isArray(cache.items), true);
  assert.equal(Array.isArray(cache.closed), true);
});

test("windows-hide guard detects dynamic child_process imports", () => {
  const dir = mkdtempSync(join(tmpdir(), "vsfgm-window-guard-"));
  const script = join(dir, "dynamic.mjs");
  // String is split so the guard (which now scans test/ too) never self-matches this line.
  writeFileSync(script, "const cp = await import('node:" + "child_process');\nvoid cp;\n");
  const violations = scanDirectChildProcessImports(dir);
  assert.equal(violations.length, 1);
  assert.match(violations[0].file, /dynamic\.mjs$/);
});

test("windows-hide guard scans both scripts/ and test/ and the tree is clean", () => {
  assert.equal(SCAN_ROOTS.some((root) => /[\\/]scripts$/.test(root)), true);
  assert.equal(SCAN_ROOTS.some((root) => /[\\/]test$/.test(root)), true);
  // Default scan (scripts/ + test/) must be clean — a raw child_process import in
  // either tree would surface here and in `node scripts/check-windows-hide.mjs`.
  assert.deepEqual(scanDirectChildProcessImports(), []);
  // Array-of-roots form catches a violation planted under a test-style tree.
  const dir = mkdtempSync(join(tmpdir(), "vsfgm-window-guard-roots-"));
  writeFileSync(join(dir, "raw.test.js"), "const { spawnSync } = require('node:" + "child_process');\nvoid spawnSync;\n");
  const violations = scanDirectChildProcessImports([dir]);
  assert.equal(violations.length, 1);
});

test("closeout brief renderer writes a public-safe markdown artifact", () => {
  const dir = mkdtempSync(join(tmpdir(), "vsfgm-closeout-"));
  mkdirSync(join(dir, ".cache"), { recursive: true });
  const input = join(dir, ".cache", "brief.json");
  writeFileSync(input, JSON.stringify({
    session: "TEST",
    date: "2026-06-15",
    repo: "franchise-architect-football",
    headline: "Test brief",
    items: [{ title: "Protocol shim", projectImpact: 7, ecosystemImpact: 5, evidence: "renderer wrote markdown" }],
    followUps: [],
    blockers: [],
    honestyLedger: []
  }));

  const result = spawnSync(process.execPath, [join(repoRoot, "scripts/render-closeout-brief.mjs"), "--input", input, "--ascii"], {
    cwd: dir,
    encoding: "utf8"
  });

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Protocol shim/);
  assert.equal(existsSync(join(dir, "docs", "CLOSEOUT_BRIEF_TEST_2026-06-15.md")), true);
});

test("startup brief treats live pctUsed 1 as one percent, not full", () => {
  const source = readFileSync(resolve(repoRoot, "scripts/render-startup-brief.mjs"), "utf8");
  assert.match(source, /const meterUsedPctRaw = meter\.live \? meter\.pctUsed : meter\.pctUsed \* 100;/);
  assert.doesNotMatch(source, /meter\.pctUsed > 1 \? meter\.pctUsed : meter\.pctUsed \* 100/);
});

test("startup brief always renders the canonical human pressure block", () => {
  const result = spawnSync(process.execPath, ["scripts/render-startup-brief.mjs"], {
    cwd: process.cwd(),
    encoding: "utf8"
  });
  assert.equal(result.status, 0, result.stderr);
  const brief = readFileSync(resolve(repoRoot, "docs/STARTUP_BRIEF.md"), "utf8");
  assert.match(brief, /HUMAN PRESSURE/);
});

test("startup brief derives modern SIL dates/averages and keeps Max Plan cost notional", () => {
  const result = spawnSync(process.execPath, ["scripts/render-startup-brief.mjs"], {
    cwd: process.cwd(),
    encoding: "utf8"
  });
  assert.equal(result.status, 0, result.stderr);
  const brief = readFileSync(resolve(repoRoot, "docs/STARTUP_BRIEF.md"), "utf8");
  assert.doesNotMatch(brief, /Avg3:\s*\?/);
  assert.doesNotMatch(brief, /closeout\s+\?d/);
  assert.doesNotMatch(brief, /active = newest o/);
  assert.match(brief, /Max flat-rate/);
  assert.match(brief, /\/7d notional · no alarm/);
  assert.doesNotMatch(brief, /Cost\s+.*real \$/);
  assert.match(brief, /game · deployed\/public-unlaunched/);
  assert.match(brief, /GENIUS HIT LIST/);
  assert.match(brief, /ops\.mjs genius-list/);
  assert.match(brief, /Compliance\s+37\/37 \(100%\)/);
  assert.match(brief, /Revenue sig\.\s+prelaunch · not applicable/);
});

test("genius cache check/write reports latest audit truthfully", () => {
  const write = spawnSync(process.execPath, ["scripts/cache-genius-list.mjs", "--write"], {
    cwd: process.cwd(),
    encoding: "utf8"
  });
  assert.equal(write.status, 0, write.stderr);

  const check = spawnSync(process.execPath, ["scripts/cache-genius-list.mjs", "--check"], {
    cwd: process.cwd(),
    encoding: "utf8"
  });
  assert.equal(check.status, 0, check.stderr);
  assert.match(check.stdout, /FRESH/);

  const cache = JSON.parse(readFileSync(resolve(repoRoot, ".cache/genius-list.json"), "utf8"));
  assert.equal(Array.isArray(cache.items), true);
  assert.equal(Array.isArray(cache.closed), true);
  assert.equal(cache.status, cache.items.length > 0 ? "open" : "exhausted");
});

const cacheGeniusScript = join("scripts", "cache-genius-list.mjs");

function writeGeniusAuditFixture(dir, { executionLog } = {}) {
  mkdirSync(join(dir, "docs"), { recursive: true });
  const lines = [
    "# Fixture Audit",
    "",
    "## Ranked Plan",
    "",
    "| # | Tier | Axis | Effort | Impact | Innov. | Priority | Item |",
    "|---|:-:|---|---|:-:|:-:|:-:|---|",
    "| 1 | A | gamification | 2h | 8 | 8 | 32.0 | **alpha-item** — first fixture item. |",
    "| 2 | B | observability | 1h | 7 | 4 | 20.0 | **beta-item** — evidence remains unverified until launch. |",
    "| 3 | C | security | 1h | 6 | 3 | 15.0 | **gamma-item** — third fixture item. |"
  ];
  if (executionLog) {
    lines.push("", "## Execution Log", "", "| Item | Status | Evidence |", "|---|---|---|", ...executionLog);
  }
  writeFileSync(join(dir, "docs", "AUDIT_2026-01-01_SESSION1.md"), `${lines.join("\n")}\n`);
}

function runGeniusCache(dir, flag) {
  return spawnSync(process.execPath, [join(repoRoot, cacheGeniusScript), flag], {
    cwd: dir,
    encoding: "utf8"
  });
}

test("genius cache falls back to TASK_BOARD status when audit has no Execution Log", () => {
  const dir = mkdtempSync(join(tmpdir(), "vsfgm-genius-taskboard-"));
  writeGeniusAuditFixture(dir);
  mkdirSync(join(dir, "context"), { recursive: true });
  writeFileSync(join(dir, "context", "TASK_BOARD.md"), `
## Session Fixture

| Item | Status |
|------|--------|
| alpha-item — shipped through task board only | Done |
| gamma-item — blocked through task board only | Blocked |
`);

  const write = runGeniusCache(dir, "--write");
  assert.equal(write.status, 0, write.stderr);

  const cache = JSON.parse(readFileSync(join(dir, ".cache", "genius-list.json"), "utf8"));
  assert.equal(cache.closed.includes("alpha-item"), true);
  assert.equal(cache.items.some((item) => item.slug === "alpha-item"), false);
  const beta = cache.items.find((item) => item.slug === "beta-item");
  assert.equal(beta.status, "open");
  const gamma = cache.items.find((item) => item.slug === "gamma-item");
  assert.equal(gamma.status, "open");
  assert.equal(gamma.blocked, true);
});
test("genius cache joins Execution Log status by slug and ignores prose substrings", () => {
  const dir = mkdtempSync(join(tmpdir(), "vsfgm-genius-cache-"));
  writeGeniusAuditFixture(dir, {
    executionLog: [
      "| alpha-item | Implemented | shipped in fixture evidence |",
      "| gamma-item | Blocked | waiting on founder action |"
    ]
  });

  const write = runGeniusCache(dir, "--write");
  assert.equal(write.status, 0, write.stderr);

  const cache = JSON.parse(readFileSync(join(dir, ".cache", "genius-list.json"), "utf8"));
  const openSlugs = cache.items.map((item) => item.slug);
  // Failure mode 1 (fixed): Execution Log "Implemented" must close the item.
  assert.equal(openSlugs.includes("alpha-item"), false);
  assert.equal(cache.closed.includes("alpha-item"), true);
  // Failure mode 2 (fixed): "unverified" prose in the Item cell must NOT read as done.
  const beta = cache.items.find((item) => item.slug === "beta-item");
  assert.equal(beta.status, "open");
  // Execution Log "Blocked" keeps the item open and records blocked:true.
  const gamma = cache.items.find((item) => item.slug === "gamma-item");
  assert.equal(gamma.status, "open");
  assert.equal(gamma.blocked, true);
});

test("genius cache --check is content-aware: newer-mtime cache contradicting the audit is STALE", () => {
  const dir = mkdtempSync(join(tmpdir(), "vsfgm-genius-check-"));
  writeGeniusAuditFixture(dir); // no Execution Log — all three items open

  const write = runGeniusCache(dir, "--write");
  assert.equal(write.status, 0, write.stderr);
  const fresh = runGeniusCache(dir, "--check");
  assert.equal(fresh.status, 0, fresh.stderr);
  assert.match(fresh.stdout, /FRESH/);

  // Corrupt the cache CONTENT (pretend beta-item is closed). The cache file's mtime is
  // now NEWER than the audit — the old mtime-only check would have said FRESH.
  const cachePath = join(dir, ".cache", "genius-list.json");
  const cache = JSON.parse(readFileSync(cachePath, "utf8"));
  cache.items = cache.items.filter((item) => item.slug !== "beta-item");
  cache.closed = ["beta-item"];
  writeFileSync(cachePath, `${JSON.stringify(cache, null, 2)}\n`);

  const stale = runGeniusCache(dir, "--check");
  assert.equal(stale.status, 1, stale.stdout + stale.stderr);
  assert.match(stale.stdout, /STALE/);

  // --write restores truth and --check goes FRESH again.
  assert.equal(runGeniusCache(dir, "--write").status, 0);
  assert.equal(runGeniusCache(dir, "--check").status, 0);
});

test("studio manifest launch state does not outrun active project blockers", () => {
  const manifest = JSON.parse(readFileSync(resolve(repoRoot, "context/STUDIO_MANIFEST.json"), "utf8"));
  const status = JSON.parse(readFileSync(resolve(repoRoot, "context/PROJECT_STATUS.json"), "utf8"));

  assert.equal(manifest.identity.slug, status.slug);
  if ((status.blockers || []).length > 0 || status.audience === "public-unlaunched") {
    assert.notEqual(manifest.identity.vaultStatus, "SPARKED");
  }
});
test("innovation-pack marker scan ignores intentional guard sentinels", () => {
  const result = spawnSync(process.execPath, ["scripts/ops.mjs", "innovation-pack", "--dry-run"], {
    cwd: process.cwd(),
    encoding: "utf8"
  });
  assert.equal(result.status, 0, result.stderr);
  assert.doesNotMatch(result.stdout, /Client-only runtime not implemented/);
  assert.doesNotMatch(result.stdout, /unresolved computed-block stub/);
  assert.doesNotMatch(result.stdout, /scripts\/lib\/task-board\.mjs/);
  assert.doesNotMatch(result.stdout, /test-receipt\.mjs|test\/test-receipt\.test\.js/);
  assert.doesNotMatch(result.stdout, /test\/return-digest\.test\.js/);
  // The pack must report the shipped second-order work from the *latest* audit.
  // This used to hardcode S62's three slugs, which made the assertion fail for
  // every session afterwards by construction rather than because anything broke.
  // Deriving the expectation from the sidecar keeps the real guarantee — shipped
  // innovations are surfaced — without pinning it to one session's content.
  const auditDir = resolve(repoRoot, "docs");
  // Older sidecars predate the `date`/`session` fields, so fall back to the
  // filename exactly as scripts/generate-innovation-pack.mjs does. Sorting on a
  // raw `String(undefined)` puts "undefined" above every real date.
  const latestSidecar = readdirSync(auditDir)
    .filter((name) => /^AUDIT_\d{4}-\d{2}-\d{2}(_SESSION\d+)?\.json$/i.test(name))
    .map((name) => {
      const audit = JSON.parse(readFileSync(resolve(auditDir, name), "utf8"));
      return {
        name,
        audit,
        date: String(audit.date || name.match(/^AUDIT_(\d{4}-\d{2}-\d{2})/)?.[1] || ""),
        session: Number(audit.session || name.match(/_SESSION(\d+)/i)?.[1] || 0)
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.session - a.session)[0];
  assert.ok(latestSidecar, "an audit sidecar must exist");

  const openItems = (latestSidecar.audit.items || [])
    .filter((item) => !/^(?:done|complete|completed|implemented|shipped)$/i.test(String(item.status || "")));
  if (openItems.length === 0) {
    assert.match(result.stdout, /No unclassified live innovation candidates remain/);
  } else {
    assert.match(result.stdout, /latest-audit-follow-through/);
    assert.match(result.stdout, new RegExp(`${openItems.length} open item${openItems.length === 1 ? "" : "s"}`));
  }

  const shippedSlugs = (latestSidecar.audit.secondOrderCandidates || [])
    .filter((item) => /^(?:done|complete|completed|shipped|second-order-shipped)$/i.test(String(item.status || "")))
    .map((item) => item.slug)
    .filter(Boolean);
  // scripts/generate-innovation-pack.mjs only ever reads the *latest* sidecar's
  // secondOrderCandidates (see latestAudit() there) — it has no notion of
  // history. So the real guarantee this test can check is "when the latest
  // audit shipped second-order work, the pack surfaces it." Not every honest
  // session ships second-order work — an exhausted audit lens legitimately
  // reports zero (see docs/AUDIT_2026-08-09_SESSION76.json, whose own brief
  // states "No second-order innovation candidates were pursued"). Requiring
  // shippedSlugs.length > 0 unconditionally reproduces the exact bug this test
  // was already rewritten once to fix (see comment above): failing by
  // construction for every honest zero-shipped session, not because anything
  // broke.
  for (const slug of shippedSlugs) {
    assert.ok(
      result.stdout.includes(slug),
      `innovation pack must surface shipped second-order item "${slug}"`
    );
  }
  assert.doesNotMatch(result.stdout, /Pending implementation|Pending classification/);
});

test("scheduled realism verification transfers one continuous sample and cannot be greened by tee or partial progress", () => {
  const workflow = readFileSync(
    resolve(repoRoot, ".github/workflows/realism-sweep.yml"),
    "utf8"
  );
  assert.match(workflow, /timeout-minutes:\s*60/);
  assert.match(workflow, /timeout-minutes:\s*45/);
  for (let segment = 1; segment <= 6; segment++) {
    const job = workflow.match(new RegExp(`  segment-${segment}:[\\s\\S]*?(?=\\n  segment-|$)`))?.[0] || "";
    assert.match(job, new RegExp(`needs: ${segment === 1 ? "long-smoke" : `segment-${segment - 1}`}`));
    assert.match(job, /uses: \.\/\.github\/workflows\/realism-segment\.yml/);
    assert.match(job, new RegExp(`previous_segment: ${segment - 1}\\b`));
  }
  const reusable = readFileSync(resolve(repoRoot, ".github/workflows/realism-segment.yml"), "utf8");
  assert.match(reusable, /shell:\s*bash/);
  assert.match(reusable, /set -o pipefail/);
  assert.match(reusable, /verifyRealism\.js[\s\S]*\|\s*tee/);
  assert.match(reusable, /--seasons 24/);
  assert.match(reusable, /--max-seasons-per-run 4/);
  assert.match(reusable, /args\+=\(--resume\)/);
  assert.match(reusable, /gh run download "\$GITHUB_RUN_ID"/);
  assert.match(reusable, /--name "realism-segment-\$\{PREVIOUS_SEGMENT\}"/);
  assert.match(reusable, /test "\$status" -eq 75/);
  assert.match(reusable, /else test "\$status" -eq 0/);
  assert.match(reusable, /report\.progression\.observedSeasons, 24/);
  assert.match(reusable, /report\.execution\.continuousCareer, true/);
  assert.match(reusable, /if:\s*always\(\)/);
  assert.match(reusable, /if-no-files-found:\s*error/);
  const [jobBudget, ...stepBudgets] = [...reusable.matchAll(/timeout-minutes:\s*(\d+)/g)].map(m => Number(m[1]));
  assert.ok(jobBudget >= stepBudgets.reduce((sum, minutes) => sum + minutes, 0) + 10, "job budget covers bounded steps, evidence upload and runner overhead");
});

test("Pages publication is gated by the real browser suite", () => {
  const workflow = readFileSync(
    resolve(repoRoot, ".github/workflows/deploy-pages.yml"),
    "utf8"
  );
  // The suite runs as four Playwright shards of the same single-worker suite
  // (one 180-minute step took about 1.7 hours). Every shard must run, none may
  // be skipped by another's failure, and publication must need the whole job.
  const normalized = workflow.replace(/\r\n/g, "\n");
  const shardJob = normalized.match(/\n  browser-release-gate:\n[\s\S]*?(?=\n  responsive-capture:)/)?.[0] || "";
  assert.match(shardJob, /^ {4}needs: build$/m, "the shards test the gated, built candidate");
  assert.match(shardJob, /fail-fast: false/);
  assert.match(shardJob, /shard: \[1, 2, 3, 4\]/);
  assert.match(shardJob, /gh run download[^\n]*needs\.build\.outputs\.candidate-artifact-name[^\n]*--dir static/, "each shard tests the exact uploaded candidate");
  assert.doesNotMatch(shardJob, /continue-on-error/);
  const browserGate = shardJob.match(/- name: Run browser release gate[\s\S]*$/)?.[0] || "";
  const browserMinutes=Number(browserGate.match(/timeout-minutes:\s*(\d+)/)?.[1]);
  assert.equal(browserMinutes,75,"each quarter of the browser suite keeps a finite budget (4 x 75 covers the former 180-minute whole)");
  assert.match(browserGate, /run:\s*npm run test:ui -- --shard=\$\{\{ matrix\.shard \}\}\/4\n?$/);
  assert.equal(normalized.match(/npm run test:ui/g)?.length, 1, "the suite runs once, in the sharded job");
  const publishNeeds = normalized.match(/\n  publish:\n {4}needs: \[([^\]]+)\]/)?.[1].split(",").map((value) => value.trim()) || [];
  assert.ok(publishNeeds.includes("browser-release-gate"), "publication must need every browser shard");

  const browserIndex = workflow.indexOf("- name: Run browser release gate");
  const artifactIndex = workflow.indexOf("- name: Upload Pages artifact");
  const cloudflareIndex = workflow.indexOf("- name: Publish to Cloudflare Pages");
  assert.ok(browserIndex >= 0 && browserIndex < artifactIndex, "browser gate must precede the Pages artifact");
  assert.ok(browserIndex < cloudflareIndex, "browser gate must precede Cloudflare publication");
});

test("Pages production build has full git history for deterministic sitemap identity", () => {
  const workflow = readFileSync(
    resolve(repoRoot, ".github/workflows/deploy-pages.yml"),
    "utf8"
  );
  const buildJob = workflow.match(/\n  build:[\s\S]*?(?=\n  deploy:)/)?.[0] || "";
  const checkout = buildJob.match(
    /- uses: actions\/checkout@[a-f0-9]{40}[^\n]*[\s\S]*?(?=\n\s+- uses:)/
  )?.[0] || "";
  assert.match(checkout, /fetch-depth:\s*0/);
});
