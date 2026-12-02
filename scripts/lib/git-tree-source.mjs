/**
 * git-tree-source.mjs — S425 (SIL #1, independent review M5): read a COMMITTED tree, not
 * the working copy. Push-time gates must judge the blobs being pushed: a file fixed on
 * disk but committed dirty (or committed clean, then dirtied) otherwise flips the verdict.
 *
 * One `git ls-tree` plus chunked `git cat-file --batch` calls — never one spawn per file
 * (a git spawn costs ~1s on Windows, S414).
 *
 * Objects are requested by the blob OID ls-tree printed, never by `<rev>:<path>`: a path may
 * contain a newline, which would split one request line into two and shift every later
 * answer onto the wrong file (review S425-R2 H1 — reproduced as a fail-open). Every response
 * header is checked against the OID requested; any mismatch throws.
 */
import { spawnSync } from './safe-spawn.mjs';

const OID = /^[0-9a-f]{40}(?:[0-9a-f]{24})?$/;

/** Every blob in `rev` as { path, size, oid }; null when the rev cannot be read. Submodules are skipped. */
export function listTree(root, rev, { runGit = runGitDefault } = {}) {
  const r = runGit(root, ['ls-tree', '-r', '-z', '-l', '--full-tree', rev], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) return null;
  if (typeof r.stdout !== 'string' || (r.stdout && !r.stdout.endsWith('\0'))) throw new Error('git ls-tree: truncated listing');
  const out = [];
  const seen = new Set();
  for (const rec of (r.stdout ? r.stdout.slice(0, -1).split('\0') : [])) {
    const match = /^([0-7]{6}) (blob|tree|commit) ([0-9a-f]{40}(?:[0-9a-f]{24})?) +(\d+|BAD|-)\t([\s\S]+)$/.exec(rec);
    if (!match) throw new Error('git ls-tree: malformed record');
    const [, mode, type, oid, size, filePath] = match;
    if (seen.has(filePath)) throw new Error('git ls-tree: duplicate path');
    seen.add(filePath);
    if ((type === 'blob' && !/^(100644|100755|120000)$/.test(mode)) || (type === 'commit' && mode !== '160000') || (type === 'tree' && mode !== '040000')) throw new Error('git ls-tree: inconsistent object mode');
    if (type !== 'blob') continue;
    // Git prints BAD for a blob whose tree entry exists but object is missing. Keep its
    // identity so the batch reader can report a missing object, never silently omit it.
    if (!OID.test(oid) || (size !== 'BAD' && (!/^\d+$/.test(size) || !Number.isSafeInteger(Number(size))))) throw new Error('git ls-tree: malformed blob');
    out.push({ path: filePath, size: size === 'BAD' ? undefined : Number(size), oid });
  }
  return out;
}

/** True when a tracked path cannot be named safely on one line (newline / CR / NUL). */
export const unsafePath = (p) => /[\n\r\0]/.test(p);

// S432 (Vorn 01K8GEH14K) — a default maxBuffer, so a caller that passes none does not
// inherit Node's 1 MiB cap and fail on a large tree listing. Callers' own options win.
export const GIT_DEFAULT_MAX_BUFFER = 256 * 1024 * 1024;
function runGitDefault(root, args, options) {
  return spawnSync('git', args, { cwd: root, windowsHide: true, ...options, maxBuffer: options?.maxBuffer ?? GIT_DEFAULT_MAX_BUFFER });
}

/** Parse the byte protocol completely before publishing any result. Expected OIDs bind answers. */
export function parseBatchResponses(output, expected = null, { allowMissingLines = false } = {}) {
  const buf = Buffer.isBuffer(output) ? output : Buffer.from(output);
  const rows = [];
  let pos = 0;
  while (pos < buf.length) {
    const nl = buf.indexOf(0x0a, pos);
    if (nl < 0) throw new Error('git batch: truncated header');
    const header = buf.toString('utf8', pos, nl);
    pos = nl + 1;
    const wanted = expected?.[rows.length];
    if (expected && !wanted) throw new Error('git batch: trailing response');
    if (header === `${wanted?.oid} missing` || (!expected && allowMissingLines && /^\S+ missing$/.test(header))) {
      rows.push(null);
      continue;
    }
    const m = /^([0-9a-f]{7,64}) blob (\d+)$/.exec(header);
    const size = m ? Number(m[2]) : NaN;
    if (!m || !Number.isSafeInteger(size) || (wanted && m[1] !== wanted.oid)) throw new Error(`git batch: response does not answer requested blob (${header})`);
    if (wanted?.size != null && size !== wanted.size) throw new Error('git batch: declared size differs from tree');
    if (pos + size >= buf.length || buf[pos + size] !== 0x0a) throw new Error('git batch: truncated body or missing terminator');
    rows.push(buf.subarray(pos, pos + size));
    pos += size + 1;
  }
  if (expected && rows.length !== expected.length) throw new Error('git batch: missing response');
  return rows;
}

/**
 * Read blobs by OID in batches of at most `chunkBytes` declared size.
 * `items` are { oid, size? }; yields [item, Buffer|null] in input order (null = missing).
 * Throws on any protocol misalignment rather than returning another file's bytes.
 */
export function* catFileBatch(root, items, { chunkBytes = 32 * 1024 * 1024, runGit = runGitDefault } = {}) {
  for (const it of items) if (!OID.test(String(it.oid))) throw new Error(`catFileBatch: not an object id: ${JSON.stringify(it.oid)}`);
  for (const it of items) if (it.size != null && (!Number.isSafeInteger(it.size) || it.size < 0)) throw new Error('catFileBatch: invalid size');
  let i = 0;
  while (i < items.length) {
    const chunk = [];
    let bytes = 0;
    while (i < items.length && (chunk.length === 0 || bytes + (items[i].size || 0) <= chunkBytes)) {
      bytes += items[i].size || 0;
      chunk.push(items[i++]);
    }
    const r = runGit(root, ['cat-file', '--batch'], {
      input: chunk.map((c) => c.oid).join('\n') + '\n', maxBuffer: bytes + chunk.length * 128 + 1024 * 1024,
    });
    if (r.status !== 0 || !Buffer.isBuffer(r.stdout)) throw new Error(`git cat-file --batch failed (${r.status})`);
    const bodies = parseBatchResponses(r.stdout, chunk);
    for (let n = 0; n < chunk.length; n++) yield [chunk[n], bodies[n]];
  }
}

/** Resolve a rev to a full commit sha (null when unknown). */
export function resolveRev(root, rev) {
  const r = spawnSync('git', ['rev-parse', '--verify', '--quiet', `${rev}^{commit}`], { cwd: root, encoding: 'utf8', windowsHide: true });
  return r.status === 0 ? r.stdout.trim() : null;
}

/** Exact requested paths, including absent paths; faults never return a partially trusted map. */
export function readTreeBlobs(root, rev, paths, options = {}) {
  const rows = listTree(root, rev, options);
  if (rows == null) throw new Error('git tree: unavailable');
  const requested = new Set(paths);
  const out = new Map(paths.map((p) => [p, null]));
  for (const [row, body] of catFileBatch(root, rows.filter((row) => requested.has(row.path)), options)) {
    if (body == null) throw new Error(`git tree: listed blob missing (${row.oid})`);
    out.set(row.path, body);
  }
  return out;
}
