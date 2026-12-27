import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {listBlindScores,writeBlindScore} from './blind-score-store.mjs';

test('scores stay separate, immutable and bound to the product fingerprint',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'rulelight-score-test-'));
 try{
  const dir=path.join(root,'scores'),fp='a'.repeat(64),name='rulelight-score-'+fp;
  assert.deepEqual(await listBlindScores(dir),[]);
  await writeBlindScore(name,{productFingerprint:fp},'report',dir);
  assert.equal((await listBlindScores(dir))[0].report.productFingerprint,fp);
  await assert.rejects(writeBlindScore(name,{productFingerprint:fp},'replacement',dir),{code:'EEXIST'});
  await assert.rejects(writeBlindScore('../outside',{},'',dir),/Invalid score name/);
  await fs.writeFile(path.join(dir,name+'.json'),JSON.stringify({productFingerprint:'b'.repeat(64)}));
  await assert.rejects(listBlindScores(dir),/fingerprint mismatch/);
 }finally{await fs.rm(root,{recursive:true,force:true});}
});
