#!/usr/bin/env node
// npm 11.9 (the pinned Node toolchain) ignores min-release-age. Enforce the
// declared floor against exact lockfile versions before every CI install.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export function releaseAgeVerdict(published, now, days = 3) {
  const timestamp = Date.parse(published);
  return Number.isFinite(timestamp) && Number.isFinite(now) && now - timestamp >= days * 86_400_000;
}

export async function checkInstallPolicy(root = process.cwd(), { fetchImpl = fetch, now = Date.now() } = {}) {
  const lock = JSON.parse(fs.readFileSync(path.join(root, 'package-lock.json'), 'utf8'));
  const unique = new Map();
  for (const [location, entry] of Object.entries(lock.packages || {})) {
    if (!location) continue;
    const name = location.split('node_modules/').at(-1);
    if (!entry.version || !entry.integrity || !/^https:\/\/registry\.npmjs\.org\//.test(entry.resolved || '')) throw Error('Lockfile contains an unverified package origin or integrity.');
    unique.set(`${name}@${entry.version}`, { name, version: entry.version });
  }
  const results = [];
  const entries = [...unique.values()];
  let cursor = 0;
  await Promise.all(Array.from({ length: Math.min(4, entries.length) }, async () => {
    while (cursor < entries.length) {
      const { name, version } = entries[cursor++];
      const response = await fetchImpl(`https://registry.npmjs.org/${encodeURIComponent(name)}`, { signal: AbortSignal.timeout(15_000) });
      if (!response.ok) throw Error(`Cannot verify release age for ${name}@${version}.`);
      const metadata = await response.json();
      const published = metadata.time?.[version];
      results.push({ name, version, published: published || null, pass: releaseAgeVerdict(published, now) });
    }
  }));
  if (!results.length || results.some(row => !row.pass)) throw Error('Lockfile release-age check failed or is incomplete.');
  return { ok: true, minimumDays: 3, checkedAt: new Date(now).toISOString(), packages: results.sort((a,b)=>a.name.localeCompare(b.name)) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  if (process.argv.includes('--help')) console.log('Usage: node scripts/check-install-policy.mjs (exact locked registry versions, 3-day release floor)');
  else checkInstallPolicy().then(report=>console.log(JSON.stringify(report))).catch(error=>{ console.error(error.message); process.exitCode=1; });
}
