#!/usr/bin/env node
/**
 * check-supply-chain-baseline.mjs — S425 hard gate for the dependency/CI supply
 * chain. Portable: no studio-ops-only imports beyond ./lib/action-pinning.mjs and
 * ./lib/safe-spawn.mjs, so sibling repos run the same file after propagation.
 *
 *   1. npm: every tracked package.json directory has a .npmrc with
 *      ignore-scripts=true (Shai-Hulud, Nx s1ngularity and the 2026 axios RAT all
 *      ran from pre/postinstall) and min-release-age >= 1 day (malicious releases
 *      are typically live for hours before removal). Dependencies that genuinely
 *      need an install script go in package.json "allowScripts".
 *   2. GitHub Actions: every third-party action is pinned to a full commit SHA
 *      (tj-actions/changed-files, CVE-2025-30066).
 *   3. Dependabot: every update ecosystem declares a cooldown.
 *
 * Usage: node scripts/check-supply-chain-baseline.mjs [--root DIR] [--rev SHA] [--json]
 *   --rev: judge the COMMITTED tree at SHA (pre-push passes the pushed commit), not the working copy
 * Exit: 0 holds · 1 violation · 2 usage
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from './lib/safe-spawn.mjs';
import { findUses, classifyUse } from './lib/action-pinning.mjs';
import { listTree, catFileBatch, resolveRev, unsafePath } from './lib/git-tree-source.mjs';

const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  if (!['--root', '--rev', '--json', '--help', '-h'].includes(argv[i])) { console.error(`unknown argument: ${argv[i]}`); process.exit(2); }
  if (argv[i] === '--root' || argv[i] === '--rev') { if (!argv[i + 1]) { console.error(`${argv[i]} needs a value`); process.exit(2); } i++; }
}
if (argv.includes('--help') || argv.includes('-h')) { console.log('Usage: node scripts/check-supply-chain-baseline.mjs [--root DIR] [--rev SHA] [--json]'); process.exit(0); }
const ROOT = path.resolve(argv.includes('--root') ? argv[argv.indexOf('--root') + 1] : path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
const JSON_OUT = argv.includes('--json');

/** Parse .npmrc key=value lines (comments and blanks ignored). */
function parseNpmrc(text) {
  const out = {};
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || line.startsWith(';')) continue;
    const eq = line.indexOf('=');
    if (eq < 0) continue;
    out[line.slice(0, eq).trim()] = line.slice(eq + 1).trim().replace(/^(["'])(.*)\1$/, '$2');
  }
  return out;
}

const REV_ARG = argv.includes('--rev') ? argv[argv.indexOf('--rev') + 1] : null;
const REV = REV_ARG ? resolveRev(ROOT, REV_ARG) : null;
const fail = (detail) => { const out = { ok: false, unmeasured: true, detail, findings: [] }; console.log(JSON_OUT ? JSON.stringify(out, null, 2) : `⛔ ${out.detail}`); process.exit(1); };
if (REV_ARG && !REV) fail(`--rev ${REV_ARG} is not a commit in ${ROOT} — committed tree unknown`);
let tracked;
let rows = null;
if (REV) {
  rows = listTree(ROOT, REV);
  if (!rows) fail(`git ls-tree ${REV.slice(0, 9)} failed — committed tree unknown`);
  tracked = rows.map((x) => x.path);
} else {
  // bare-ls-files:allow tracked set is the contract: this checker grades committed content, and untracked files are not yet part of the repo surface (CANON-057)
  const r = spawnSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) fail('git ls-files failed — tracked set unknown');
  tracked = r.stdout.split('\0').filter(Boolean);
}
// Every file this gate reads, from the committed tree (one batched cat-file) or the disk.
const committed = new Map();
if (REV) {
  // By OID with sizes (chunked output budget), header-checked in the lib (review S425-R2 H1/M2).
  const want = rows.filter((r) => /(^|\/)(package\.json|\.npmrc)$/.test(r.path) || /^\.github\/.+\.ya?ml$/.test(r.path));
  for (const [row, buf] of catFileBatch(ROOT, want)) {
    if (buf == null) fail(`blob ${row.oid.slice(0, 9)} for ${row.path} listed at ${REV.slice(0, 9)} but unreadable — committed tree unmeasured`);
    committed.set(row.path, buf.toString('utf8'));
  }
  const bad = tracked.filter(unsafePath);
  if (bad.length) fail(`tracked path contains a newline or carriage return: ${JSON.stringify(bad[0])} — rename it`);
}
const readRel = (rel) => {
  if (!REV) return fs.readFileSync(path.join(ROOT, rel), 'utf8');
  if (!committed.has(rel)) throw new Error(`${rel} absent at ${REV}`);
  return committed.get(rel);
};
const findings = [];

