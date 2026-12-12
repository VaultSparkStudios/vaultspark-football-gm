import fs from 'node:fs';
import path from 'node:path';
import { WALK_IGNORE_DIRS } from './shared-policies.mjs';

export const ATTRIBUTION_RULES = [
  {
    id: 'container-storage',
    ownedPath: /\/var\/lib\/(?:docker|containerd)\b/i,
    authority: /\bdocker\s+(?:system\s+df|builder\s+du|image\s+ls)\b|\bctr\b(?:(?:['"]\s*,)|\s)[\s\S]{0,240}(?:image|container|snapshot|content)/i,
    required: 'docker system df -v, docker builder du, or ctr namespace inventory',
  },
  {
    id: 'database-storage',
    ownedPath: /\/var\/lib\/(?:postgresql|mysql)\b/i,
    authority: /\b(?:pg_database_size|pg_total_relation_size|pg_relation_size|information_schema|SHOW\s+TABLE\s+STATUS)\b/i,
    required: 'database catalog size functions or information_schema',
  },
];

/** Remove JavaScript comments while retaining executable strings and newlines. */
export function stripCommentsPreservingStrings(source) {
  const text = String(source || '');
  let out = '';
  let state = 'code';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (state === 'line') {
      if (ch === '\n') { out += ch; state = 'code'; } else out += ' ';
      continue;
    }
    if (state === 'block') {
      if (ch === '*' && next === '/') { out += '  '; i++; state = 'code'; }
      else out += ch === '\n' ? '\n' : ' ';
      continue;
    }
    if (state !== 'code') {
      out += ch;
      if (ch === '\\') {
        if (i + 1 < text.length) out += text[++i];
        continue;
      }
      if (
        (state === 'single' && ch === "'")
        || (state === 'double' && ch === '"')
        || (state === 'template' && ch.charCodeAt(0) === 96)
      ) state = 'code';
      continue;
    }
    if (ch === '/' && next === '/') { out += '  '; i++; state = 'line'; continue; }
    if (ch === '/' && next === '*') { out += '  '; i++; state = 'block'; continue; }
    if (ch === "'") state = 'single';
    else if (ch === '"') state = 'double';
    else if (ch.charCodeAt(0) === 96) state = 'template';
    out += ch;
  }
  return out;
}

function executableText(source, file) {
  if (/\.(?:mjs|js|cjs|ts)$/i.test(file)) return stripCommentsPreservingStrings(source);
  return String(source || '').split(/\r?\n/)
    .map((line) => /^\s*#/.test(line) ? '' : line)
    .join('\n');
}

export function scanAttributionSource(source, file = 'unknown') {
  const text = executableText(source, file);
  if (!/\bdu\b/.test(text)) return { readsFound: 0, findings: [], suppressed: [] };
  const suppression = String(source || '').match(/attribution-source-ok:\s*(.{12,})/i)?.[1]?.trim();
  const findings = [];
  const suppressed = [];
  let readsFound = 0;
  for (const rule of ATTRIBUTION_RULES) {
    const match = text.match(rule.ownedPath);
    if (!match) continue;
    readsFound++;
    const line = text.slice(0, match.index).split('\n').length;
    if (rule.authority.test(text)) continue;
    const row = {
      file,
      line,
      rule: rule.id,
      required: rule.required,
      detail: 'directory size is host-layout evidence, not authoritative subsystem ownership',
    };
    if (suppression) suppressed.push({ ...row, reason: suppression });
    else findings.push(row);
  }
  return { readsFound, findings, suppressed };
}

export function scanAttributionSources(files) {
  let readsFound = 0;
  const findings = [];
  const suppressed = [];
  for (const entry of files) {
    const result = scanAttributionSource(entry.src, entry.file);
    readsFound += result.readsFound;
    findings.push(...result.findings);
    suppressed.push(...result.suppressed);
  }
  const inert = readsFound === 0;
  return {
    readsFound,
    findings,
    suppressed,
    inert,
    ok: !inert && findings.length === 0,
    detail: inert
      ? 'INERT — no owned-subsystem directory measurements found'
      : readsFound + ' owned-path measurement(s) · ' + findings.length + ' missing authority · ' + suppressed.length + ' reasoned suppression(s)',
  };
}

export function scanAttributionRepo(root, fsMod = fs, pathMod = path) {
  const skip = new Set([...WALK_IGNORE_DIRS, 'coverage', 'test', '_attic']);
  const files = [];
  function walk(dir) {
    let entries;
    try { entries = fsMod.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (!skip.has(entry.name)) walk(pathMod.join(dir, entry.name));
        continue;
      }
      if (!/\.(?:mjs|js|cjs|ts|sh|ps1|py)$/i.test(entry.name)) continue;
      const full = pathMod.join(dir, entry.name);
      let src = '';
      try { src = fsMod.readFileSync(full, 'utf8'); } catch { continue; }
      files.push({ file: pathMod.relative(root, full).replace(/\\/g, '/'), src });
    }
  }
  walk(pathMod.join(root, 'scripts'));
  return { ...scanAttributionSources(files), filesScanned: files.length };
}

export default {
  ATTRIBUTION_RULES,
  stripCommentsPreservingStrings,
  scanAttributionSource,
  scanAttributionSources,
  scanAttributionRepo,
};
