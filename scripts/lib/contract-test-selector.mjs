// contract-test-selector.mjs — S264 [audit #7 · SIL S263 #1]
//
// "Run the tests that REFERENCE the changed files, not only the tests named
// after them." Both S262 and S263 shipped a self-inflicted red of exactly this
// shape: an edited surface was re-verified via its own same-named test while a
// CONTRACT test elsewhere (grepping the surface, pinning its exports, guarding
// its wiring) went red unnoticed until the full-suite run hours later.
//
// Pure mapping core + a thin CLI (select-contract-tests.mjs). A test file
// "references" a source file when it either imports it (static import path) or
// names it literally (grep-style contract tests pin file paths in regexes and
// assertions — that is the load-bearing case the name-match heuristic misses).
//
// The map is derived LIVE from scripts/test/* on every call — no cached index
// to go stale.

import fs from 'node:fs';
import path from 'node:path';

// Match ../lib/foo.mjs, ../check-bar.mjs inside import statements OR bare
// literal mentions like 'scripts/lib/foo.mjs', "session-floor.mjs". Full
// path-ish token first, basename extracted after — a prefix-greedy capture
// group truncated hyphenated names ('a-b.mjs' → 'b.mjs').
const FILE_MENTION = /[\w.\\/-]+\.(?:mjs|cjs|js|sh|ya?ml|json|md)\b/g;
const DIRECTORY_REFERENCE = '@directory:';
// S433 [audit #4]: a Markdown mention counts only when it names a propagated protocol doc
// by path (docs/… or prompts/…). Tests that pin SESSION_PROTOCOL.md or EXECUTION_CONTRACT.md
// were never selected for an edit to those docs; context/*.md mentions (TASK_BOARD.md,
// written by every closeout) stay noise and would select half the suite on every push.
const PROTOCOL_DOC_MENTION = /(?:^|[\\/])(?:docs|prompts)[\\/][\w./-]*\.md$/;

// Collection checks cannot name files that do not exist yet. A declaration
// selects their test for edits, additions and removals anywhere in that folder.
// S433: whole-tree census tests (they walk scripts/ and judge every file) declare
// `// contract-directory: scripts`, so a NEW lib selects them — S432's only suite red was
// a census collision on a new lib that no file-reference selector could see.
export function directoryReferences(source) {
  return [...String(source).matchAll(/^\s*\/\/\s*contract-directory:\s*([\w./-]+)\s*$/gm)]
    .map(m => m[1].replace(/\/$/, ''))
    .filter(dir => !dir.startsWith('/') && !dir.split('/').some(p => !p || p === '.' || p === '..'));
}

// Basenames too generic to signal a real reference — mentioning these matches
// half the repo and would select the whole suite on every change.
const NOISE_BASENAMES = new Set([
  'package.json', 'index.js', 'index.mjs', '_harness.mjs',
  'settings.json', 'config.json',
]);

// `protocolDocs`: basenames that exist under docs/ or prompts/ and nowhere under context/.
// A bare 'SESSION_PROTOCOL.md' (path.join(ROOT, 'docs', 'SESSION_PROTOCOL.md')) counts when
// the caller supplies it; without it only path-prefixed mentions count.
export function referencedBasenames(testSource, { protocolDocs = null } = {}) {
  const found = new Set();
  for (const m of String(testSource).matchAll(FILE_MENTION)) {
    if (/\.md$/.test(m[0]) && !PROTOCOL_DOC_MENTION.test(m[0]) && !protocolDocs?.has(m[0])) continue;
    const base = m[0].split(/[\\/]/).pop();
    if (!NOISE_BASENAMES.has(base)) found.add(base);
  }
  return found;
}

/** Top-level .md basenames in <root>/docs and <root>/prompts that no context/ file shares. */
export function protocolDocBasenames(root) {
  const list = (d) => { try { return fs.readdirSync(path.join(root, d)).filter((f) => f.endsWith('.md')); } catch { return []; } };
  const context = new Set(list('context'));
  return new Set([...list('docs'), ...list('prompts')].filter((f) => !context.has(f)));
}

/**
 * buildReferenceMap(testDir) → Map<testFilePath, Set<basename | @directory:path>>
 */
export function buildReferenceMap(testDir) {
  const map = new Map();
  const protocolDocs = protocolDocBasenames(path.basename(path.dirname(testDir)) === 'scripts' ? path.resolve(testDir, '..', '..') : path.resolve(testDir, '..'));
  for (const f of fs.readdirSync(testDir)) {
    if (!/\.(mjs|cjs|js)$/.test(f) || f.startsWith('_')) continue;
    const full = path.join(testDir, f);
    try {
      const source = fs.readFileSync(full, 'utf8');
      const refs = referencedBasenames(source, { protocolDocs });
      for (const dir of directoryReferences(source)) refs.add(DIRECTORY_REFERENCE + dir);
      map.set(full, refs);
    } catch { /* unreadable test — skip */ }
  }
  return map;
}

/**
 * selectTestsForChanges(changedFiles, { testDir }) →
 *   { selected: string[], byReason: Map<test, basenames[]> }
 *
 * changedFiles: repo-relative or absolute paths (git diff --name-only output).
 * A test is selected for a referenced basename, a declared directory input,
 * or when the changed file IS a test file (run it directly).
 */
export function selectTestsForChanges(changedFiles = [], { testDir } = {}) {
  const changedBasenames = new Set();
  const changedPaths = [];
  const directTests = new Set();
  for (const f of changedFiles) {
    const normalized = String(f).trim().replace(/\\/g, '/').replace(/^\.\//, '');
    const base = normalized.split('/').pop();
    if (!base) continue;
    changedPaths.push(normalized);
    if (/(^|\/)test\//.test(normalized) && /\.(mjs|cjs|js)$/.test(base)) {
      directTests.add(path.resolve(testDir ?? '', base));
    }
    changedBasenames.add(base);
  }
  const map = buildReferenceMap(testDir);
  const selected = new Set();
  const byReason = new Map();
  for (const [testFile, refs] of map) {
    if (directTests.has(path.resolve(testFile))) {
      selected.add(testFile);
      byReason.set(testFile, ['(changed test file)']);
      continue;
    }
    const hits = [...changedBasenames].filter((b) => refs.has(b));
    for (const reference of refs) {
      if (!reference.startsWith(DIRECTORY_REFERENCE)) continue;
      const directory = reference.slice(DIRECTORY_REFERENCE.length);
      if (changedPaths.some((p) => changeInDeclaredDirectory(p, [directory]))) hits.push(reference);
    }
    if (hits.length) {
      selected.add(testFile);
      byReason.set(testFile, hits);
    }
  }
  return { selected: [...selected].sort(), byReason };
}

/** True when a repo-relative changed path lies inside a declared contract directory. */
export function changeInDeclaredDirectory(changedRel, directories) {
  const p = String(changedRel).replace(/\\/g, '/').replace(/^\.\//, '');
  return directories.some((d) => p.startsWith(d + '/') || p.includes('/' + d + '/'));
}

/**
 * S433 review r1 #4 — the whole decision run-tests --changed makes from a test's source:
 * does any changed path fall inside a folder the test declares? Pure, so it is tested by
 * behaviour, not by grepping run-tests for a call.
 */
export function selectedByDeclaredDirectory(testSource, changedRelPaths) {
  const declared = directoryReferences(testSource);
  return declared.length > 0 && [...changedRelPaths].some((p) => changeInDeclaredDirectory(p, declared));
}

export default { referencedBasenames, buildReferenceMap, selectTestsForChanges, directoryReferences, changeInDeclaredDirectory };
