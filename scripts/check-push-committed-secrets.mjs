#!/usr/bin/env node
import path from 'node:path';
import { scanCommittedPush } from './lib/push-committed-secrets.mjs';

const args = process.argv.slice(2);
if (args.length === 1 && ['--help', '-h'].includes(args[0])) {
  console.log('Usage: node scripts/check-push-committed-secrets.mjs --rev <commit> [--root <repo>] [--json]\nChecks push rules 1–3 against NUL-listed changed committed blobs. Reports paths/rules, never credential contents.');
  process.exit(0);
}
const values = {};
let invalid = false;
for (let i = 0; i < args.length; i++) {
  const flag = args[i];
  if (!['--root', '--rev', '--json'].includes(flag) || Object.hasOwn(values, flag)) { invalid = true; break; }
  if (flag === '--json') { values[flag] = true; continue; }
  const value = args[++i];
  if (!value || value.startsWith('-')) { invalid = true; break; }
  values[flag] = value;
}
if (invalid || !values['--rev']) {
  console.error('committed push secrets: invalid arguments; --rev is required');
  process.exit(2);
}
const result = scanCommittedPush(path.resolve(values['--root'] || process.cwd()), values['--rev']);
if (values['--json']) console.log(JSON.stringify(result));
else {
  console.log(`${result.ok ? 'PASS' : 'FAIL'} committed push secrets: ${result.unmeasured ? 'unmeasured committed content' : `${result.scanned} changed blob(s), ${result.findings.length} finding(s)`}`);
  for (const finding of result.findings) console.log(`  ${finding.rule}: ${JSON.stringify(finding.path)}`);
}
process.exit(result.ok ? 0 : 1);
