// hook-install.mjs — S388 [audit #1] · prerequisite of [SIL][S387 #1].
//
// WHERE does git run a repo's hooks? install-hooks.mjs answered "<repo>/.git/hooks" by
// construction, and git disagrees whenever core.hooksPath is set or the checkout is a
// linked worktree. Measured at S388 start: 16 of 41 sibling checkouts set core.hooksPath —
// six to a TRACKED directory (.githooks, .husky/_) and Scriptorium to another repo's
// .git/hooks — so an install there wrote a file git never runs, and --check graded that
// file. Ask git (`rev-parse --git-path hooks` honours both), then classify the answer:
//
//   git-internal  inside the repo's git dir or common dir: ours to write, untracked
//   tracked       inside the working tree: hooks the repo versions (.githooks) or a tool
//                 regenerates (.husky/_) — never written by an installer that commits
//                 nothing (a recipient change, under its own commit)
//   foreign       outside both: another repository's hooks — never written from here
//
// planHookInstall turns that into one verdict per hook. A held verdict is reported, never
// written through; an existing hook without a hook-version stamp is the recipient's own.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from './safe-spawn.mjs';
import { hookVersion } from './hook-version.mjs';
import { copyProtocolScripts, PROTOCOL_RUNTIME_DEPENDENCIES } from './protocol-scripts-manifest.mjs';
import { localImportSpecifiers } from './import-scan.mjs';

export const HOOK_INSTALL_VERDICTS = Object.freeze([
  'install', 'current', 'held-tracked-hooks-dir', 'held-foreign-hooks-dir', 'held-recipient-hook', 'held-runtime-dependency', 'not-a-repo',
]);

const norm = (p) => {
  const r = path.resolve(p);
  return process.platform === 'win32' ? r.toLowerCase() : r;
};
const within = (child, parent) => {
  const rel = path.relative(norm(parent), norm(child));
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
};

function gitLines(repoRoot, args, count) {
  // A few paths per call: a fixed-size read, bounded explicitly (S373 git-read-buffer lint).
  const r = spawnSync('git', args, { cwd: repoRoot, encoding: 'utf8', windowsHide: true, timeout: 15000, maxBuffer: 1024 * 1024 });
  if (r.status !== 0) return null;
  const lines = String(r.stdout || '').split(/\r?\n/).map((l) => l.trim());
  return lines.slice(0, count);
}

/**
 * The hooks directory git actually runs for `repoRoot`, and whose it is.
 * @returns {{ ok: boolean, dir: string|null, kind: 'git-internal'|'tracked'|'foreign'|null, reason?: string }}
 */
export function resolveHooksDir(repoRoot) {
  const root = path.resolve(repoRoot);
  // S404 [audit #1] · [SIL][S403 #1] — one spawn, not four. rev-parse prints one line per
  // option in argument order; outside a work tree --show-toplevel fails the whole call,
  // which is the same "not a git repository" the separate call reported.
  const lines = gitLines(root, ['rev-parse', '--show-toplevel', '--git-path', 'hooks', '--git-dir', '--git-common-dir'], 4);
  const [top, hooks, gitDir, commonDir] = lines ?? [];
  if (!top) return { ok: false, dir: null, kind: null, reason: 'not a git repository' };
  // Review S388 #6 — a subdirectory, or a non-repo inside a parent repo's worktree, must
  // never resolve to the enclosing repository's hooks.
  if (norm(top) !== norm(root)) return { ok: false, dir: null, kind: null, reason: `not a repository root (git toplevel is ${path.resolve(top)})` };
  if (!hooks || !gitDir || !commonDir) return { ok: false, dir: null, kind: null, reason: 'git did not report its hooks path' };
  // git prints these relative to cwd (or absolute); the repo root is the cwd here.
  const dir = path.resolve(root, hooks);
  const gitDirs = [path.resolve(root, gitDir), path.resolve(root, commonDir)];
  const worktree = path.resolve(top);
  const kind = gitDirs.some((g) => within(dir, g)) ? 'git-internal'
    : within(dir, worktree) ? 'tracked'
      : 'foreign';
  return { ok: true, dir, kind };
}

/**
 * One verdict for installing `hookName` with `sourceText` into `repoRoot`.
 * `overwriteUnowned` keeps install-hooks' interactive behaviour (back up, then replace an
 * unstamped or locally edited hook) for the operator running it on purpose; the
 * recipient-applied path never sets it.
 */
