import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
const base=new URL('./experiments/pairwise-retrieval-v1/',import.meta.url);
const read=async name=>JSON.parse(await fs.readFile(new URL(name,base),'utf8'));
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
test('pairwise experiment retains its frozen inputs and model provenance',async()=>{
 const [frozen,report,model]=await Promise.all(['FROZEN.json','results.json','model.json'].map(read));
 assert.deepEqual(report.hashes,frozen.hashes);
 for(const [name,digest] of Object.entries(frozen.hashes))
  assert.equal(hash(await fs.readFile(new URL(name,import.meta.url))),digest,name);
 assert.equal(hash(JSON.stringify(model)),report.modelSha256);
 assert.equal(report.evaluated,report.results.length);
 for(const method of ['pairwise','pointwise','bm25'])for(const metric of ['reciprocalRank','completeAt5']){
  const mean=report.results.reduce((sum,row)=>sum+row[method][metric],0)/report.results.length;
  assert.ok(Math.abs(mean-report.aggregate[method][metric])<1e-12,method+' '+metric);
 }
 assert.equal(report.gainAgainstBoth,Object.values(report.intervals).every(([lo])=>lo>0));
});
