#!/usr/bin/env node
// select-contract-tests.mjs — S264: run the tests that REFERENCE your changes.
//
//   node scripts/select-contract-tests.mjs                  # select for git working-tree changes
//   node scripts/select-contract-tests.mjs --run            # select AND execute serially
//   node scripts/select-contract-tests.mjs --files a.mjs b  # explicit change list
//   node scripts/select-contract-tests.mjs --json
//
// Read-only unless --run (which only executes test files). See
// lib/contract-test-selector.mjs for the selection contract and the two-session
// incident history that motivated it.

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from './lib/safe-spawn.mjs';
import { selectTestsForChanges } from './lib/contract-test-selector.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TEST_DIR = path.join(ROOT, 'test');
const args = process.argv.slice(2);
const JSON_MODE = args.includes('--json');
const RUN = args.includes('--run');

function changedFromGit() {
  const out = [];
  for (const cmd of [['diff', '--name-only'], ['diff', '--name-only', '--cached']]) {
    const r = spawnSync('git', cmd, { cwd: ROOT, encoding: 'utf8', timeout: 20_000 });
    if (r.status === 0) out.push(...r.stdout.split(/\r?\n/).filter(Boolean));
  }
  return [...new Set(out)];
}

const filesIdx = args.indexOf('--files');
const changed = filesIdx >= 0 ? args.slice(filesIdx + 1).filter((a) => !a.startsWith('--')) : changedFromGit();
const { selected, byReason } = selectTestsForChanges(changed, { testDir: TEST_DIR });

if (JSON_MODE && !RUN) {
  console.log(JSON.stringify({ changed: changed.length, selected: selected.map((s) => path.relative(ROOT, s)) }, null, 2));
  process.exit(0);
}

console.log(`contract-test selector: ${changed.length} changed file(s) → ${selected.length} referencing test(s)`);
if (!RUN) {
  for (const t of selected) console.log(`  ${path.relative(ROOT, t)}  ← ${(byReason.get(t) || []).slice(0, 4).join(', ')}`);
  if (selected.length) console.log('  → add --run to execute');
  process.exit(0);
}

let failed = 0;
for (const t of selected) {
  const r = spawnSync('node', [t], { cwd: ROOT, encoding: 'utf8', timeout: 180_000 });
  const ok = r.status === 0;
  if (!ok) failed++;
  console.log(`  ${ok ? '✓' : '⛔'} ${path.relative(ROOT, t)}${ok ? '' : `\n${(r.stdout || '').split(/\r?\n/).slice(-6).join('\n')}`}`);
}
console.log(`${failed ? '⛔' : '✓'} ${selected.length - failed}/${selected.length} referencing tests green`);
process.exit(failed ? 1 : 0);
