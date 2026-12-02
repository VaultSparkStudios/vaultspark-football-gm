#!/usr/bin/env node
// Recipient-owned hook: keep native authorities and use the shared committed
// security bundle. Inspect EVERY introduced commit, including cleaned-up tips.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from './lib/safe-spawn.mjs';
import { readTreeBlobs } from './lib/git-tree-source.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
function run(command,args){const r=spawnSync(command,args,{cwd:root,encoding:'utf8',maxBuffer:32*1024*1024,timeout:300000});if(r.status!==0)throw Error(`${command} ${args[0]} failed (${r.status}): ${r.stdout||r.stderr||r.error?.message||'unknown'}`);return r.stdout;}
export function introducedRevisions(input, git) {
  const revisions=new Set();
  for(const line of input.trim().split(/\r?\n/).filter(Boolean)){
    const parts=line.split(/\s+/);if(parts.length!==4)throw Error('Malformed pre-push input.');
    const [,local,,remote]=parts;
    if(!/^[a-f0-9]{40}$/.test(local)||!/^[a-f0-9]{40}$/.test(remote))throw Error('Malformed pre-push revision.');
    if(/^0+$/.test(local))continue;
    const range=/^0+$/.test(remote)?local:`${remote}..${local}`;
    const found=git(['rev-list','--reverse',range]).trim().split(/\r?\n/).filter(Boolean);
    if(found.some(sha=>!/^[a-f0-9]{40}$/.test(sha)))throw Error('Unknown outgoing revision coverage.');
    for(const sha of found)revisions.add(sha);
  }
  return [...revisions];
}
export function nativePush(input) {
  const revisions=introducedRevisions(input,args=>run('git',args));
  for(const revision of revisions) {
    const changed=run('git',['diff-tree','--root','-r','-m','--no-commit-id','--name-only','--diff-filter=ACMT','-z',revision]).split('\0').filter(file=>file.startsWith('scripts/')&&file!=='scripts/lib/model-router.mjs');
    const blobs=readTreeBlobs(root,revision,[...new Set(changed)]);
    if(!blobs)throw Error('Router coverage unavailable.');
    for(const [file,body] of blobs)if(routerViolations(file,body.toString('utf8')).length)throw Error(`Router adherence violation in ${file}.`);
    for(const checker of ['check-push-committed-secrets.mjs','check-agent-surface-integrity.mjs','check-supply-chain-baseline.mjs']) {
    const output=run(process.execPath,[path.join(root,'scripts',checker),'--root',root,'--rev',revision,'--json']);
    const report=JSON.parse(output);if(report.ok!==true)throw Error(`Nonpassing ${checker}.`);
    }
  }
  console.log(JSON.stringify({kind:'native-pre-push',commits:revisions.length,securityChecks:revisions.length*3,ok:true}));
}
export function routerViolations(file,text) {
  if(!file.startsWith('scripts/')||file==='scripts/lib/model-router.mjs')return [];
  return text.split(/\r?\n/).filter(line=>/api\.anthropic\.com|@anthropic-ai\/sdk|claude-(opus|sonnet|haiku)-[0-9]/.test(line)&&!/^\s*(\/\/|#)/.test(line));
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  if(process.argv.includes('--help'))console.log('Usage: native-pre-push.mjs (reads Git pre-push refs from stdin; checks every committed revision)');
  else try{nativePush(fs.readFileSync(0,'utf8'));}catch(error){console.error(error.message);process.exitCode=1;}
}
