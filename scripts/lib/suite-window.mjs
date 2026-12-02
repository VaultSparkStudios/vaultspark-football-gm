// suite-window.mjs — S432 [audit #3] · [SIL][S431 #1].
//
// Tree purity measures what the test suite wrote to the tracked tree. S426, S427, S429,
// S430 and S431 each ended nonpassing from the OPERATOR's own concurrent writes: a review
// receipt, a pruner dry run, a full Doctor run (whose probes append supabase-service-health
// and BLOCKER_DISCIPLINE_LOG on every run) while the suite was in flight. Those writes were
// indistinguishable from suite writes, so purity could not name a real suite writer either.
//
// The fix is attribution, not prohibition — no receipt is dropped. run-tests opens a
// window (.cache/suite-window.json: pid, token, TTL) for the sharded run and marks its own
// children with STUDIO_SUITE_CHILD=1. An operator-side writer calls declareOperatorWrite();
// with a live window and outside the suite's process tree, the write is declared
// (.cache/suite-window-declared.ndjson) and purity reports it as operator-declared instead
// of unexpected. Inside the suite (the env marker) declaration is a no-op, so a test that
// writes the tree stays UNEXPECTED. Declared writes are still reported — attributed, not
// excused. Best-effort by design: a declaration can never fail the write it describes.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const SUITE_WINDOW_REL = '.cache/suite-window.json';
export const SUITE_DECLARED_REL = '.cache/suite-window-declared.ndjson';
export const SUITE_CHILD_ENV = 'STUDIO_SUITE_CHILD';
// S433 [audit #2 · SIL S432 #1] — the two outcomes S432 left silent.
//   • a declaration that THROWS returned 'error' and wrote nothing, so a missed declaration
//     looked exactly like a suite write (S432 shard 60, supabase-service-health);
//   • a declaring writer reached from INSIDE the suite returned 'suite-child' and wrote
//     nothing, so purity knew a suite write happened but never which writer or test did it.
// Both are now recorded (ignored .cache, append-only, reset per window). A suite-child
// record names a SUSPECT, it never excuses the write: the row stays UNEXPECTED.
export const SUITE_DECLARE_FAILURES_REL = '.cache/suite-window-declare-failures.ndjson';
export const SUITE_CHILD_WRITES_REL = '.cache/suite-window-child-writes.ndjson';
// run-tests sets this on each test-file child: the repo-relative test path.
export const SUITE_TEST_ENV = 'STUDIO_SUITE_TEST';
const DEFAULT_TTL_MS = 6 * 60 * 60 * 1000;

const isSuiteChild = (env = process.env) => env[SUITE_CHILD_ENV] === '1';

function pidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; }
}

/**
 * Open the suite window. Returns null (and opens nothing) inside a suite child: a nested
 * run-tests must not replace its parent's window. Overwrites a window whose owner is dead
 * or expired; refuses a live one (two suites at once is itself forbidden, arc §0).
 */
export function openSuiteWindow(root, { now = Date.now(), ttlMs = DEFAULT_TTL_MS, env = process.env } = {}) {
  if (isSuiteChild(env)) return null;
  const file = path.join(root, SUITE_WINDOW_REL);
  const live = readSuiteWindow(root, { now });
  if (live && live.pid !== process.pid) return { ok: false, reason: `a suite window is already open (pid ${live.pid}, since ${live.startedAt})` };
  const window = { schemaVersion: 'suite-window/v1', token: crypto.randomBytes(12).toString('hex'), pid: process.pid,
    startedAt: new Date(now).toISOString(), expiresAt: new Date(now + ttlMs).toISOString() };
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(window) + '\n');
  fs.writeFileSync(path.join(root, SUITE_DECLARED_REL), '');
  fs.writeFileSync(path.join(root, SUITE_DECLARE_FAILURES_REL), '');
  fs.writeFileSync(path.join(root, SUITE_CHILD_WRITES_REL), '');
  return { ok: true, window };
}

/** Close the window this process opened. Never removes another owner's window. */
export function closeSuiteWindow(root, window) {
  if (!window?.token) return false;
  const file = path.join(root, SUITE_WINDOW_REL);
  try {
    const cur = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (cur.token !== window.token) return false;
    fs.unlinkSync(file);
    return true;
  } catch { return false; }
}

/** The live window, or null when none is open, it expired, or its owner died. */
export function readSuiteWindow(root, { now = Date.now(), alive = pidAlive } = {}) {
  try {
    const w = JSON.parse(fs.readFileSync(path.join(root, SUITE_WINDOW_REL), 'utf8'));
    if (!(Date.parse(w.expiresAt) > now) || !alive(w.pid)) return null;
    return w;
  } catch { return null; }
}

/**
 * Declare an operator write into the open suite window. Returns what happened, never
 * throws. `relPath` is repo-relative (forward slashes) or absolute under `root`.
 */
