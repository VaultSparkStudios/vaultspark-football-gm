// propagation-ownership.mjs — S367. Propagation must never overwrite a file the RECIPIENT owns.
//
// Measured: VEILOS S354 (21 failing tests) and S355 (20 scripts reverted, 3 deleted files
// re-added) and Vorn S382 (39 failing tests, exports its own code imports removed) — each
// time a /start drained `protocol-scripts`, and copyProtocolScripts overwrote every file
// whose bytes differed from Studio Ops, with no question of WHY they differed.
//
// The question this module answers per file: "is the recipient's copy something Studio Ops
// shipped?" If its exact bytes (git blob id, LF-normalized too) match ANY historical
// version of the canonical file, the recipient never changed it and updating is safe. If
// not, the recipient (or someone) edited it — that is a CONFLICT, reported, never
// overwritten. A file the recipient deliberately deleted stays deleted. A path listed in
// the recipient's context/PROPAGATION_OWNERSHIP.json is never touched.
//
// The asymmetry is deliberate: a skipped update costs a reconciliation; an overwrite costs
// the recipient's tested code (and has, three times).
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from './safe-spawn.mjs';

export const OWNED_PATHS_FILE = 'context/PROPAGATION_OWNERSHIP.json';

/** Git blob id of a buffer, computed in-process (no spawn per file). */
export function gitBlobId(buf) {
  const body = Buffer.isBuffer(buf) ? buf : Buffer.from(String(buf));
  return crypto.createHash('sha1').update(`blob ${body.length}\0`).update(body).digest('hex');
}

/** Blob ids for the bytes as-is and LF-normalized (a CRLF checkout is not an edit). */
export function blobIdsFor(buf) {
  const raw = Buffer.isBuffer(buf) ? buf : Buffer.from(String(buf));
  const lf = Buffer.from(raw.toString('utf8').replace(/\r\n/g, '\n'), 'utf8');
  return [...new Set([gitBlobId(raw), gitBlobId(lf)])];
}

/**
 * Every blob id each path has EVER had in the canonical repo, from one `git log --raw`.
 * Returns Map<relPath, Set<blobId>>, or null when git cannot answer (unknown ≠ empty).
 */
// S400 [SIL][S399 #2] — THE COST WAS THE SAME WALK, ~40 TIMES. Every recipient asked for the
// canonical history of its differing files, and each ask re-walked all of Studio Ops'
// history (1.3–3.7s per repo; the propagation dry-run grew to 166s against a 180s test
// ceiling). The answer depends only on the SOURCE repo's committed history, so it is
// cached per (sourceRoot, HEAD) for the life of the process. A new commit changes HEAD
// and misses the cache; a failed or shallow read is never cached (unknown stays unknown).
// The injected `run` seam bypasses the cache so fixtures keep their exact inputs.
const HISTORY_CACHE = new Map();
// HEAD is read from .git directly: under load one `git rev-parse` spawn measured 500–600 ms,
// i.e. the cache key cost more than a hit saves. Anything unusual (worktree .git file,
// detached-but-unreadable ref) falls back to git itself.
export function readHeadSha(root) {
  try {
    const gitDir = path.join(root, '.git');
    if (!fs.statSync(gitDir).isDirectory()) return null;
    const head = fs.readFileSync(path.join(gitDir, 'HEAD'), 'utf8').trim();
    if (/^[0-9a-f]{40}$/.test(head)) return head;
    const ref = /^ref: (refs\/[^\s]+)$/.exec(head)?.[1];
    if (!ref) return null;
    try { const sha = fs.readFileSync(path.join(gitDir, ...ref.split('/')), 'utf8').trim(); if (/^[0-9a-f]{40}$/.test(sha)) return sha; } catch {}
    const packed = fs.readFileSync(path.join(gitDir, 'packed-refs'), 'utf8');
    return packed.split(/\r?\n/).map((l) => l.split(' ')).find(([sha, name]) => name === ref && /^[0-9a-f]{40}$/.test(sha))?.[0] ?? null;
  } catch { return null; }
}
function historyCacheKey(sourceRoot) {
  let sha = readHeadSha(sourceRoot);
  if (!sha) {
    const r = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: sourceRoot, encoding: 'utf8', timeout: 20_000 });
    sha = r.status === 0 ? String(r.stdout).trim() : null;
  }
  return sha ? `${path.resolve(sourceRoot).toLowerCase()}@${sha}` : null;
}

