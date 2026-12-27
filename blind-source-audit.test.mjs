import test from 'node:test';
import assert from 'node:assert/strict';
import {canonicalSource,textHash,auditSources,auditSavedSources} from './blind-source-audit.mjs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
test('archive URLs and live URLs resolve to the same exclusion key',()=>{
 assert.equal(canonicalSource('https://web.archive.org/web/20250101000000/https://www.gov.uk/example/?x=1'),'gov.uk/example');
 assert.equal(canonicalSource('https://www.gov.uk/example/'),'gov.uk/example');
 assert.equal(canonicalSource('file:///secret'),null);
});
test('saved source offsets are checked without allowing paths outside the lab folder',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'rulelight-source-audit-'));
 try{
  await fs.writeFile(path.join(dir,'source.txt'),'prefix old new suffix');
  const p={id:'p',text_old:'old',text_new:'new'};
  const m={id:'p',offsets:{old:{file:'source.txt',start:7,end:10},new:{file:'source.txt',start:11,end:14}}};
  assert.equal((await auditSavedSources(dir,[p],[m])).verified,2);
  const bad={...m,offsets:{...m.offsets,old:{file:'../outside.txt',start:7,end:10}}};
  assert.equal((await auditSavedSources(dir,[p],[bad])).issues.length,1);
 }finally{await fs.rm(dir,{recursive:true,force:true});}
});
test('metadata hashes and prior sources are checked independently',()=>{
 const p={id:'p',text_old:'old',text_new:'new'},m={id:'p',licence:'OGL',source_url_old:'https://gov.uk/old',
  source_url_new:'https://gov.uk/new',sha256_old:textHash('old'),sha256_new:textHash('new'),offsets:{old:0,new:0}};
 assert.equal(auditSources([p],[m],[]).issues.length,0);
 const r=auditSources([p],[{...m,sha256_new:'wrong'}],['https://www.gov.uk/old?x=1']);
 assert.equal(r.hashesChecked,1);assert.equal(r.issues.length,2);
 assert.ok(auditSources([p],[],[]).issues.length);
});
