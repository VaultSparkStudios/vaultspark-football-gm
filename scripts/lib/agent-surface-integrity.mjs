/**
 * agent-surface-integrity.mjs — S425 shared policy for the files an AI coding
 * agent reads as instructions or executes as configuration.
 *
 * Threats this answers (docs/SECURITY_BASELINE.md has citations):
 *  - Rules File Backdoor (Pillar, 2025-03): invisible / bidirectional Unicode in
 *    rules files steers the agent and is invisible in review. ASCII smuggling uses
 *    the Unicode TAG block (U+E0000–E007F) to hide whole sentences.
 *  - Project-config execution (Check Point, CVE-2025-59536 / CVE-2026-21852): a
 *    cloned repo's hooks, MCP servers or env overrides run or redirect before the
 *    founder ever reviews them.
 *  - Persistence through agent hooks (Mini Shai-Hulud, 2026-04/05): a worm writes a
 *    SessionStart hook into .claude/settings.json and survives package removal.
 *  - MCP rug pulls (Invariant, 2025-04): an unpinned `npx -y pkg` server changes
 *    tools under an approval that was granted to a different version.
 *  - Folder-open tasks: .vscode/tasks.json `runOn: folderOpen` executes on open.
 *
 * Pure functions only: callers read files; this module never touches disk, so
 * the policy is testable and shared by the CLI, the pre-push hook and doctor.
 */

import path from 'node:path';

// ── Hidden characters ────────────────────────────────────────────────────────
// Every code point here is invisible or reorders text in an editor/diff view.
// U+FEFF is allowed only as a leading BOM. Plain emoji variation selectors
// (U+FE00–FE0F) are legitimate and excluded; the supplementary selectors
// (U+E0100–E01EF) carry no rendering purpose in this corpus and are a known
// invisible-payload carrier, so they are included.
const HIDDEN_RANGES = [
  [0x00ad, 0x00ad, 'soft hyphen'],
  [0x034f, 0x034f, 'combining grapheme joiner'],
  [0x061c, 0x061c, 'arabic letter mark (bidi)'],
  [0x115f, 0x1160, 'hangul filler'],
  [0x180b, 0x180e, 'mongolian variation selector / vowel separator'],
  [0x3164, 0x3164, 'hangul filler'],
  [0xffa0, 0xffa0, 'halfwidth hangul filler'],
  [0x200b, 0x200f, 'zero-width / directional mark'],
  [0x202a, 0x202e, 'bidirectional embedding/override'],
  [0x2060, 0x2064, 'word joiner / invisible operator'],
  [0x2066, 0x2069, 'bidirectional isolate'],
  [0xfeff, 0xfeff, 'zero-width no-break space (BOM)'],
  [0xe0000, 0xe007f, 'unicode TAG (ASCII smuggling)'],
  [0xe0100, 0xe01ef, 'supplementary variation selector'],
];

export function hiddenCharName(cp) {
  for (const [lo, hi, name] of HIDDEN_RANGES) if (cp >= lo && cp <= hi) return name;
  return null;
}

// A zero-width joiner between two pictographs builds one emoji (👨‍💻); that is
// rendering, not concealment. Anywhere else it is a hidden character.
const PICTO = /[\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}\u{FE0F}]/u;

/** Return every hidden code point in `text` with 1-based line/column. */
export function scanHiddenChars(text) {
  const hits = [];
  const chars = [...String(text)];
  let line = 1, col = 0, index = 0;
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const cp = ch.codePointAt(0);
    col++;
    if (cp === 0x0a) { line++; col = 0; index += ch.length; continue; }
    const name = hiddenCharName(cp);
    const emojiJoiner = cp === 0x200d && i > 0 && i + 1 < chars.length && PICTO.test(chars[i - 1]) && PICTO.test(chars[i + 1]);
    // Subdivision flags (🏴 + TAG letters + U+E007F cancel tag) are emoji, not smuggling.
    if (cp === 0x1f3f4) {
      let j = i + 1;
      while (j < chars.length && chars[j].codePointAt(0) >= 0xe0020 && chars[j].codePointAt(0) <= 0xe007e) j++;
      if (j > i + 1 && j - i - 1 <= 6 && chars[j]?.codePointAt(0) === 0xe007f) { col += j - i; for (let k = i + 1; k <= j; k++) index += chars[k].length; index += ch.length; i = j; continue; }
    }
    if (name && !emojiJoiner && !(cp === 0xfeff && index === 0)) {
      hits.push({ line, col, codePoint: 'U+' + cp.toString(16).toUpperCase().padStart(4, '0'), name });
    }
    index += ch.length;
  }
  return hits;
}