/** Walk the canonical history once for every path a run will ask about (one `git log`). */
export function primeCanonicalBlobHistory(sourceRoot, relPaths) {
  canonicalBlobHistory(sourceRoot, relPaths);
}

export function canonicalBlobHistory(sourceRoot, relPaths, { run = null } = {}) {
  const paths = [...new Set(relPaths.map((p) => String(p).replace(/\\/g, '/')))];
  if (!paths.length) return new Map();
  const key = typeof run === 'function' ? null : historyCacheKey(sourceRoot);
  const cached = key ? HISTORY_CACHE.get(key) : null;
  if (cached && paths.every((p) => cached.has(p))) return new Map(paths.map((p) => [p, new Set(cached.get(p))]));
  const history = canonicalBlobHistoryUncached(sourceRoot, paths, { run });
  if (key && history) {
    const entry = cached ?? new Map();
    for (const [p, set] of history) entry.set(p, new Set(set));
    HISTORY_CACHE.set(key, entry);
  }
  return history;
}

function canonicalBlobHistoryUncached(sourceRoot, paths, { run = null } = {}) {
  const out = typeof run === 'function'
    ? run(paths)
    : (() => {
        // S368 review #5 — a shallow source checkout (CI fetch-depth: 1) sees only the current
        // blob, so every older shipped version would read as recipient-modified. Shallow
        // history is unknown history: return null → history-unknown (held, and said).
        const shallow = spawnSync('git', ['rev-parse', '--is-shallow-repository'], { cwd: sourceRoot, encoding: 'utf8', timeout: 20_000 });
        if (shallow.status !== 0 || String(shallow.stdout).trim() === 'true') return null;
        const r = spawnSync('git', ['log', '--raw', '--no-abbrev', '--no-renames', '--format=', '--', ...paths], {
          cwd: sourceRoot, encoding: 'utf8', timeout: 120_000, maxBuffer: 256 * 1024 * 1024,
        });
        return r.status === 0 ? r.stdout : null;
      })();
  if (typeof out !== 'string') return null;
  const history = new Map(paths.map((p) => [p, new Set()]));
  for (const line of out.split(/\r?\n/)) {
    // :100644 100644 <old> <new> M\tpath
    const m = /^:\d+ \d+ ([0-9a-f]{40}) ([0-9a-f]{40}) [A-Z]\d*\t(.+)$/.exec(line);
    if (!m) continue;
    const set = history.get(m[3]);
    if (!set) continue;
    for (const blob of [m[1], m[2]]) if (!/^0+$/.test(blob)) set.add(blob);
  }
  return history;
}

/** Paths (exact) and directory prefixes (ending in '/') the recipient declared its own. */
export function readOwnership(targetRoot) {
  try {
    const doc = JSON.parse(fs.readFileSync(path.join(targetRoot, OWNED_PATHS_FILE), 'utf8'));
    const rows = Array.isArray(doc?.owned) ? doc.owned : [];
    return rows.map((r) => String(typeof r === 'string' ? r : r?.path || '').replace(/\\/g, '/')).filter(Boolean);
  } catch { return []; }
}

/**
 * S368 [Ark v3 · audit #9] — whole propagation lanes a recipient has declined, by change name
 * (e.g. "session-documents", "protocol-scripts"), from the same file:
 *   { "owned": [...], "declinedLanes": ["session-documents"] }
 * A declined lane is skipped and reported, never applied. The recipient owns that decision.
 */
export function readDeclinedLanes(targetRoot) {
  try {
    const doc = JSON.parse(fs.readFileSync(path.join(targetRoot, OWNED_PATHS_FILE), 'utf8'));
    return Array.isArray(doc?.declinedLanes) ? doc.declinedLanes.map((s) => String(s).trim()).filter(Boolean) : [];
  } catch { return []; }
}