export function planHookInstall(repoRoot, hookName, sourceText, { resolved = resolveHooksDir(repoRoot), overwriteUnowned = false } = {}) {
  if (!resolved.ok) return { hook: hookName, verdict: 'not-a-repo', dir: null, kind: null, reason: resolved.reason };
  const base = { hook: hookName, dir: resolved.dir, kind: resolved.kind, dest: path.join(resolved.dir, hookName) };
  if (resolved.kind === 'tracked') return { ...base, verdict: 'held-tracked-hooks-dir', reason: `core.hooksPath points into the working tree (${resolved.dir}); hooks there are versioned or tool-managed (husky) by the repo` };
  if (resolved.kind === 'foreign') return { ...base, verdict: 'held-foreign-hooks-dir', reason: `core.hooksPath points outside this repository (${resolved.dir})` };
  // Never activate the new gate before its matching recipient-local runtime is
  // present. A partial/held protocol delivery must leave the previous hook intact.
  const runtime = hookRuntimeReadiness(repoRoot, hookName, sourceText);
  if (!runtime.ok) return { ...base, verdict: 'held-runtime-dependency', reason: `hook runtime incomplete: ${runtime.missing.join(', ')}` };
  let existing = null;
  try { existing = fs.readFileSync(base.dest, 'utf8'); } catch { /* absent */ }
  if (existing === null) return { ...base, verdict: 'install', backup: false, from: null, to: hookVersion(sourceText) };
  if (existing === sourceText) return { ...base, verdict: 'current', from: hookVersion(existing), to: hookVersion(sourceText) };
  const from = hookVersion(existing);
  const to = hookVersion(sourceText);
  // A stamped hook behind the source is an older copy of ours: upgrade it. An unstamped
  // one, or a stamped one at/after the source with other bytes, was written or edited here.
  if (from > 0 && from < to) return { ...base, verdict: 'install', backup: true, from, to };
  if (overwriteUnowned) return { ...base, verdict: 'install', backup: true, from, to };
  return { ...base, verdict: 'held-recipient-hook', from, to, reason: from ? `installed hook-version ${from} differs from source ${to} with local edits` : 'an existing hook without a hook-version stamp is the repository\'s own' };
}

