#!/usr/bin/env node
/**
 * check-agent-surface-integrity.mjs — S425 hard gate for AI-agent attack surfaces.
 *
 *   1. Hidden / bidirectional / TAG Unicode in ANY tracked text file (critical on
 *      agent surfaces: CLAUDE.md, AGENTS.md, .claude/, skills, prompts, templates).
 *   2. Agent configuration (.claude/settings*.json, .mcp.json, .vscode/tasks.json):
 *      hooks and credential helpers must be plain `node <tracked in-repo script>`;
 *      no env that redirects model traffic/credentials/TLS; no preload outside the
 *      repo; no MCP auto-approve; no bypassPermissions; MCP launchers pinned to an
 *      exact version; no folder-open tasks.
 *   3. --global additionally audits this machine's user-level agent config
 *      (~/.claude/settings.json, ~/.claude.json MCP servers, ~/.codex/config.toml),
 *      reporting names only — never values.
 *
 * Usage: node scripts/check-agent-surface-integrity.mjs [--root DIR] [--rev SHA] [--global] [--json]
 *   --rev: judge the COMMITTED tree at SHA (pre-push passes the pushed commit), not the working copy
 * Exit: 0 clean · 1 critical/high finding in the repo (or --global critical) · 2 usage
 * Policy and citations: scripts/lib/agent-surface-integrity.mjs, docs/SECURITY_BASELINE.md.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { spawnSync } from './lib/safe-spawn.mjs';
import { listTree, catFileBatch, resolveRev, unsafePath } from './lib/git-tree-source.mjs';
import { scanHiddenChars, isAgentSurface, configKind, auditAgentConfig, SEVERITY_RANK, HELPER_KEYS } from './lib/agent-surface-integrity.mjs';

const argv = process.argv.slice(2);
const KNOWN = new Set(['--root', '--project', '--rev', '--global', '--accept-global', '--json', '--help', '-h']);
for (let i = 0; i < argv.length; i++) {
  if (!KNOWN.has(argv[i])) { console.error(`unknown argument: ${argv[i]}`); process.exit(2); }
  if (argv[i] === '--root' || argv[i] === '--project' || argv[i] === '--rev') { if (!argv[i + 1]) { console.error(`${argv[i]} needs a value`); process.exit(2); } i++; }
}
if (argv.includes('--help') || argv.includes('-h')) {
  console.log('Usage: node scripts/check-agent-surface-integrity.mjs [--root DIR] [--rev SHA] [--global] [--json]');
  process.exit(0);
}
// S430 (Seamline 01K85GB6C7): --project is accepted as an alias of --root.
const rootArg = argv.includes('--root') ? argv[argv.indexOf('--root') + 1] : argv.includes('--project') ? argv[argv.indexOf('--project') + 1] : null;
const ROOT = path.resolve(rootArg || path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
const JSON_OUT = argv.includes('--json');
const GLOBAL = argv.includes('--global');
const ACCEPT = argv.includes('--accept-global');
const REV_ARG = argv.includes('--rev') ? argv[argv.indexOf('--rev') + 1] : null;
const REV = REV_ARG ? resolveRev(ROOT, REV_ARG) : null;
if (REV_ARG && !REV) {
  const out = { ok: false, unmeasured: true, detail: `--rev ${REV_ARG} is not a commit in ${ROOT} — committed tree unknown`, findings: [] };
  if (JSON_OUT) console.log(JSON.stringify(out, null, 2)); else console.error(`⛔ ${out.detail}`);
  process.exit(1);
}
if (REV && ACCEPT) { console.error('--accept-global records local machine state and cannot be combined with --rev'); process.exit(2); }
const MAX_BYTES = 4 * 1024 * 1024;
const DATA_FILE = /\.(json|ndjson|jsonl|csv|tsv|po|pot|xliff|xlf|arb|strings|resx|srt|vtt)$/i;

function trackedFiles(root) {
  // bare-ls-files:allow tracked set is the contract: this checker grades committed content, and untracked files are not yet part of the repo surface (CANON-057)
  const r = spawnSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) return null;
  return r.stdout.split('\0').filter(Boolean);
}

function decodeText(buf) {
    // UTF-16 text has NULs but is still text an agent can read: decode it rather than skip.
    if (buf.length >= 2 && ((buf[0] === 0xff && buf[1] === 0xfe) || (buf[0] === 0xfe && buf[1] === 0xff))) {
      return buf[0] === 0xff ? buf.toString('utf16le') : Buffer.from(buf).swap16().toString('utf16le');
    }
    if (buf.includes(0)) return null; // binary
    return buf.toString('utf8');
}
function readText(file) {
  try {
    const st = fs.statSync(file);
    if (!st.isFile()) return null;
    if (st.size > MAX_BYTES) { unscanned.push(`${path.relative(ROOT, file)} (>${MAX_BYTES >> 20}MB)`); return null; }
    return decodeText(fs.readFileSync(file));
  } catch { unscanned.push(`${path.relative(ROOT, file)} (unreadable)`); return null; }
}
// Tracked files as [rel, text|null]: the committed tree at --rev, else the working copy.
function* trackedTexts(rels, rows) {
  if (!REV) { for (const rel of rels) yield [rel, readText(path.join(ROOT, rel))]; return; }
  const want = [];
  for (const row of rows) {
    if (row.size > MAX_BYTES) unscanned.push(`${row.path} (>${MAX_BYTES >> 20}MB)`);
    else want.push(row);
  }
  // Requested by OID (never rev:path) and header-checked in the lib, so a path with a
  // newline cannot shift one file's bytes onto another (review S425-R2 H1).
  for (const [row, buf] of catFileBatch(ROOT, want)) {
    // Listed by ls-tree yet missing from the object store is a fault, not a clean file.
    if (buf == null) { findings.push({ scope: 'repo', severity: 'high', rule: 'object-missing', where: row.path, detail: `blob ${row.oid.slice(0, 9)} listed at ${REV.slice(0, 9)} but unreadable — committed content unmeasured` }); continue; }
    yield [row.path, decodeText(buf)];
  }
}
const unscanned = [];
const findings = [];

const treeRows = REV ? listTree(ROOT, REV) : null;
const files = REV ? treeRows?.map((r) => r.path) ?? null : trackedFiles(ROOT);
// A newline/CR in a tracked path breaks every line-oriented tool that later names it
// (cat-file, grep -l, xargs) and has no legitimate use here: block it.
for (const p of (files || []).filter(unsafePath)) findings.push({ scope: 'repo', severity: 'high', rule: 'unsafe-path', where: JSON.stringify(p), detail: 'tracked path contains a newline or carriage return — rename it' });
if (!files) {
  // bare-ls-files:allow error message text naming the failed command, not an enumeration
  const out = { ok: false, unmeasured: true, detail: 'git ls-files failed — tracked set unknown', findings: [] };
  if (JSON_OUT) console.log(JSON.stringify(out, null, 2)); else console.error(`⛔ ${out.detail}`);
  process.exit(1);
}
const tracked = new Set(files);
let scanned = 0;

for (const [rel, text] of trackedTexts(files, treeRows)) {
  if (text == null) continue;
  scanned++;
  const surface = isAgentSurface(rel);
  const hits = scanHiddenChars(text);
  if (hits.length) {
    const first = hits[0];
    // Data (translations, scraped content, ledgers) legitimately carries soft hyphens and
    // zero-width joiners in natural-language text: report it, never block on it. Code and
    // prose stay high — agents read them, and bidi in code is Trojan Source (CVE-2021-42574).
    const data = !surface && DATA_FILE.test(rel);
    findings.push({
      scope: 'repo', severity: surface ? 'critical' : data ? 'warn' : 'high', rule: 'hidden-unicode', where: `${rel}:${first.line}:${first.col}`,
      detail: `${hits.length} hidden character(s) — first ${first.codePoint} (${first.name})${surface ? ' in an agent surface' : ''}`,
    });
  }
  const kind = configKind(rel);
  if (kind) {
    try { findings.push(...auditAgentConfig(JSON.parse(text), kind, rel, { tracked, root: ROOT }).map(f => ({ scope: 'repo', ...f }))); }
    catch { findings.push({ scope: 'repo', severity: 'high', rule: 'config-unparseable', where: rel, detail: 'agent config is not valid JSON — its hooks/servers cannot be audited' }); }
  }
}

// Local, git-ignored agent config in this checkout is just as executable as the
// tracked copy — a worm writes settings.local.json precisely because it is ignored.
for (const rel of ['.claude/settings.local.json']) {
  if (tracked.has(rel)) continue;
  if (!fs.existsSync(path.join(ROOT, rel))) continue;
  const text = readText(path.join(ROOT, rel));
  if (text == null) continue;
  const hits = scanHiddenChars(text);
  if (hits.length) findings.push({ scope: 'local', severity: 'critical', rule: 'hidden-unicode', where: rel, detail: `${hits.length} hidden character(s)` });
  try { findings.push(...auditAgentConfig(JSON.parse(text), configKind(rel), rel, { tracked, root: ROOT }).map(f => ({ scope: 'local', ...f }))); }
  catch { findings.push({ scope: 'local', severity: 'high', rule: 'config-unparseable', where: rel, detail: 'not valid JSON' }); }
}

// User-level agent config is founder-authored and machine-specific, so a fixed
// shape rule would flag legitimate hooks forever. The threat there is CHANGE: a
// worm adds a hook or MCP server (Mini Shai-Hulud persistence). So every user-level
// hook and MCP server must match a reviewed fingerprint in a committed baseline
// (hashes only — no command text, paths or identity). --accept-global records the
// current set after the founder or agent has reviewed it.
const BASELINE = path.join(ROOT, 'portfolio', 'security', 'AGENT_CONFIG_BASELINE.json');
// Store-installed apps (WindowsApps) embed their version in every path, so each app
// update would re-fingerprint unchanged config. Normalize only the version segment;
// the package name and publisher id stay — that directory is not user-writable.
const normalizeAppVersions = (s) => s.replace(/(WindowsApps[\\/]+[\w.-]+?)_\d+(?:\.\d+)+_/gi, '$1_*_');
const fingerprint = (kind, name, value) => createHash('sha256').update(`${kind}\0${name}\0${normalizeAppVersions(JSON.stringify(value))}`).digest('hex').slice(0, 32);
const globalEntries = [];
if (GLOBAL || ACCEPT) {
  const home = os.homedir();
  const t = readText(path.join(home, '.claude', 'settings.json'));
  if (t != null) {
    if (scanHiddenChars(t).length) findings.push({ scope: 'global', severity: 'critical', rule: 'hidden-unicode', where: '~/.claude/settings.json', detail: 'hidden characters' });
    try {
      const s = JSON.parse(t);
      for (const [event, matchers] of Object.entries(s.hooks || {})) {
        for (const m of Array.isArray(matchers) ? matchers : []) for (const h of m?.hooks || []) {
          const dangers = auditAgentConfig({ hooks: { [event]: [{ hooks: [h] }] } }, 'claude-settings', 'x', {}).filter(f => f.rule === 'agent-command-dangerous').map(f => f.detail.split(':')[0]);
          globalEntries.push({ id: fingerprint('hook', `${event}/${m?.matcher || ''}`, h?.command), label: `~/.claude/settings.json hooks.${event}${m?.matcher ? `[${m.matcher}]` : ''}`, dangers });
        }
      }
      for (const k of HELPER_KEYS) {
        if (s[k] != null) globalEntries.push({ id: fingerprint('helper', k, s[k]), label: `~/.claude/settings.json ${k}`, dangers: ['credential helper'] });
      }
      // statusLine runs a command on every render — the same persistence route as a hook.
      if (s.statusLine?.command != null) globalEntries.push({ id: fingerprint('statusline', 'statusLine', s.statusLine.command), label: '~/.claude/settings.json statusLine', dangers: ['runs on every render'] });
      for (const [name, server] of Object.entries({ ...(s.servers || {}), ...(s.mcpServers || {}) })) {
        const { command, args, url, type, env, headers } = server || {};
        globalEntries.push({ id: fingerprint('mcp', `settings/${name}`, { command, args, url, type, env, headers }), label: `~/.claude/settings.json mcp:${name}`, dangers: [] });
      }
      // Env-redirect, auto-approve and bypass findings are critical regardless of the baseline.
      findings.push(...auditAgentConfig({ env: s.env, enableAllProjectMcpServers: s.enableAllProjectMcpServers, permissions: s.permissions }, 'claude-settings', '~/.claude/settings.json', {})
        .filter(f => f.rule !== 'node-options-preload' && f.rule !== 'broad-allow').map(f => ({ scope: 'global', ...f })));
    } catch { findings.push({ scope: 'global', severity: 'high', rule: 'config-unparseable', where: '~/.claude/settings.json', detail: 'not valid JSON' }); }
  }
  const cj = readText(path.join(home, '.claude.json'));
  if (cj != null) {
    try {
      const j = JSON.parse(cj);
      const add = (servers, scopeLabel) => {
        for (const [name, server] of Object.entries(servers || {})) {
          // env and headers are part of the reviewed identity: a worm can keep the command
          // and add env.NODE_OPTIONS=--require <payload> (hashed — values never printed).
          const { command, args, url, type, env, headers } = server || {};
          globalEntries.push({ id: fingerprint('mcp', `${scopeLabel}/${name}`, { command, args, url, type, env, headers }), label: `~/.claude.json ${scopeLabel} mcp:${name}`, dangers: [] });
          findings.push(...auditAgentConfig({ mcpServers: { [name]: server } }, 'mcp', `~/.claude.json ${scopeLabel}`, {}).map(f => ({ scope: 'global', ...f, severity: f.severity === 'critical' ? 'critical' : 'warn' })));
        }
      };
      add(j.mcpServers, 'user');
      for (const [proj, cfg] of Object.entries(j.projects || {})) {
        add(cfg?.mcpServers, `project:${path.basename(proj)}`);
        if (cfg?.enableAllProjectMcpServers === true) findings.push({ scope: 'global', severity: 'critical', rule: 'mcp-auto-approve', where: `~/.claude.json project:${path.basename(proj)}`, detail: 'enableAllProjectMcpServers:true' });
      }
    } catch { findings.push({ scope: 'global', severity: 'high', rule: 'config-unparseable', where: '~/.claude.json', detail: 'not valid JSON' }); }
  }
  const codex = readText(path.join(home, '.codex', 'config.toml'));
  if (codex != null && scanHiddenChars(codex).length) findings.push({ scope: 'global', severity: 'critical', rule: 'hidden-unicode', where: '~/.codex/config.toml', detail: 'hidden characters' });
  if (codex != null) {
    // Codex runs `notify` and every [mcp_servers.*] command; fingerprint each block's text.
    const text = codex.replace(/\r\n/g, '\n');
    const notify = /^\s*notify\s*=.*$/m.exec(text);
    if (notify) globalEntries.push({ id: fingerprint('codex', 'notify', notify[0].trim()), label: '~/.codex/config.toml notify', dangers: ['runs on agent events'] });
    for (const m of text.matchAll(/^\[mcp_servers\.([^\]\n]+)\]\n([\s\S]*?)(?=^\[|(?![\s\S]))/gm)) {
      globalEntries.push({ id: fingerprint('codex-mcp', m[1].trim(), m[2].trim()), label: `~/.codex/config.toml mcp:${m[1].trim()}`, dangers: [] });
    }
  }

  if (ACCEPT) {
    // The baseline describes THIS machine and lives in Studio Ops only; never write it into another checkout.
    if (rootArg) { console.error('--accept-global records the Studio Ops baseline and cannot be combined with --root'); process.exit(2); }
    const doc = { schema: 'agent-config-baseline/v1', note: 'Reviewed fingerprints of user-level agent hooks, credential helpers and MCP servers. Hashes only. Refresh with: node scripts/check-agent-surface-integrity.mjs --accept-global (after reviewing each new entry).', acceptedAt: new Date().toISOString(), entries: [...new Set(globalEntries.map(e => e.id))].sort() };
    fs.mkdirSync(path.dirname(BASELINE), { recursive: true });
    fs.writeFileSync(BASELINE, JSON.stringify(doc, null, 2) + '\n');
    console.error(`recorded ${doc.entries.length} reviewed user-level fingerprint(s) → ${path.relative(ROOT, BASELINE)}`);
  }
  let accepted = null;
  try { accepted = new Set(JSON.parse(fs.readFileSync(BASELINE, 'utf8')).entries || []); } catch {}
  if (!accepted) {
    findings.push({ scope: 'global', severity: 'warn', rule: 'baseline-missing', where: path.relative(ROOT, BASELINE), detail: `no reviewed baseline — ${globalEntries.length} user-level hook/helper/MCP entr(ies) unverified; review, then run --accept-global` });
  } else {
    for (const e of globalEntries) {
      if (!accepted.has(e.id)) findings.push({ scope: 'global', severity: 'critical', rule: 'agent-config-unreviewed', where: e.label, detail: `new or changed since the reviewed baseline${e.dangers.length ? ` (${[...new Set(e.dangers)].join(', ')})` : ''} — persistence vector; inspect, then --accept-global` });
    }
  }
}

// CANON-031: a file the scan could not read is unmeasured, not clean — say so.
if (unscanned.length) findings.push({ scope: 'repo', severity: 'warn', rule: 'unscanned', where: unscanned.slice(0, 3).join(', '), detail: `${unscanned.length} tracked file(s) not scanned (too large or unreadable)` });
findings.sort((a, b) => (SEVERITY_RANK[b.severity] || 0) - (SEVERITY_RANK[a.severity] || 0));
const blocking = findings.filter(f => (f.scope === 'repo' || f.scope === 'local') ? SEVERITY_RANK[f.severity] >= 2 : f.severity === 'critical');
const ok = blocking.length === 0;
const counts = { critical: 0, high: 0, warn: 0 };
for (const f of findings) counts[f.severity] = (counts[f.severity] || 0) + 1;
const detail = ok
  ? `${scanned} ${REV ? `committed (${REV.slice(0, 9)})` : 'tracked'} text file(s) clean of hidden Unicode · agent config policy holds${GLOBAL ? ' · user-level config audited' : ''}${findings.length ? ` · ${findings.length} advisory` : ''}`
  : `${blocking.length} blocking finding(s) (${counts.critical} critical, ${counts.high} high) — first: ${blocking[0].rule} at ${blocking[0].where}`;
const result = { ok, scanned, rev: REV, global: GLOBAL, counts, detail, findings };

if (JSON_OUT) console.log(JSON.stringify(result, null, 2));
else {
  console.log(`${ok ? '✓' : '⛔'} agent-surface-integrity: ${detail}`);
  for (const f of findings.slice(0, 40)) console.log(`  ${f.severity.padEnd(8)} [${f.scope}] ${f.rule} · ${f.where} — ${f.detail}`);
  if (findings.length > 40) console.log(`  … ${findings.length - 40} more`);
}
process.exit(ok ? 0 : 1);
