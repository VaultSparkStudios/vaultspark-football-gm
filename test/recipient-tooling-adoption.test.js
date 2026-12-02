import test from 'node:test';
import assert from 'node:assert/strict';
import { introducedRevisions, routerViolations } from '../scripts/native-pre-push.mjs';
import { releaseAgeVerdict } from '../scripts/check-install-policy.mjs';
import { selectTestsForChanges } from '../scripts/lib/contract-test-selector.mjs';
import path from 'node:path';

test('native push covers intermediate outgoing commits, deduplicates and handles deletion',()=>{
 const before='1'.repeat(40), first='2'.repeat(40), tip='3'.repeat(40),zero='0'.repeat(40);
 const calls=[];
 const git=args=>{calls.push(args);return `${first}\n${tip}\n`;};
 const refs=`refs/heads/main ${tip} refs/heads/main ${before}\nrefs/heads/other ${tip} refs/heads/other ${before}\nrefs/heads/deleted ${zero} refs/heads/deleted ${tip}\n`;
 assert.deepEqual(introducedRevisions(refs,git),[first,tip]);
 assert.equal(calls.length,2);
 assert.deepEqual(calls[0],['rev-list','--reverse',`${before}..${tip}`]);
 assert.throws(()=>introducedRevisions(`main ${tip} main unknown`,git),/Malformed/);
 assert.throws(()=>introducedRevisions(`main ${tip} main ${before}`,()=> 'not-a-sha'),/Unknown/);
});
test('the native hook preserves the existing router boundary',()=>{
 const text='const endpoint = "https://'+'api.anthropic'+'.com/v1/messages";';
 assert.equal(routerViolations('scripts/direct.mjs',text).length,1);
 assert.equal(routerViolations('scripts/lib/model-router.mjs',text).length,0);
 assert.equal(routerViolations('scripts/note.mjs','// '+text).length,0);
});
test('release age policy refuses unknown, future and newly published locked versions',()=>{
 const now=Date.parse('2026-12-02T00:00:00Z');
 assert.equal(releaseAgeVerdict('2026-11-20',now),true);
 for(const stamp of [undefined,'invalid','2026-12-03','2026-12-01'])assert.equal(releaseAgeVerdict(stamp,now),false);
});
test('recipient selector finds native contract tests by changed source reference',()=>{
 const result=selectTestsForChanges(['scripts/check-audit-premises.mjs'],{testDir:path.resolve('test')});
 assert.ok(result.selected.some(file=>file.endsWith('session104-audit-premise-decay.test.js')));
});
