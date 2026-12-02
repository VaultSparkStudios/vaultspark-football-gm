/**
 * action-pinning.mjs — S425 shared policy: every third-party GitHub Action is
 * referenced by a full 40-hex commit SHA.
 *
 * Why: tags and branches are mutable. In tj-actions/changed-files (CVE-2025-30066,
 * March 2025, CISA KEV) an attacker retargeted every version tag to a commit that
 * dumped runner secrets into public logs; every workflow on `@v35`/`@v44` ran it.
 * A SHA pin runs exactly the reviewed code. The trailing `# vX` comment keeps the
 * human-readable version and lets Dependabot (github-actions ecosystem) propose
 * SHA bumps.
 *
 * Exempt: local actions (`./…`), container actions (`docker://…`, pin by digest
 * separately) and this organisation's own reusable workflows/actions, which are
 * under the same push control as the caller.
 */

export const OWN_ORGS = ['vaultsparkstudios'];
// Detection is deliberately broad (independent review M3): block form with trailing
// whitespace, quoted keys, and flow maps (`- { uses: x@v4 }`) are all found, so the
// gate cannot be skipped by formatting. Only the plain block form is auto-rewritten.
const DETECT_RE = /(?:^|[{,\s-])(['"]?)uses\1[ \t]*:[ \t]*(['"]?)([^\s'",}#]+)\2/g;
const BLOCK_RE = /^([ \t]*(?:-[ \t]+)?(['"]?)uses\2[ \t]*:[ \t]*)(['"]?)([^\s'"#]+)\3([ \t]*#[^\n]*)?[ \t]*$/gm;

/** Every `uses:` reference in a workflow/action/template text, with its line number. */
export function findUses(text) {
  const out = [];
  const src = String(text);
  const lines = src.split('\n');
  lines.forEach((lineText, i) => {
    if (/^\s*#/.test(lineText)) return;
    for (const m of lineText.matchAll(DETECT_RE)) {
      const ref = m[3];
      if (/^[>|][-+]?$/.test(ref)) continue; // block scalar indicator; value is on the next line
      out.push({ line: i + 1, ref });
    }
  });
  return out;
}

export function classifyUse(ref) {
  if (ref.startsWith('./') || ref.startsWith('../')) return { kind: 'local', pinned: true };
  if (ref.startsWith('docker://')) return { kind: 'docker', pinned: /@sha256:[0-9a-f]{64}$/i.test(ref) };
  const at = ref.lastIndexOf('@');
  if (at <= 0) return { kind: 'remote', pinned: false, owner: ref.split('/')[0], repoPath: ref, version: '' };
  const repoPath = ref.slice(0, at), version = ref.slice(at + 1);
  const owner = repoPath.split('/')[0];
  if (OWN_ORGS.includes(owner.toLowerCase())) return { kind: 'own-org', pinned: true, owner, repoPath, version };
  return { kind: 'remote', pinned: /^[0-9a-f]{40}$/i.test(version), owner, repoPath, version };
}

/** `actions/checkout/sub/path` → `actions/checkout` (the repository the ref lives in). */
export function actionRepo(repoPath) {
  return repoPath.split('/').slice(0, 2).join('/');
}

/**
 * Rewrite unpinned remote refs (block form) using `resolve(repo, version) → sha|null`.
 * Returns { text, pinned: [...], unresolved: [...] }. Never touches a ref it cannot
 * resolve. An existing comment is kept: `# keep v4: node16` → `# v4 · keep v4: node16`.
 */
export function pinText(text, resolve) {
  const src = String(text);
  const pinned = [], unresolved = [];
  const out = src.replace(BLOCK_RE, (whole, prefix, _kq, quote, ref, comment, offset) => {
    const line = src.slice(0, offset).split('\n').length;
    const c = classifyUse(ref);
    if (c.pinned || c.kind !== 'remote' || !c.version) {
      if (!c.pinned) unresolved.push({ line, ref, reason: c.version ? c.kind : 'no version' });
      return whole;
    }
    const sha = resolve(actionRepo(c.repoPath), c.version);
    if (!sha || !/^[0-9a-f]{40}$/i.test(sha)) { unresolved.push({ line, ref, reason: 'unresolved' }); return whole; }
    const prior = (comment || '').trim().replace(/^#\s*/, '');
    const note = prior && prior !== c.version ? `${c.version} · ${prior}` : c.version;
    pinned.push({ line, ref, sha });
    return `${prefix}${quote}${c.repoPath}@${sha.toLowerCase()}${quote} # ${note}`;
  });
  // Refs the block rewrite cannot reach (flow maps) stay reported, never silently passed.
  for (const u of findUses(out)) {
    const c = classifyUse(u.ref);
    if (!c.pinned && !unresolved.some((x) => x.line === u.line && x.ref === u.ref)) unresolved.push({ line: u.line, ref: u.ref, reason: 'not block form — pin by hand' });
  }
  return { text: out, pinned, unresolved };
}
