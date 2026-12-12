#!/usr/bin/env node
/**
 * check-model-router-adherence.mjs
 *
 * Checks recipient-local Studio model-router adoption and routing bypasses.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { stripCommentsPreservingStrings } from './lib/attribution-source-lint.mjs';
import { localImportSpecifiers } from './lib/import-scan.mjs';
import { WALK_IGNORE_DIRS } from './lib/shared-policies.mjs';

const ROUTER_FILE = 'scripts/lib/model-router.mjs';
// Tests that explicitly enforce the chokepoint are allowed to contain the forbidden strings
// as grep patterns (they're the guard, not a violation of it). Also allow
// pricing / measurement mirrors that key on model-ID strings — they read
// cache-ledger entries and price per model, not route calls.
const allowedTestFiles = new Set([
  'scripts/test/tier1-model-router-chokepoint.mjs',
  'scripts/check-model-router-adherence.mjs',
  'scripts/context-meter.mjs',
  'scripts/render-session-summary.mjs',
  'scripts/test/tier2-token-ledger-hook.mjs',
  // probe-capability calls the Anthropic /v1/models read-only endpoint for
  // credential verification. It is a capability test, not a message-gen call,
  // so it doesn't go through the model-router chokepoint. Same for its mock test.
  // S369: the probe became a declaration in lib/capability-probe-specs.mjs (names read,
  // endpoint contacted); probe-capability.mjs is now a thin CLI that names no host. The
  // exemption follows the one file that still spells the /v1/models endpoint — it was
  // caught by the pre-push gate, not by the suite (see tier2-s369-hunt-regressions).
  'scripts/lib/capability-probe-specs.mjs',
  'scripts/test/tier2-credential-mock-harness.mjs',
  // S310 — the model-pin currency guard and its resolver. Same rationale as the
  // chokepoint test above: these files exist to REJECT dated model IDs, so they
  // necessarily name one as the example of what they reject. They route no calls.
  'scripts/check-model-pin-currency.mjs',
  'scripts/lib/model-routing.mjs',
  'scripts/test/tier1-model-pin-currency.mjs',
  // S343 — the CLOUD-ROUTINE currency guard and its test, same rationale as the
  // S310 pair directly above and admitted on the same narrow ground: a checker
  // whose subject IS a superseded model id must be able to name one, and a test
  // that proves it FAILS on the real defect must put that id in a fixture. Neither
  // routes a call: the checker imports MODELS/SUPERSEDED_MODELS from the chokepoint
  // (it was refused here once for holding its own copy, which is how that map ended
  // up in model-router.mjs) and reads a committed JSON snapshot; the test only calls
  // the checker. The literals left are a docblock recounting the 94-day drift and
  // fixture rows — never a route target.
  'scripts/check-routine-model-currency.mjs',
  'scripts/test/tier2-routine-model-currency.mjs',
  // S345 — the MANAGED-AGENT currency guard and its writer. Admitted on the same
  // narrow ground as the S343 pair above, plus one difference worth stating: these
  // two reach the vendor control plane directly, and that is the entire point. The
  // routines guard could only read a committed snapshot, so a 94-day drift hid behind
  // stale data; this pair reads the Console itself, which is how 7 of 10 agents were
  // found on superseded specs. The endpoint is agent CRUD (/v1/agents), never an
  // inference call: no message is generated, so there is no route for the chokepoint
  // to own — and they are separately registered in APPROVED_API_SCRIPTS.json. Model
  // ids still come from MODELS via the router (undatedModelId/sameModelId/
  // isCurrentModelId); the remaining literals are a docblock recounting the drift.
  //
  // NOTE: this comment deliberately avoids spelling the vendor host. The first draft
  // named it, and that single literal made THIS file a fourth unauthorized caller in
  // the api-allowlist probe — a guard's own rationale tripping the neighbouring guard.
  'scripts/check-managed-agent-model-currency.mjs',
  'scripts/sync-managed-agents.mjs',
  // ...and its test, on the S343 fixture ground: a test that proves the guard FAILS
  // on the real defect has to name the real defect. Every literal in this file is an
  // argument to undatedModelId/sameModelId/isCurrentModelId — assertions ABOUT model
  // ids, never a route target. The superseded ids appear specifically to prove they
  // are still rejected after date-stripping.
  'scripts/test/tier2-managed-agent-model-currency.mjs',
]);
const patterns = [
  { id: 'anthropic-api-host', regex: /api\.anthropic\.com/ },
  { id: 'anthropic-sdk', regex: /@anthropic-ai\/sdk/ },
  // S310 (revised): the first pass here replaced a hardcoded GENERATION list
  // (`3|4`) but left a hardcoded FAMILY list — which then missed the live
  // `claude-fable-5`. That is the same decay this guard exists to catch, one
  // token away from the fix. Match the SHAPE instead: `claude-` + any family
  // segments + a version digit. `claude-code`, `claude-agent-sdk` and `claude.ai`
  // carry no version digit and stay clean.
  { id: 'hardcoded-claude-model', regex: /claude-(?:[a-z]+-)*\d[A-Za-z0-9._\[\]-]*/ },
];
const skipDirs = new Set(WALK_IGNORE_DIRS);
const RUNTIME_CALL = /\b(?:callClaude(?:Json)?|callWithEscalation|anthropicRequest|callAnthropicRaw|submitBatch|pollBatch|fetchBatchResults|uploadFile)\b/;
// Recognize the literal read-only catalogue request used by both probe owners.
// An explicit method must be GET. Dynamic options, other paths and SDK clients
// still go through the routing-bypass check.
const MODEL_LIST_READ = /\b(?:fetch|httpFetch)\s*\(\s*(['"])(https:\/\/api\.anthropic\.com\/v1\/models(?:\?[^'"\r\n]*)?)\1\s*(?:,\s*\{\s*(?:method:\s*(['"])GET\3\s*,\s*)?headers:\s*\{[^{}]*\}\s*,?\s*\}\s*)?\)/gi;

function* walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (skipDirs.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      yield* walk(full);
      continue;
    }
    if (!/\.(?:mjs|js|ts|cjs)$/.test(entry.name)) continue;
    yield full;
  }
}

export function scanModelRouterAdherence(root = process.cwd()) {
  const scriptsDir = path.join(root, 'scripts');
  const routerPath = path.join(root, ROUTER_FILE);
  const routerPresent = fs.existsSync(routerPath);
  const consumers = [];
  const candidates = [];
  for (const file of fs.existsSync(scriptsDir) ? walk(scriptsDir) : []) {
    const rel = path.relative(root, file).replace(/\\/g, '/');
    if (rel === ROUTER_FILE || allowedTestFiles.has(rel)) continue;
    const source = fs.readFileSync(file, 'utf8');
    const code = stripCommentsPreservingStrings(source);
    if (!rel.startsWith('scripts/test/') && RUNTIME_CALL.test(code)
      && localImportSpecifiers(code).some(spec => path.resolve(path.dirname(file), spec) === routerPath)) {
      consumers.push(rel);
    }
    // Only the URL is a read exception. Inspect header/option expressions normally.
    const lines = code.replace(MODEL_LIST_READ, (call, _quote, url) => call.replace(url, ' '.repeat(url.length))).split(/\r?\n/);
    const originalLines = source.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      for (const pattern of patterns) {
        if (pattern.regex.test(lines[i])) {
          candidates.push({ file: rel, line: i + 1, pattern: pattern.id, excerpt: originalLines[i].trim().slice(0, 180) });
        }
      }
    }
  }
  const findings = routerPresent
    ? candidates.filter(row => consumers.length > 0 || row.pattern !== 'hardcoded-claude-model')
    : consumers.map(file => ({ file, line: null, pattern: 'missing-model-router', excerpt: `Runtime import needs ${ROUTER_FILE}` }));
  return {
    ok: findings.length === 0,
    checkedRoot: 'scripts',
    allowedFile: ROUTER_FILE,
    scope: consumers.length ? 'runtime-consumers' : routerPresent ? 'installed-router' : 'no-studio-router',
    consumers: consumers.sort(),
    findings,
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const report = scanModelRouterAdherence();
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(report, null, 2));
  } else if (report.ok) {
    console.log(report.scope === 'no-studio-router'
      ? '– model-router adherence · no Studio router or runtime consumer in this project'
      : `✓ model-router adherence · ${report.scope} · ${report.consumers.length} runtime consumer(s)`);
  } else {
    console.error(`✗ model-router adherence · ${report.findings.length} routing finding(s) · ${report.scope}`);
    for (const f of report.findings) {
      console.error(`  ${f.line === null ? f.file : `${f.file}:${f.line}`} [${f.pattern}] ${f.excerpt}`);
    }
  }
  process.exitCode = report.ok ? 0 : 1;
}