export function hookRuntimeReadiness(repoRoot, hookName, sourceText) {
  // Older pre-push copies retain their legacy inline checks and need no new helper.
  const seeds = hookName === 'pre-push' && !sourceText.includes('check-push-committed-secrets.mjs')
    ? [] : PROTOCOL_RUNTIME_DEPENDENCIES[`scripts/git-hooks/${hookName}`] || [];
  const root = path.resolve(repoRoot), pending = [...seeds], seen = new Set(), missing = [];
  while (pending.length) {
    const rel = pending.pop();
    if (seen.has(rel)) continue;
    seen.add(rel);
    const file = path.resolve(root, rel);
    if (!within(file, root)) { missing.push('outside-root-import'); continue; }
    let src;
    try {
      if (!within(fs.realpathSync(file), fs.realpathSync(root))) { missing.push('outside-root-import'); continue; }
      src = fs.readFileSync(file, 'utf8');
    } catch { missing.push(rel); continue; }
    for (const spec of localImportSpecifiers(src).filter(spec => spec.startsWith('.'))) {
      const target = path.resolve(path.dirname(file), spec.split(/[?#]/)[0]);
      const relative = path.relative(root, target).split(path.sep).join('/');
      pending.push(relative);
    }
  }
  return { ok: missing.length === 0, missing, files: [...seen] };
}

/**
 * S388 [SIL][S387 #1] — the recipient-applied `session-trailer-hook` change type. Runs in
 * the RECIPIENT's own /start drain (its lock, its session), so writing its tree is the
 * recipient applying, not Studio Ops editing a sibling. Copies the protocol scripts (the
 * hook sources and their lib), then installs prepare-commit-msg and commit-msg from the
 * recipient's OWN copies — a source the recipient held back is never installed.
 * @returns {{ ok: boolean, mode: string, retry?: boolean, detail?: string, error?: string, conflicts: object[], hooks: Record<string,string> }}
 */
// S389 [audit #2] — commit-msg consumes the editor-commit marker prepare-commit-msg leaves,
// so both travel together. prepare-commit-msg first: it alone stamps -m/-F commits.
export const SESSION_TRAILER_HOOKS = Object.freeze(['prepare-commit-msg', 'commit-msg']);

export function installSessionTrailerHook(studioOpsRoot, repoRoot) {
  const scripts = copyProtocolScripts(studioOpsRoot, repoRoot, { apply: true });
  const conflicts = [...(scripts.conflicts || [])];
  const lib = path.join(repoRoot, 'scripts', 'lib', 'session-trailer.mjs');
  // Review S389 #1 — a source the copy step HELD (the recipient's own scripts/git-hooks/<hook>,
  // or a lib held by dependency) exists on disk but is not ours: never install it.
  const heldRels = new Set((scripts.conflicts || []).map((c) => String(c.rel).replace(/\\/g, '/')));
  const missing = SESSION_TRAILER_HOOKS.filter((h) => !fs.existsSync(path.join(repoRoot, 'scripts', 'git-hooks', h)) || heldRels.has(`scripts/git-hooks/${h}`));
  if (missing.length || !fs.existsSync(lib) || heldRels.has('scripts/lib/session-trailer.mjs')) {
    conflicts.push({ rel: `scripts/git-hooks/${missing[0] || 'prepare-commit-msg'}`, verdict: 'source-absent' });
    // S389 [audit #1] — retry: a held source can be released by the recipient later.
    return { ok: true, mode: 'held-source-absent', retry: true, detail: `${missing.length ? missing.join(', ') : 'scripts/lib/session-trailer.mjs'} not in this repo (held or declined) — nothing installed`, conflicts, hooks: {} };
  }
  const hooks = {};
  const notes = [];
  let held = null;
  for (const hook of SESSION_TRAILER_HOOKS) {
    const sourceText = fs.readFileSync(path.join(repoRoot, 'scripts', 'git-hooks', hook), 'utf8');
    const plan = applyHookInstall(planHookInstall(repoRoot, hook, sourceText), sourceText);
    hooks[hook] = plan.verdict === 'install' ? (plan.verified ? 'installed' : 'unverified') : plan.verdict;
    if (plan.verdict === 'install' && !plan.verified) return { ok: false, mode: 'unverified', error: `${hook} written to ${plan.dest} but the bytes did not verify`, conflicts, hooks };
    if (plan.verdict === 'install') notes.push(`${hook} hook-version ${plan.to} → ${plan.dir}${plan.backupPath ? ` (previous v${plan.from} backed up)` : ''}`);
    else if (plan.verdict !== 'current') {
      conflicts.push({ rel: hook, verdict: plan.verdict });
      notes.push(`${hook} not installed — ${plan.reason}`);
      held ??= plan.verdict;
    }
  }
  // S389 [audit #1] · closes the review S388 #4 limit: a held verdict stays ok:true (the
  // drain succeeds with the safe subset) but asks for retry, so the drain keeps a residual
  // queue entry and the next /start re-plans after the recipient changes core.hooksPath.
  if (held) return { ok: true, mode: held, retry: true, detail: notes.join(' · '), conflicts, hooks };
  const installed = Object.values(hooks).includes('installed');
  return { ok: true, mode: installed ? 'installed' : 'already-current', detail: installed ? notes.join(' · ') : `session trailer hooks current in ${resolveHooksDir(repoRoot).dir}`, conflicts, hooks };
}

/** Write an `install` plan; verify the bytes landed. Any other verdict writes nothing. */
export function applyHookInstall(plan, sourceText) {
  if (plan.verdict !== 'install') return { ...plan, wrote: false };
  fs.mkdirSync(plan.dir, { recursive: true });
  let backupPath = null;
  if (plan.backup) {
    // Review S388 #3 — never overwrite an earlier backup: the first one may be the repo's
    // original hook, and an upgrade of ours would otherwise replace it with our older copy.
    backupPath = `${plan.dest}.pre-studio-ops.bak`;
    for (let n = 1; fs.existsSync(backupPath); n++) backupPath = `${plan.dest}.pre-studio-ops.${n}.bak`;
    fs.copyFileSync(plan.dest, backupPath);
  }
  fs.writeFileSync(plan.dest, sourceText, { mode: 0o755 });
  const verified = fs.readFileSync(plan.dest, 'utf8') === sourceText;
  return { ...plan, wrote: true, verified, backupPath };
}
