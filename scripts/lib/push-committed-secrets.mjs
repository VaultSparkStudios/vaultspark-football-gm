// S426: the existing push rules 1–3 inspect committed changed blobs, never disk.
// Git path lists use NUL framing; object reads reuse the OID/byte protocol owner.
import { spawnSync } from './safe-spawn.mjs';
import { listTree, catFileBatch, resolveRev } from './git-tree-source.mjs';

const PATTERNS = [
  ['stripe-live-key', /sk_live_[A-Za-z0-9]{24,}/],
  ['render-api-key', /rnd_[A-Za-z0-9]{20,}/],
  ['github-pat', /(?:ghp_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{82})/],
  ['aws-access-key', /AKIA[A-Z0-9]{16}/],
  ['jwt-token', /eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9\.[A-Za-z0-9_-]{50,}/],
];
const ENV_EXAMPLES = new Set(['.env.example', '.env.sample', '.env.template']);
function literalDatabaseSecret(text) {
  return text.split('\n').some(line => /postgresql:\/\/[^:]+:[^@]{8,}@/.test(line)
    && !/\[REDACTED\]/.test(line)
    && !/scan-secrets:\s*allow/.test(line)
    && !/postgres[q]l:\/\/[^:]+:(\$\{[^}]+\}|<[^>]+>)@/.test(line)
    && !/@(localhost|127\.0\.0\.1|db|postgres|postgres-test|shadow-db)(:[0-9]+)?(\/|$)/.test(line));
}
export function inspectCommittedBlob(filePath, body) {
  const findings = [];
  const add = rule => findings.push({ rule, path: filePath });
  const base = filePath.split('/').at(-1);
  if ((base === '.env' || base.startsWith('.env.')) && !ENV_EXAMPLES.has(base)) add('env-file');
  if (body.includes(0)) return findings; // grep -I semantics: binary content is not text.
  const text = body.toString('utf8');
  if (filePath !== 'scripts/rotate-render-key.mjs') {
    for (const [rule, pattern] of PATTERNS) if (pattern.test(text)) add(rule);
    if (literalDatabaseSecret(text)) add('database-password');
  }
  const localState = filePath === '.claude/settings.local.json'
    || (filePath.startsWith('audits/sanitization/latest/') && (filePath.endsWith('.issue.md') || filePath.endsWith('.json')));
  if (!localState && /(C:\\Users\\|\/Users\/[A-Za-z0-9_.-]+\/documents\/development\/)/i.test(text)) add('absolute-local-path');
  return findings;
}

export function scanCommittedPush(root, rev) {
  const commit = resolveRev(root, rev);
  if (!commit) return { ok: false, unmeasured: true, reason: 'commit-unavailable', findings: [], scanned: 0 };
  try {
    // -m compares a merge against every parent; --root covers the first commit.
    // Deleted paths have no candidate blob. A newly introduced .env later deleted
    // is still inspected when the hook submits its introducing outgoing commit.
    const diff = spawnSync('git', ['diff-tree', '--root', '-r', '-m', '--no-commit-id', '--name-only', '--diff-filter=ACMT', '-z', commit], {
      cwd: root, encoding: 'utf8', windowsHide: true, maxBuffer: 64 * 1024 * 1024,
    });
    if (diff.status !== 0 || typeof diff.stdout !== 'string' || (diff.stdout && !diff.stdout.endsWith('\0'))) throw new Error('unavailable-diff');
    const changed = new Set(diff.stdout ? diff.stdout.slice(0, -1).split('\0') : []);
    const tree = listTree(root, commit);
    if (tree == null) throw new Error('unavailable-tree');
    const findings = [];
    let scanned = 0;
    for (const [row, body] of catFileBatch(root, tree.filter(row => changed.has(row.path)))) {
      if (body == null) throw new Error('unavailable-blob');
      scanned++;
      findings.push(...inspectCommittedBlob(row.path, body));
    }
    return { ok: findings.length === 0, unmeasured: false, commit, scanned, findings };
  } catch {
    // Do not print Git stderr, blob bodies or protocol headers: they may hold the
    // very credential this check exists to keep out of logs and published output.
    return { ok: false, unmeasured: true, reason: 'committed-content-unavailable', commit, scanned: 0, findings: [] };
  }
}