export function declareOperatorWrite(root, relPath, writer, { now = Date.now(), env = process.env, alive = pidAlive } = {}) {
  let rel = null;
  try {
    rel = (path.isAbsolute(relPath) ? path.relative(root, relPath) : String(relPath)).replace(/\\/g, '/');
    if (isSuiteChild(env)) {
      // S433: still the suite's write — but now a named one. Only inside a live window.
      const window = readSuiteWindow(root, { now, alive });
      if (window) {
        fs.appendFileSync(path.join(root, SUITE_CHILD_WRITES_REL),
          JSON.stringify({ path: rel, writer: String(writer || 'unknown'), pid: process.pid, test: env[SUITE_TEST_ENV] || null, at: new Date(now).toISOString(), window: window.token }) + '\n');
      }
      return 'suite-child';
    }
    const window = readSuiteWindow(root, { now, alive });
    if (!window) return 'no-window';
    fs.appendFileSync(path.join(root, SUITE_DECLARED_REL),
      JSON.stringify({ path: rel, writer: String(writer || 'unknown'), pid: process.pid, at: new Date(now).toISOString(), window: window.token }) + '\n');
    return 'declared';
  } catch (err) {
    // S433: the failure itself is evidence. Best effort — it can never fail the write.
    try {
      fs.mkdirSync(path.join(root, '.cache'), { recursive: true });
      fs.appendFileSync(path.join(root, SUITE_DECLARE_FAILURES_REL),
        JSON.stringify({ path: rel ?? String(relPath), writer: String(writer || 'unknown'), pid: process.pid, at: new Date(now).toISOString(), error: String(err?.code || err?.message || err).slice(0, 200) }) + '\n');
    } catch { /* nowhere left to record it */ }
    return 'error';
  }
}

function readNdjson(root, rel) {
  let text = '';
  try { text = fs.readFileSync(path.join(root, rel), 'utf8'); } catch { return []; }
  return text.split(/\r?\n/).filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
}
const inWindow = (d, lo, hi) => Date.parse(d.at) >= lo && Date.parse(d.at) <= hi;

/** S433: suite-child writes (named suspects) inside [startedAt, endedAt] of window `token`. */
export function readSuiteChildWrites(root, { startedAt = null, endedAt = null, token = null } = {}) {
  const lo = startedAt ? Date.parse(startedAt) : -Infinity;
  const hi = endedAt ? Date.parse(endedAt) : Infinity;
  return readNdjson(root, SUITE_CHILD_WRITES_REL).filter((d) => (!token || d.window === token) && inWindow(d, lo, hi));
}

/** S433: failed declarations inside [startedAt, endedAt] (a failure has no window token to bind). */
export function readDeclareFailures(root, { startedAt = null, endedAt = null } = {}) {
  const lo = startedAt ? Date.parse(startedAt) : -Infinity;
  const hi = endedAt ? Date.parse(endedAt) : Infinity;
  return readNdjson(root, SUITE_DECLARE_FAILURES_REL).filter((d) => inWindow(d, lo, hi));
}

/**
 * S433: attach evidence to UNEXPECTED rows, by path. `suspects` names the writer and test
 * that reached a declaring writer from inside the suite; `declareFailures` names an
 * operator writer whose declaration threw. Neither excuses the row. Pure.
 */
export function markSuspects(delta, childWrites = [], failures = []) {
  if (!delta?.measurable || (!childWrites.length && !failures.length)) return delta;
  const group = (rows, fmt) => {
    const m = new Map();
    for (const d of rows) { if (!m.has(d.path)) m.set(d.path, new Set()); m.get(d.path).add(fmt(d)); }
    return m;
  };
  const suspects = group(childWrites, (d) => `${d.writer}${d.test ? ` via ${d.test}` : ''}`);
  const failed = group(failures, (d) => `${d.writer} (${d.error})`);
  return { ...delta, mutated: delta.mutated.map((m) => {
    if (m.declaredBy) return m;
    const s = suspects.get(m.path);
    const f = failed.get(m.path);
    if (!s && !f) return m;
    return { ...m, ...(s ? { suspects: [...s] } : {}), ...(f ? { declareFailures: [...f] } : {}) };
  }) };
}

/** Declarations made inside [startedAt, endedAt] of the window `token` (all windows if null). */
export function readDeclaredWrites(root, { startedAt = null, endedAt = null, token = null } = {}) {
  let text = '';
  try { text = fs.readFileSync(path.join(root, SUITE_DECLARED_REL), 'utf8'); } catch { return []; }
  const lo = startedAt ? Date.parse(startedAt) : -Infinity;
  const hi = endedAt ? Date.parse(endedAt) : Infinity;
  return text.split(/\r?\n/).filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } })
    .filter((d) => (!token || d.window === token) && Date.parse(d.at) >= lo && Date.parse(d.at) <= hi);
}

/** Mark the delta rows an operator declared inside this window. Pure. */
export function markDeclared(delta, declared) {
  if (!delta?.measurable || !declared?.length) return delta;
  const byPath = new Map();
  for (const d of declared) if (!byPath.has(d.path)) byPath.set(d.path, d);
  return { ...delta, mutated: delta.mutated.map((m) => (byPath.has(m.path) && !m.declaredBy
    ? { ...m, declaredBy: `${byPath.get(m.path).writer} (pid ${byPath.get(m.path).pid})` } : m)) };
}
