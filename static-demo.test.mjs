import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {samples} from './core.mjs';
import {analyzeStructured} from './analysis-engine.mjs';
import {buildStatic} from './build-static.mjs';
import {server} from './server.mjs';

test('static browser analysis matches the local API on every preset and mode',async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try{
  const url='http://127.0.0.1:'+server.address().port+'/api/analyze';
  for(const [name,sample] of Object.entries(samples))for(const mode of ['rules','hybrid']){
   const input={old:sample.old,next:sample.next,mode,currencyContexts:{}};
   const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)});
   assert.equal(response.status,200,name+' '+mode);
   assert.deepEqual(await response.json(),analyzeStructured(input),name+' '+mode);
  }
  assert.throws(()=>analyzeStructured({old:'x',next:'y',mode:'local-ai'}),/local server/);
  assert.throws(()=>analyzeStructured({old:'',next:'y',mode:'rules'}),/required/);
 }finally{await new Promise(resolve=>server.close(resolve));}
});

test('static export includes all relative modules and matching file hashes',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'rulelight-static-test-'));
 try{
  const result=await buildStatic(dir);
  const html=await fs.readFile(path.join(dir,'index.html'),'utf8');
  assert.match(html,/src="\.\/app\.mjs"/);assert.match(html,/href="\.\/style\.css"/);
  assert.match(await fs.readFile(path.join(dir,'static-config.mjs'),'utf8'),/STATIC_DEMO=true/);
  for(const [name,hash] of Object.entries(result.hashes)){
   const data=await fs.readFile(path.join(dir,name));
   assert.equal(createHash('sha256').update(data).digest('hex'),hash,name);
   if(!name.endsWith('.mjs'))continue;
   const source=data.toString();assert.doesNotMatch(source,/\bfrom\s*['"]node:/,name);
   for(const m of source.matchAll(/(?:\bfrom\s*|\bimport\s*)['"](\.[^'"]+)['"]/g)){
    const dep=path.posix.normalize(path.posix.join(path.posix.dirname(name),m[1]));
    assert.ok(Object.hasOwn(result.hashes,dep),name+' -> '+dep);
   }
  }
 }finally{await fs.rm(dir,{recursive:true,force:true});}
});

test('static analysis preserves symbol parsing and qualification gates',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'rulelight-static-fees-'));
 try{
  await buildStatic(dir);
  const {analyzeStructured:staticAnalyze}=await import(pathToFileURL(path.join(dir,'analysis-engine.mjs')).href);
  for(const mode of ['rules','hybrid'])for(const [old,next,currencyContexts] of [
   ['The price of an application for a parking permit is £30.','The price of an application for a parking permit is £35.',{}],
   ['The price of an application for a parking permit is $30.','The price of an application for a parking permit is $35.',{}],
   ['The price of an application for a parking permit is $30.','The price of an application for a parking permit is $35.',{old:'USD',new:'USD'}],
   ['The permit fee is £30.','The permit fee is £35.\nStudents pay £20.',{}]
  ]){
   const input={old,next,mode,currencyContexts};
   assert.deepEqual(staticAnalyze(input),analyzeStructured(input));
  }
 }finally{await fs.rm(dir,{recursive:true,force:true});}
});