export function isOwned(rel, owned) {
  const p = String(rel).replace(/\\/g, '/');
  return owned.some((o) => (o.endsWith('/') ? p.startsWith(o) : p === o));
}

/**
 * Every path the recipient's own history ever deleted — one `git log` per repo, asked only
 * when some propagated file is absent. null = unreadable (a non-git target, say); the
 * caller then treats absence as "never had it" and creates, which is the old behaviour.
 */
export function recipientDeletedPaths(targetRoot, { run = null } = {}) {
  const out = typeof run === 'function'
    ? run()
    : (() => {
        const r = spawnSync('git', ['log', '--diff-filter=D', '--name-only', '--no-renames', '--format=', '--', 'scripts', 'docs', 'prompts', 'context', '.github'], {
          cwd: targetRoot, encoding: 'utf8', timeout: 60_000, maxBuffer: 64 * 1024 * 1024,
        });
        return r.status === 0 ? r.stdout : null;
      })();
  if (typeof out !== 'string') return null;
  return new Set(out.split(/\r?\n/).map((l) => l.trim().replace(/\\/g, '/')).filter(Boolean));
}

/**
 * Pure verdict for one file.
 *   unchanged          target already equals the canonical bytes
 *   create             target absent and never deleted by the recipient
 *   update             target is a version Studio Ops shipped → safe to replace
 *   owned              declared in the recipient's PROPAGATION_OWNERSHIP.json
 *   recipient-modified target bytes were never shipped by Studio Ops → conflict
 *   recipient-deleted  recipient deleted it in its own history → stays deleted
 *   history-unknown    canonical history unreadable → refuse rather than guess
 */
export function classifyPropagatedFile({ rel, source, target, history, owned = [], deletedByRecipient = false }) {
  if (target && Buffer.compare(Buffer.from(target), Buffer.from(source)) === 0) return 'unchanged';
  if (isOwned(rel, owned)) return 'owned';
  if (target == null) return deletedByRecipient ? 'recipient-deleted' : 'create';
  if (!history) return 'history-unknown';
  const shipped = history.get(String(rel).replace(/\\/g, '/'));
  if (!shipped) return 'history-unknown';
  const ids = blobIdsFor(target);
  // The current canonical bytes count as shipped even before they are committed.
  const canonicalNow = blobIdsFor(source);
  return ids.some((id) => shipped.has(id) || canonicalNow.includes(id)) ? 'update' : 'recipient-modified';
}

export const WRITE_VERDICTS = new Set(['create', 'update']);
export const CONFLICT_VERDICTS = new Set(['owned', 'recipient-modified', 'recipient-deleted', 'history-unknown']);

/**
 * Plan a guarded copy of rows [{ rel, sourceRel?, source: Buffer, targetPath }].
 * `sourceRel` is the canonical path whose history applies (defaults to rel).
 * Returns rows annotated with `verdict`. `force` restores the old overwrite behaviour
 * for founder-directed repairs only.
 */
export function planGuardedCopy(sourceRoot, targetRoot, rows, { force = false, historyRun = null, deletedRun = null } = {}) {
  const owned = readOwnership(targetRoot);
  const pending = rows.map((row) => ({ ...row, target: fs.existsSync(row.targetPath) ? fs.readFileSync(row.targetPath) : null }));
  const needsHistory = pending.filter((r) => r.target && Buffer.compare(r.target, r.source) !== 0).map((r) => r.sourceRel || r.rel);
  const history = needsHistory.length ? canonicalBlobHistory(sourceRoot, needsHistory, { run: historyRun }) : new Map();
  const deleted = !force && pending.some((r) => r.target == null) ? recipientDeletedPaths(targetRoot, { run: deletedRun }) : null;
  return pending.map((row) => {
    if (force) {
      const same = row.target && Buffer.compare(row.target, row.source) === 0;
      return { ...row, verdict: same ? 'unchanged' : row.target ? 'update' : 'create', forced: !same };
    }
    const deletedByRecipient = row.target == null && deleted instanceof Set && deleted.has(String(row.rel).replace(/\\/g, '/'));
    const historyForRow = history && row.sourceRel && row.sourceRel !== row.rel
      ? new Map([[row.rel, history.get(row.sourceRel)]])
      : history;
    return { ...row, verdict: classifyPropagatedFile({ rel: row.rel, source: row.source, target: row.target, history: historyForRow, owned, deletedByRecipient }) };
  });
}

