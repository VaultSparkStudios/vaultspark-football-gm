#!/usr/bin/env node
/**
 * install-hooks.mjs — Install Studio Ops git hooks into a repo.
 *
 * Installs the pre-push secret scan + router-adherence hook and any future hooks defined in
 * scripts/git-hooks/. Backs up any existing hook before overwriting.
 *
 * Usage:
 *   node scripts/install-hooks.mjs                  # installs into the current repo (studio-ops)
 *   node scripts/install-hooks.mjs --repo <path>    # installs into another local repo
 *   node scripts/install-hooks.mjs --only <hook>    # install (or --check) one hook
 *   node scripts/install-hooks.mjs --dry-run        # show what would be installed
 *   node scripts/install-hooks.mjs --list           # list available hooks
 *
 * S388 — hooks go where GIT runs them (core.hooksPath, linked worktrees), resolved by
 * lib/hook-install.mjs. A tracked or foreign hooks directory is reported and never written.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const hooksSourceDir = path.join(__dirname, 'git-hooks');

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const listOnly = args.includes('--list');
const checkMode = args.includes('--check');          // S157 #11
const jsonOut = args.includes('--json');
const repoIdx = args.indexOf('--repo');
const targetRepo = repoIdx !== -1 ? path.resolve(args[repoIdx + 1]) : root;
const onlyIdx = args.indexOf('--only');
const only = onlyIdx !== -1 ? args[onlyIdx + 1] : null;

// S157 #11 — version stamp drift detection. The canonical hook carries a
// `# hook-version: N` header; an installed hook missing or behind that version
// has silently lost guard behavior (the S152 migration hand-patched 4 repos).
import { hookVersion } from './lib/hook-version.mjs';
import { resolveHooksDir, planHookInstall, applyHookInstall, hookRuntimeReadiness } from './lib/hook-install.mjs';

const allHooks = fs.readdirSync(hooksSourceDir).filter(f => !f.startsWith('.'));
if (only && !allHooks.includes(only)) {
  console.error(`ERROR: no hook named "${only}" in scripts/git-hooks/ (have: ${allHooks.join(', ')})`);
  process.exit(2);
}
const hookFiles = only ? [only] : allHooks;

if (checkMode) {
  // S388 — grade the file git RUNS. The old join read <repo>/.git/hooks, which git ignores
  // whenever core.hooksPath is set, so a repo could read "missing" over hooks that fire
  // and "current" over hooks that never do.
  const resolved = resolveHooksDir(targetRepo);
  const rows = [];
  for (const hookName of hookFiles) {
    const canonical = hookVersion(fs.readFileSync(path.join(hooksSourceDir, hookName), 'utf8'));
    const installedPath = resolved.ok ? path.join(resolved.dir, hookName) : null;
    const installed = installedPath && fs.existsSync(installedPath) ? hookVersion(fs.readFileSync(installedPath, 'utf8')) : null;
    const runtime = hookRuntimeReadiness(targetRepo, hookName, fs.readFileSync(path.join(hooksSourceDir, hookName), 'utf8'));
    rows.push({ hook: hookName, canonical, installed, status: installed === null ? 'missing' : !runtime.ok ? 'runtime-incomplete' : installed < canonical ? 'stale' : 'current', ...(runtime.ok ? {} : { missingRuntime: runtime.missing }) });
  }
  const drift = rows.filter(r => r.status !== 'current');
  if (jsonOut) console.log(JSON.stringify({ repo: targetRepo, hooksDir: resolved.dir, hooksDirKind: resolved.kind, rows, drift: drift.length }, null, 2));
  else {
    console.log(`  hooks dir: ${resolved.dir ?? 'unresolved'} (${resolved.kind ?? resolved.reason})`);
    for (const r of rows) console.log(`  ${r.status === 'current' ? '✓' : '⚠'} ${r.hook}: installed=${r.installed ?? 'none'} canonical=${r.canonical} (${r.status})`);
    if (drift.length) console.log(`\n⚠ ${drift.length} hook(s) stale/missing — run: node scripts/install-hooks.mjs`);
  }
  process.exit(drift.length ? 1 : 0);
}

// ── List available hooks ───────────────────────────────────────────────────
if (listOnly) {
  console.log('\nAvailable hooks in scripts/git-hooks/:');
  for (const h of allHooks) {
    console.log(`  ${h}`);
  }
  process.exit(0);
}

// ── Validate target repo ───────────────────────────────────────────────────
const resolved = resolveHooksDir(targetRepo);
if (!resolved.ok) {
  console.error(`ERROR: Not a git repository: ${targetRepo} (${resolved.reason})`);
  process.exit(1);
}

if (hookFiles.length === 0) {
  console.log('No hooks found in scripts/git-hooks/ — nothing to install');
  process.exit(0);
}

let installed = 0;
let upToDate = 0;
let backed = 0;
let held = 0;

console.log(`\nInstalling Studio Ops git hooks${dryRun ? ' (dry run)' : ''}`);
console.log(`  Source: ${hooksSourceDir}`);
console.log(`  Target: ${resolved.dir} (${resolved.kind})`);
console.log('');

for (const hookName of hookFiles) {
  const sourceContent = fs.readFileSync(path.join(hooksSourceDir, hookName), 'utf8');
  // The operator running this on purpose keeps the old back-up-and-replace behaviour for a
  // hook of the repo's own; a tracked or foreign hooks dir is still never written.
  const plan = planHookInstall(targetRepo, hookName, sourceContent, { resolved, overwriteUnowned: true });
  if (plan.verdict === 'current') {
    console.log(`  ✓ ${hookName}: already up to date`);
    upToDate++;
    continue;
  }
  if (plan.verdict !== 'install') {
    console.log(`  ⏸ ${hookName}: ${plan.verdict} — ${plan.reason}`);
    held++;
    continue;
  }
  if (plan.backup) {
    console.log(`  ↳ Backed up existing ${hookName} → ${hookName}.pre-studio-ops.bak`);
    backed++;
  }
  if (!dryRun) {
    const r = applyHookInstall(plan, sourceContent);
    if (!r.verified) {
      console.error(`  ✗ ${hookName}: written bytes did not verify at ${plan.dest}`);
      process.exitCode = 1;
      continue;
    }
  }
  console.log(`  ${dryRun ? '[dry-run] would install' : '✓ Installed'} ${hookName}`);
  installed++;
}

console.log('');
console.log(`Done — installed: ${installed} · up-to-date: ${upToDate} · backed-up: ${backed}${held ? ` · held: ${held}` : ''}`);
if (dryRun) console.log('(dry run — no files were changed)');
console.log(`Repo: ${targetRepo}`);
