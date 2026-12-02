// import-scan.mjs — S369 review r2. The ONE reader of "which local modules does this file import".
//
// Two copies of the same regex lived in lib/protocol-scripts-manifest.mjs (what ships to a
// sibling with a propagated script) and in test/lib/renderer-fixture.mjs (what a fixture must
// copy). Both read `import … from '…'`, `export … from '…'` and `import('…')`, and both
// missed two shapes:
//
//   import './lib/env-local.mjs';            a side-effect import has no `from`
//   export * from './lib/c.mjs?v=2';         a query string is not part of the file name
//
// lib/ignis-rank.mjs imports env-local.mjs exactly that way, so the closure of anything that
// reaches ignis-rank omitted a module it cannot load without. A propagation closure with a
// hole ships a script that dies on import in the recipient.
//
// Pure: source text in, specifiers out. No I/O.

const PATTERNS = [
  // import x from '…' · import { a } from '…' · export { a } from '…' · export * from '…'
  /(?:^|[\s;}])(?:import|export)\b[^;'"`]*?\bfrom\s*(['"])([^'"\n]+)\1/g,
  // import '…'  (side-effect only)
  /(?:^|[\s;}])import\s*(['"])([^'"\n]+)\1/g,
  // import('…')  (literal dynamic import)
  /\bimport\s*\(\s*(['"])([^'"\n]+)\1\s*\)/g,
];

/** `./lib/c.mjs?v=2#frag` → `./lib/c.mjs`. Node resolves the file; the suffix only busts caches. */
export function stripSpecifierSuffix(specifier) {
  return String(specifier).replace(/[?#].*$/, '');
}

/**
 * Every RELATIVE module specifier a source file names, in first-seen order, without
 * duplicates, with any `?query` / `#fragment` removed. Bare specifiers (`node:fs`, packages)
 * are not local and are left out.
 */
export function localImportSpecifiers(source) {
  const text = String(source ?? '');
  const found = [];
  for (const pattern of PATTERNS) {
    pattern.lastIndex = 0;
    for (const match of text.matchAll(pattern)) found.push({ index: match.index, specifier: match[2] });
  }
  const out = [];
  for (const { specifier } of found.sort((a, b) => a.index - b.index)) {
    if (!specifier.startsWith('.')) continue;
    const clean = stripSpecifierSuffix(specifier);
    if (clean && !out.includes(clean)) out.push(clean);
  }
  return out;
}