// ── Propagation lanes (S368 hunt) ─────────────────────────────────────────────
// A recipient declines a LANE (what gets written), but the queue names CHANGES, several of which
// are aliases that write through the same lane (four labels all apply the AGENTS universal
// sections; window-storm-rewire copies the protocol scripts). Declining by change name let the
// aliases through. A change is skipped when ANY lane it writes through is declined.
export const CHANGE_LANES = Object.freeze({
  'session-documents': ['session-documents'],
  'agents-universal-sections': ['agents-universal-sections'],
  'canon-019-blocker-discipline': ['agents-universal-sections'],
  'canon-024-approval-discipline': ['agents-universal-sections'],
  'ark-drain-step-in-start': ['agents-universal-sections'],
  'template-v3.3-start': ['session-prompt-templates'],
  'template-v3.3-closeout': ['session-prompt-templates'],
  'session-prompt-templates': ['session-prompt-templates'],
  'truth-audit-v1.1-header': ['agents-universal-sections', 'truth-audit-v1.1-header'],
  'project-status-truth-audit-fields': ['agents-universal-sections', 'project-status-truth-audit-fields'],
  'protocol-scripts': ['protocol-scripts'],
  'window-storm-rewire': ['protocol-scripts', 'window-storm-rewire'],
  // S388 — copies the protocol scripts, then installs a hook: declining either lane skips it.
  'session-trailer-hook': ['protocol-scripts', 'session-trailer-hook'],
});

export function lanesForChange(change) {
  return CHANGE_LANES[change] || [change];
}

/** Split queued changes into those to apply and those a declined lane covers. Pure. */
export function planDrainLanes(changes = [], declinedLanes = []) {
  const declined = new Set(declinedLanes);
  const apply = [];
  const skipped = [];
  for (const change of changes) {
    const hit = lanesForChange(change).filter((l) => declined.has(l) || declined.has(change));
    if (hit.length) skipped.push({ change, lanes: [...new Set(hit)] });
    else apply.push(change);
  }
  return { apply, declined: skipped };
}

/** The durable drain commit names only what was APPLIED, never a declined lane. Pure. */
export function drainCommitSubject(applied = [], declined = [], heldCount = 0) {
  const parts = [`chore(propagation): drain ${applied.length ? applied.join(', ') : 'nothing applied'} (auto-durable, S264)`];
  if (declined.length) parts.push(`${declined.length} declined`);
  if (heldCount) parts.push(`${heldCount} held as recipient-owned`);
  return parts.join(' · ');
}

// The Template Bot remote lane writes these files; each belongs to the lane a recipient would
// decline to refuse it, plus the umbrella "template-bot" lane.
export const TEMPLATE_BOT_LANES = Object.freeze({
  'docs/SKILL_MAP.md': 'session-documents',
  'docs/SESSION_PROTOCOL.md': 'session-documents',
  'scripts/validate-brief-format.mjs': 'protocol-scripts',
  'scripts/validate-closeout-board-format.mjs': 'protocol-scripts',
  'scripts/validate-agent-dna.mjs': 'protocol-scripts',
  'docs/templates/project-system/agent-dna.schema.json': 'protocol-scripts',
  'prompts/start.md': 'session-prompt-templates',
  'prompts/closeout.md': 'session-prompt-templates',
  '.github/workflows/brief-format-check.yml': 'ci-workflows',
  'AGENTS.md': 'agents-universal-sections',
});

export function templateBotDeclined(rel, declinedLanes = []) {
  const lane = TEMPLATE_BOT_LANES[rel];
  return declinedLanes.includes('template-bot') || (lane != null && declinedLanes.includes(lane));
}