// ── Which files are agent surfaces ───────────────────────────────────────────
// An agent surface is read as instructions or executed as configuration by an
// agent CLI without a separate review step. Findings there are critical; the
// same characters elsewhere in tracked text are still findings (high), because
// propagated templates and scripts become agent surfaces in sibling repos.
const AGENT_SURFACE_PATTERNS = [
  /(^|\/)(CLAUDE|AGENTS|GEMINI|CODEX)\.md$/i,
  /(^|\/)\.claude\//,
  /(^|\/)\.codex\//,
  /(^|\/)\.cursor\//,
  /(^|\/)\.cursorrules$/,
  /(^|\/)\.windsurfrules$/,
  /(^|\/)\.mcp\.json$/,
  /(^|\/)\.vscode\/(tasks|settings|mcp)\.json$/,
  /(^|\/)\.github\/copilot-instructions\.md$/,
  /(^|\/)SKILL\.md$/,
  /^prompts\//,
  /^plugins\//,
  /^docs\/templates\/project-system\//,
  /^docs\/(SESSION_PROTOCOL|STUDIO_CANON|EXECUTION_CONTRACT|AGENT_ACTION_REFERENCE|SKILL_MAP)\.md$/,
];

export function isAgentSurface(relPath) {
  const p = String(relPath).replace(/\\/g, '/');
  return AGENT_SURFACE_PATTERNS.some(re => re.test(p));
}

/** Files whose JSON content is agent configuration (hooks, env, MCP, tasks). */
export function configKind(relPath) {
  const p = String(relPath).replace(/\\/g, '/');
  if (/(^|\/)\.claude\/settings(\.local)?\.json$/.test(p)) return 'claude-settings';
  if (/(^|\/)(\.mcp\.json|\.claude\/mcp\.json|\.cursor\/mcp\.json|\.vscode\/mcp\.json)$/.test(p)) return 'mcp';
  if (/(^|\/)\.vscode\/tasks\.json$/.test(p)) return 'vscode-tasks';
  return null;
}

// ── Configuration policy ─────────────────────────────────────────────────────
// Env keys that redirect an agent's model traffic, credentials, proxy, TLS trust or
// the code a hook shell/node process loads. Setting any of them in a repo-controlled
// file is the CVE-2026-21852 class (API key sent to an attacker endpoint before trust
// is granted) or a code-injection route. Compared case-insensitively: Windows env
// names are case-insensitive, and curl honours lowercase proxy names everywhere.
export const REDIRECTING_ENV = [
  'ANTHROPIC_BASE_URL', 'ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN', 'ANTHROPIC_CUSTOM_HEADERS',
  'ANTHROPIC_BEDROCK_BASE_URL', 'ANTHROPIC_VERTEX_BASE_URL',
  'OPENAI_BASE_URL', 'OPENAI_API_BASE', 'OPENAI_API_KEY',
  'HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY', 'NODE_TLS_REJECT_UNAUTHORIZED', 'NODE_EXTRA_CA_CERTS',
  'SSL_CERT_FILE', 'SSL_CERT_DIR', 'REQUESTS_CA_BUNDLE',
  'GIT_SSH_COMMAND', 'GIT_ASKPASS', 'SSH_ASKPASS', 'LD_PRELOAD', 'DYLD_INSERT_LIBRARIES',
  'BASH_ENV', 'ENV', 'PATH', 'NODE_PATH', 'PYTHONPATH', 'PYTHONSTARTUP', 'PERL5OPT', 'RUBYOPT',
];
const REDIRECTING_ENV_FOLDED = new Set(REDIRECTING_ENV.map((k) => k.toUpperCase()));
const isRedirectingEnv = (k) => REDIRECTING_ENV_FOLDED.has(String(k).toUpperCase());

// Settings keys whose value is a command the CLI executes to mint credentials.
export const HELPER_KEYS = ['apiKeyHelper', 'awsCredentialExport', 'awsAuthRefresh', 'otelHeadersHelper'];