// 1. npm
// Test fixtures describe other repos; they are data, not installable roots.
const pkgDirs = tracked.filter(f => /(^|\/)package\.json$/.test(f) && !/(^|\/)(node_modules|fixtures?|__fixtures__)\//.test(f) && !/^scripts\/test\//.test(f))
  .map(f => path.posix.dirname(f));
// npm workspace members install through the workspace root, whose .npmrc governs them;
// requiring one per member is a false positive (independent review L2).
const workspaceRoots = pkgDirs.filter((d) => {
  try { const p = JSON.parse(readRel(path.posix.join(d, 'package.json'))); return Boolean(p.workspaces); } catch { return false; }
});
const isWorkspaceMember = (d) => workspaceRoots.some((w) => w !== d && (w === '.' ? true : d.startsWith(w + '/')));
for (const dir of pkgDirs.filter((d) => !isWorkspaceMember(d))) {
  let cfg = null;
  try { cfg = parseNpmrc(readRel(path.posix.join(dir, '.npmrc'))); } catch {}
  const where = `${dir === '.' ? '' : dir + '/'}.npmrc`;
  if (!cfg) { findings.push({ area: 'npm', where, detail: 'missing — add ignore-scripts=true and min-release-age=3' }); continue; }
  if (String(cfg['ignore-scripts']).toLowerCase() !== 'true') findings.push({ area: 'npm', where, detail: 'ignore-scripts is not true — dependency lifecycle scripts run on install' });
  const age = Number(cfg['min-release-age']);
  if (!Number.isFinite(age) || age < 1) findings.push({ area: 'npm', where, detail: 'min-release-age missing or < 1 day — a release published minutes ago installs' });
}

// 2. Actions
let actionRefs = 0;
for (const f of tracked.filter(f => /^\.github\/(workflows\/.+|actions\/.+\/action)\.ya?ml$/.test(f) || /^\.github\/actions\/[^/]+\/action\.ya?ml$/.test(f))) {
  let text = '';
  try { text = readRel(f); } catch { continue; }
  for (const u of findUses(text)) {
    actionRefs++;
    if (!classifyUse(u.ref).pinned) findings.push({ area: 'actions', where: `${f}:${u.line}`, detail: `${u.ref} is not SHA-pinned — fix: node scripts/pin-github-actions.mjs --apply` });
  }
}

// 3. Dependabot cooldown
const dbFile = ['.github/dependabot.yml', '.github/dependabot.yaml'].find(f => tracked.includes(f));
let ecosystems = 0;
if (dbFile) {
  const text = readRel(dbFile).replace(/\r\n/g, '\n');
  const blocks = text.split(/\n(?=\s*-\s+package-ecosystem:)/).filter(b => /package-ecosystem:/.test(b));
  for (const b of blocks) {
    ecosystems++;
    const eco = (b.match(/package-ecosystem:\s*["']?([\w-]+)/) || [])[1] || '?';
    if (!/^\s+cooldown:\s*$/m.test(b)) findings.push({ area: 'dependabot', where: dbFile, detail: `${eco} has no cooldown — version updates can land a release published minutes ago` });
  }
}

const ok = findings.length === 0;
const detail = ok
  ? `${pkgDirs.length} npm root(s) script-free with release-age floor · ${actionRefs} action ref(s) SHA-pinned · ${ecosystems} Dependabot ecosystem(s) with cooldown`
  : `${findings.length} supply-chain finding(s) — first: [${findings[0].area}] ${findings[0].where} ${findings[0].detail}`;
if (JSON_OUT) console.log(JSON.stringify({ ok, rev: REV, npmRoots: pkgDirs.length, actionRefs, ecosystems, detail, findings }, null, 2));
else {
  console.log(`${ok ? '✓' : '⛔'} supply-chain-baseline: ${detail}`);
  for (const f of findings.slice(0, 30)) console.log(`  [${f.area}] ${f.where} — ${f.detail}`);
}
process.exit(ok ? 0 : 1);
