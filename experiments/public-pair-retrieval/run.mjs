import fs from 'node:fs/promises';
import {rank,baseline} from '../../evidence-ranker.mjs';
import {EVIDENCE_MODEL} from '../../evidence-ranker-model.mjs';
import {fingerprint,fileHash} from '../../fingerprint.mjs';
const read=async n=>JSON.parse(await fs.readFile(new URL(n,import.meta.url),'utf8'));
const pairs=await read('../public-notice-pairs/cases.json');
const rows=[];
for(const p of pairs){
 const query='What is the updated application deadline for '+p.scope+'?';
 const orderings=[[p.old,p.next],[p.next,p.old]];
 const runs=orderings.map((passages,i)=>{
  const target=i===0?1:0;
  const bm=baseline(query,passages,'bm25'),learned=rank(query,passages,EVIDENCE_MODEL);
  const pos=items=>items.findIndex(x=>x.index===target)+1;
  return {bm25:pos(bm),learned:pos(learned)};
 });
 rows.push({id:p.id,query,runs});
}
const ranks=key=>rows.flatMap(r=>r.runs.map(x=>x[key]));
const metrics=key=>{const a=ranks(key);return {top1:a.filter(x=>x===1).length,queries:a.length,
 mrr:a.reduce((s,x)=>s+1/x,0)/a.length};};
const result={description:'Development-exposed, authored queries over nine selected public source pairs. Both passage orders are tested, not independent observations. Revised publication is the target, regardless of qualifications. Retrieval only.',
 productFingerprint:await fingerprint(),sourceSha256:await fileHash('experiments/public-notice-pairs/cases.json'),
 modelSha256:await fileHash('evidence-ranker-model.mjs'),pairs:rows.length,bm25:metrics('bm25'),learned:metrics('learned'),rows};
if(process.argv.includes('--write'))await fs.writeFile(new URL('./results.json',import.meta.url),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({...result,rows:undefined},null,2));