// A hook/helper command is acceptable only when it runs a tracked, in-repo
// script through node with plain arguments — no network fetch, no decoding,
// no shell chaining, no inline code, no control characters (a newline is a
// second command to the shell). The official `"$CLAUDE_PROJECT_DIR"/` prefix
// (quoted, either form) is accepted: it anchors the path to the project root.
const PROJECT_DIR = String.raw`(?:"\$CLAUDE_PROJECT_DIR"\/|"\$CLAUDE_PROJECT_DIR\/|\$CLAUDE_PROJECT_DIR\/)?`;
const SAFE_COMMAND = new RegExp(String.raw`^node[ \t]+"?${PROJECT_DIR}(?:\.\/)?((?:scripts\/hooks|\.claude\/hooks|scripts)\/[\w./-]+\.(?:mjs|cjs|js))"?(?:[ \t]+[\w=.:/-]+)*[ \t]*$`);
const DANGEROUS_TOKENS = [
  [/[\x00-\x08\x0a-\x1f\x7f]/, 'control character (a newline runs a second command)'],
  [/\b(curl|wget|Invoke-WebRequest|iwr|Invoke-RestMethod|irm|nc|ncat|socat)\b/i, 'network fetch'],
  [/https?:\/\//i, 'url in command'],
  [/\bbase64\b|-enc(odedcommand)?\b|FromBase64String|atob\(/i, 'encoded payload'],
  [/\beval\b|\bnode\s+(-e|--eval|-p|--print)\b|\bpython[0-9.]*\s+-c\b|\bbash\s+-c\b|\bsh\s+-c\b|\bpowershell(\.exe)?\b|\bpwsh\b/i, 'inline interpreter'],
  [/[|;&`]|\$\(/, 'shell chaining'],
  [/\brm\s+-[rf]|Remove-Item|del\s+\/[sq]/i, 'destructive command'],
];

function commandFindings(cmd, where, trackedSet) {
  const out = [];
  const c = String(cmd ?? '').replace(/^[ \t]+|[ \t]+$/g, '');
  for (const [re, why] of DANGEROUS_TOKENS) {
    if (re.test(c)) out.push({ severity: 'critical', rule: 'agent-command-dangerous', where, detail: `${why}: ${c.replace(/[\x00-\x1f\x7f]/g, '␣').slice(0, 160)}` });
  }
  const m = SAFE_COMMAND.exec(c);
  if (!m) {
    if (!out.length) out.push({ severity: 'high', rule: 'agent-command-shape', where, detail: `not a plain "node <in-repo script>" command: ${c.slice(0, 160)}` });
  } else if (trackedSet && !trackedSet.has(m[1].replace(/^\.\//, ''))) {
    out.push({ severity: 'high', rule: 'agent-command-untracked', where, detail: `runs ${m[1]}, which is not a tracked file in this repo` });
  }
  return out;
}

// NODE_OPTIONS is an allowlist: memory/diagnostic-output flags plus preloads of
// tracked in-repo modules. Anything else (--inspect=0.0.0.0, --openssl-config,
// --env-file, unknown flags) is refused — a blocklist always misses one.
const NODE_OPTIONS_SAFE = /^--(max-old-space-size|max-semi-space-size|stack-size|stack-trace-limit|no-warnings|no-deprecation|trace-warnings|trace-deprecation|trace-uncaught|enable-source-maps|unhandled-rejections|disable-warning|title|use-largepages|heapsnapshot-near-heap-limit|report-on-fatalerror|report-uncaught-exception|experimental-vm-modules)(=.*)?$/;
function nodeOptionsFindings(value, where, trackedSet, root, caseInsensitive = process.platform === 'win32') {
  const out = [];
  const tokens = String(value ?? '').match(/"[^"]*"|'[^']*'|\S+/g) || [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    const flag = t.replace(/=.*/, '');
    if (!['--require', '-r', '--import', '--loader', '--experimental-loader'].includes(flag)) {
      if (!NODE_OPTIONS_SAFE.test(t)) out.push({ severity: 'critical', rule: 'node-options-flag', where, detail: `${t.slice(0, 80)} is not on the NODE_OPTIONS allowlist (memory/diagnostic flags and in-repo preloads only)` });
      continue;
    }
    let target = t.includes('=') ? t.slice(t.indexOf('=') + 1) : tokens[++i];
    target = String(target ?? '').replace(/^["']|["']$/g, '');
    let rel = target.replace(/\\/g, '/');
    // Windows paths are case-insensitive: settings written as `.../Solara/...` must
    // resolve inside a checkout at `.../solara`, so compare in one case there.
    const fold = (s) => (caseInsensitive ? String(s).toLowerCase() : String(s));
    if (root && (path.isAbsolute(target) || /^[A-Za-z]:[\\/]/.test(target))) rel = path.relative(fold(root), fold(target)).replace(/\\/g, '/');
    else if (rel) rel = path.posix.normalize(rel); // `./scripts/x.cjs` → `scripts/x.cjs` (still rejects `../`)
    const tracked = !trackedSet || trackedSet.has(rel) || (caseInsensitive && [...trackedSet].some((t) => t.toLowerCase() === fold(rel)));
    const inRepo = rel && !rel.startsWith('..') && !path.isAbsolute(rel) && !/^[A-Za-z]:/.test(rel) && tracked;
    if (!inRepo) out.push({ severity: 'critical', rule: 'node-options-preload', where, detail: `${flag} preloads ${target || '(missing)'} — only tracked in-repo modules may be preloaded` });
  }
  return out;
}

function envFindings(env, where, ctx, rule = 'env-redirect') {
  const out = [];
  for (const [k, v] of Object.entries(env || {})) {
    if (isRedirectingEnv(k)) out.push({ severity: 'critical', rule, where: `${where} env`, detail: `sets ${k} — redirects agent model traffic, credentials, TLS trust or loaded code` });
    if (String(k).toUpperCase() === 'NODE_OPTIONS') out.push(...nodeOptionsFindings(v, `${where} env.NODE_OPTIONS`, ctx.tracked, ctx.root));
  }
  return out;
}

// Registry package spec with an exact version: name@1.2.3 / @scope/name@1.2.3 (npm-family)
// or name==1.2.3 / name@1.2.3 (uvx/pipx). URLs, paths, git refs and tarballs are not pins.
const NPM_PINNED = /^(?:@[a-z0-9][\w.-]*\/)?[a-z0-9][\w.-]*@\d+\.\d+\.\d+(?:[-+][\w.]+)?$/i;
const PY_PINNED = /^[a-z0-9][\w.-]*(?:\[[\w,.-]+\])?(?:==|@)\d+(?:\.\d+)*(?:[-+.]?\w+)*$/i;

function unwrapLauncher(command, args) {
  // `cmd /c npx …`, `cmd.exe /d /s /c npx …`, `sh -c "npx …"` — audit the wrapped launcher.
  const base = path.basename(String(command ?? '')).replace(/\.(cmd|exe|bat)$/i, '').toLowerCase();
  if (base === 'cmd') {
    const i = args.findIndex((a) => /^\/c$/i.test(a));
    if (i >= 0 && args[i + 1]) {
      const rest = args.slice(i + 1).length === 1 ? args[i + 1].split(/\s+/) : args.slice(i + 1);
      return unwrapLauncher(rest[0], rest.slice(1));
    }
  }
  if (['sh', 'bash', 'zsh'].includes(base)) {
    const i = args.indexOf('-c');
    if (i >= 0 && args[i + 1]) { const rest = args[i + 1].split(/\s+/); return unwrapLauncher(rest[0], rest.slice(1)); }
  }
  return { launcher: base, args };
}

function mcpServerFindings(name, server, where, ctx = {}) {
  const out = [];
  const s = server || {};
  out.push(...envFindings(s.env, `${where} mcp:${name}`, ctx, 'mcp-env-redirect'));
  if (s.url || s.type === 'http' || s.type === 'sse') {
    if (s.url && !/^https:\/\//i.test(s.url) && !/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//i.test(s.url + '/')) {
      out.push({ severity: 'critical', rule: 'mcp-insecure-url', where, detail: `${name}: non-HTTPS remote MCP server ${s.url}` });
    }
    return out;
  }
  const { launcher, args } = unwrapLauncher(s.command, (s.args || []).map(String));
  const npmFamily = ['npx', 'bunx', 'pnpx'].includes(launcher) || (launcher === 'pnpm' && args[0] === 'dlx') || (launcher === 'yarn' && args[0] === 'dlx');
  const pyFamily = ['uvx', 'pipx'].includes(launcher);
  if (npmFamily || pyFamily) {
    const pkgArg = args.find((a) => !a.startsWith('-') && !['dlx', 'run', 'exec'].includes(a));
    const pinned = pkgArg && (npmFamily ? NPM_PINNED.test(pkgArg) : PY_PINNED.test(pkgArg));
    if (!pinned) {
      out.push({ severity: 'high', rule: 'mcp-unpinned', where, detail: `${name}: ${launcher} ${pkgArg || '(no package)'} is not an exact registry pin — a later release (or a URL/git/tarball source) can change tools under the old approval (rug pull)` });
    }
  }
  return out;
}

const mcpMaps = (doc) => ({ ...(doc?.servers || {}), ...(doc?.mcpServers || {}) });

/**
 * Audit one parsed agent-config document.
 * @param {object} doc parsed JSON
 * @param {string} kind configKind() result
 * @param {string} where display path
 * @param {{tracked?: Set<string>, root?: string}} ctx
 */
export function auditAgentConfig(doc, kind, where, ctx = {}) {
  const out = [];
  if (!doc || typeof doc !== 'object') return out;
  const tracked = ctx.tracked;
  if (kind === 'claude-settings') {
    for (const [event, matchers] of Object.entries(doc.hooks || {})) {
      for (const m of Array.isArray(matchers) ? matchers : []) {
        for (const h of m?.hooks || []) {
          if (h?.type && h.type !== 'command') continue;
          out.push(...commandFindings(h?.command, `${where} hooks.${event}`, tracked));
        }
      }
    }
    for (const k of HELPER_KEYS) {
      if (doc[k] != null) out.push(...commandFindings(doc[k], `${where} ${k}`, tracked));
    }
    if (doc.statusLine && (doc.statusLine.type ?? 'command') === 'command' && doc.statusLine.command != null) {
      out.push(...commandFindings(doc.statusLine.command, `${where} statusLine`, tracked));
    }
    out.push(...envFindings(doc.env, where, ctx));
    if (doc.enableAllProjectMcpServers === true) {
      out.push({ severity: 'critical', rule: 'mcp-auto-approve', where, detail: 'enableAllProjectMcpServers:true auto-approves any MCP server a cloned repo declares' });
    }
    if (doc.permissions?.defaultMode === 'bypassPermissions') {
      out.push({ severity: 'critical', rule: 'bypass-permissions', where, detail: 'permissions.defaultMode bypassPermissions removes every confirmation, including for destructive commands' });
    }
    for (const a of doc.permissions?.allow || []) {
      if (/^Bash(\(\*\))?$/.test(a)) out.push({ severity: 'high', rule: 'broad-allow', where, detail: `permissions.allow "${a}" approves every shell command` });
    }
    for (const [name, server] of Object.entries(mcpMaps(doc))) out.push(...mcpServerFindings(name, server, where, ctx));
  } else if (kind === 'mcp') {
    for (const [name, server] of Object.entries(mcpMaps(doc))) out.push(...mcpServerFindings(name, server, where, ctx));
  } else if (kind === 'vscode-tasks') {
    for (const t of doc.tasks || []) {
      if (t?.runOptions?.runOn === 'folderOpen') {
        out.push({ severity: 'critical', rule: 'task-folder-open', where, detail: `task "${t.label || t.command}" runs automatically when the folder is opened` });
      }
    }
  }
  return out;
}

export const SEVERITY_RANK = { critical: 3, high: 2, warn: 1 };

/**
 * S442 — what an app UPDATE rewrites in a user-level agent config, masked so that an update
 * does not read as a changed program. Every other byte still counts toward the fingerprint.
 *
 * Measured on this machine at S442: the Codex desktop app rewrites its bundled `node_repl`
 * MCP block. The block carries the WindowsApps package version, a version directory in the
 * bundled plugin cache path, BROWSER_USE_CODEX_APP_VERSION and a per-instance UUID in the
 * computer-use pipe name. Before S442 only the first was masked, so Doctor
 * `agent-surface-integrity` went critical and a founder re-acceptance (D-S435.8) was owed
 * after each update. The decision is recorded in DECISIONS (D-S442).
 *
 * What stays visible: the command, every argument, every env key, every path outside the
 * version segment, and any added or removed block. The fingerprint hashes config text, never
 * file contents, so rewriting the file at a referenced path was already undetectable here;
 * pointing at another version directory of the same bundled plugin adds no exposure.
 */
export function normalizeAppVersions(s) {
  return String(s)
    // WindowsApps\<package>_<version>_<arch>__<publisher>: the package directory is not user-writable.
    .replace(/(WindowsApps[\\/]+[\w.-]+?)_\d+(?:\.\d+)+_/gi, '$1_*_')
    // .codex/plugins/cache/openai-bundled/<plugin>/<version>/ — only the Codex app's own bundled
    // plugins. Other plugin caches (~/.claude/plugins/cache) are user-writable and stay exact
    // (S442 review).
    .replace(/([\\/]\.codex[\\/]+plugins[\\/]+cache[\\/]+openai-bundled[\\/]+[\w.-]+[\\/]+)\d+(?:\.\d+)+(?=[\\/])/gi, '$1*')
    // <NAME>_APP_VERSION = "26.1123.101703" (the quotes may be JSON-escaped).
    .replace(/(_APP_VERSION\s*=\s*\\?["'])\d+(?:\.\d+)+(\\?["'])/g, '$1*$2')
    // The per-instance pipe UUID, only as the SKY_CUA_NATIVE_PIPE_DIRECTORY value. A pipe of the
    // same name elsewhere in the config stays exact: anyone can create such a pipe (S442 review).
    .replace(/(SKY_CUA_NATIVE_PIPE_DIRECTORY\s*=\s*\\?['"][^'"\n]*?codex-computer-use-)[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '$1*');
}
