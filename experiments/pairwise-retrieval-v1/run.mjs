import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {indexEvidencePassages} from '../../evidence-passages.mjs';
import {features,rank,baseline,FEATURE_VERSION} from '../../evidence-ranker.mjs';
import {EVIDENCE_MODEL} from '../../evidence-ranker-model.mjs';

const root=new URL('../../',import.meta.url);
const read=async url=>JSON.parse(await fs.readFile(url,'utf8'));
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const files=['experiments/pairwise-retrieval-v1/PLAN.md','experiments/pairwise-retrieval-v1/run.mjs',
 'experiments/conditionalqa/data/train-subset.json','experiments/conditionalqa/data/dev.json',
 'experiments/conditionalqa/data/documents-subset.json','evidence-ranker.mjs',
 'evidence-ranker-model.mjs','evidence-passages.mjs'];
const hashes=Object.fromEntries(await Promise.all(files.map(async f=>[f,hash(await fs.readFile(new URL(f,root)))])));
const frozen=new URL('./FROZEN.json',import.meta.url);
if(process.argv.includes('--freeze')){
 await fs.writeFile(frozen,JSON.stringify({scope:'development-exposed',hashes},null,2)+'\n',{flag:'wx'});
 console.log('Protocol and inputs frozen.');process.exit(0);
}
if(!process.argv.includes('--run'))throw Error('Use --freeze once, then --run.');
if(JSON.stringify((await read(frozen)).hashes)!==JSON.stringify(hashes))throw Error('Frozen input changed.');
const data=path=>read(new URL('experiments/conditionalqa/data/'+path,root));
const [train,dev,documents]=await Promise.all(['train-subset.json','dev.json','documents-subset.json'].map(data));
const docs=new Map(documents.map(d=>[d.url,d]));
const hash32=s=>{let n=2166136261;for(const c of s)n=Math.imul(n^c.charCodeAt(0),16777619)>>>0;return n;};
const norm=s=>String(s).replace(/\s+/g,' ').trim();
const trainUrls=[...new Set(train.map(q=>q.url))].sort((a,b)=>hash32('cal:'+a)-hash32('cal:'+b)||a.localeCompare(b));
const calibration=new Set(trainUrls.slice(0,Math.ceil(trainUrls.length/6)));
if(dev.some(q=>trainUrls.includes(q.url)))throw Error('Document leakage.');
function example(q){
 const d=docs.get(q.url);if(!d)return null;
 const indexed=indexEvidencePassages('# '+d.title+'\n'+d.contents.join('\n'),'old');
 if(indexed.error||!indexed.passages.length)return null;
 const passages=indexed.passages.map(p=>({text:p.quote,heading:p.headingPath.join(' / ')}));
 const gold=[...new Set(q.evidences.map(norm).filter(Boolean))];
 const labels=passages.map(p=>gold.filter(g=>norm(p.text).includes(g)));
 if(q.not_answerable||!labels.some(x=>x.length))return null;
 return {passages,labels,gold,query:{question:q.question.slice(0,300),scenario:q.scenario.slice(0,600)}};
}
const rows=[];let fitQuestions=0;
for(const q of train){
 if(calibration.has(q.url))continue;
 const ex=example(q);if(!ex)continue;
 const {passages,labels,query}=ex,fs=features(query,passages);
 const positive=labels.map((v,i)=>v.length?i:-1).filter(i=>i>=0);
 const negative=baseline(query,passages).filter(r=>!labels[r.index].length).map(r=>r.index);
 const hard=negative.slice(0,6),rest=negative.slice(6).sort((a,b)=>
  hash32(q.url+':'+q.id+':'+a)-hash32(q.url+':'+q.id+':'+b)||a-b).slice(0,4);
 const negatives=[...hard,...rest];if(!negatives.length)continue;
 fitQuestions++;
 const weight=1/(positive.length*negatives.length);
 for(const p of positive)for(const n of negatives)
  rows.push({x:Float64Array.from(fs[p],(v,j)=>v-fs[n][j]),weight});
}
if(!rows.length)throw Error('No training pairs.');
const n=rows[0].x.length,w=new Float64Array(n),m=new Float64Array(n),v=new Float64Array(n);
for(let epoch=1;epoch<=40;epoch++){
 const g=new Float64Array(n);
 for(const row of rows){
  let z=0;for(let j=0;j<n;j++)z+=w[j]*row.x[j];
  const error=-row.weight/(1+Math.exp(Math.max(-35,Math.min(35,z))));
  for(let j=0;j<n;j++)g[j]+=error*row.x[j]/fitQuestions;
 }
 for(let j=0;j<n;j++){
  const grad=g[j]+.01*w[j];m[j]=.9*m[j]+.1*grad;v[j]=.999*v[j]+.001*grad*grad;
  w[j]-=.02*(m[j]/(1-.9**epoch))/(Math.sqrt(v[j]/(1-.999**epoch))+1e-8);
 }
}
const model={version:FEATURE_VERSION,bias:0,weights:[...w],threshold:0};
const results=[];let excluded=0;
for(const q of dev){
 const ex=example(q);if(!ex){excluded++;continue;}
 const {passages,labels,gold,query}=ex;
 const score=order=>{
  const first=order.findIndex(r=>labels[r.index].length);
  const found=new Set(order.slice(0,5).flatMap(r=>labels[r.index]));
  return {reciprocalRank:first<0?0:1/(first+1),completeAt5:+(found.size===gold.length)};
 };
 results.push({id:q.id,url:q.url,pairwise:score(rank(query,passages,model)),
  pointwise:score(rank(query,passages,EVIDENCE_MODEL)),bm25:score(baseline(query,passages))});
}
const methods=['pairwise','pointwise','bm25'];
const aggregate=Object.fromEntries(methods.map(k=>[k,Object.fromEntries(['reciprocalRank','completeAt5'].map(metric=>
 [metric,results.reduce((s,r)=>s+r[k][metric],0)/Math.max(1,results.length)]))]));
const groups=[...new Set(results.map(r=>r.url))].map(url=>results.filter(r=>r.url===url));
let seed=20261227;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
const draws={pointwise:[],bm25:[]};
for(let i=0;i<2000;i++){
 let count=0;const totals={pointwise:0,bm25:0};
 for(let j=0;j<groups.length;j++)for(const r of groups[Math.floor(random()*groups.length)]){
  count++;for(const k of ['pointwise','bm25'])totals[k]+=r.pairwise.reciprocalRank-r[k].reciprocalRank;
 }
 for(const k of ['pointwise','bm25'])draws[k].push(totals[k]/Math.max(1,count));
}
const intervals=Object.fromEntries(Object.entries(draws).map(([k,a])=>{
 a.sort((x,y)=>x-y);return [k,[a[49],a[1949]]];
}));
const report={scope:'development-exposed; not blind or user outcomes',hashes,fitQuestions,
 fitDocuments:trainUrls.length-calibration.size,trainingPairs:rows.length,devQuestions:dev.length,
 evaluated:results.length,excluded,documents:groups.length,aggregate,intervals,
 gainAgainstBoth:Object.values(intervals).every(([lo])=>lo>0),modelSha256:hash(JSON.stringify(model)),results};
await fs.writeFile(new URL('./model.json',import.meta.url),JSON.stringify(model,null,2)+'\n');
await fs.writeFile(new URL('./results.json',import.meta.url),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({...report,results:undefined,hashes:undefined},null,2));
