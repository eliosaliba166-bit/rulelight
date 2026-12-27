import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {analyzeStructured} from '../../analysis-engine.mjs';
import {fingerprint} from '../../fingerprint.mjs';
const base=new URL('../conditionalqa/',import.meta.url);
const read=async name=>JSON.parse(await fs.readFile(new URL(name,base),'utf8'));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const norm=s=>String(s).replace(/\s+/g,' ').trim();
const frozen=JSON.parse(await fs.readFile(new URL('./FROZEN.json',import.meta.url),'utf8'));
for(const [name,hash] of Object.entries(frozen)){
 const url=name.startsWith('data/')?new URL(name,base):new URL(name,import.meta.url);
 if(sha(await fs.readFile(url))!==hash)throw Error('Frozen input changed: '+name);
}
const [questions,documents]=await Promise.all([read('data/dev.json'),read('data/documents-subset.json')]);
const byUrl=new Map(documents.map(d=>[d.url,d])),queues=new Map(),skipped=[],rows=[];
for(const url of new Set(questions.map(q=>q.url))){
 const d=byUrl.get(url);if(!d)throw Error('Missing document');
 const notice='# '+d.title+'\n'+d.contents.join('\n');
 if(notice.length>16000||!notice.trim()){queues.set(url,{error:'input limit'});continue;}
 const result=analyzeStructured({old:notice,next:notice,mode:'hybrid'});
 queues.set(url,{items:result.coverage.filter(c=>c.version==='old')});
}
for(const q of questions){
 const queue=queues.get(q.url),gold=[...new Set(q.evidences.map(norm).filter(Boolean))];
 if(q.not_answerable||!gold.length||queue.error){
  skipped.push({id:q.id,reason:queue.error|| (q.not_answerable?'unanswerable':'no gold')});continue;
 }
 const items=queue.items.map((c,index)=>({quote:norm(c.quote),index,tier:c.priority?.tier||0,score:c.priority?.score||0}));
 const hit=item=>gold.some(g=>Math.min(g.length,item.quote.length)>=25&&(g.includes(item.quote)||item.quote.includes(g)));
 const orders={source:items,condition:[...items].sort((a,b)=>Number(b.tier===2)-Number(a.tier===2)||a.index-b.index),
  suggested:[...items].sort((a,b)=>b.tier-a.tier||b.score-a.score||a.index-b.index)};
 const metrics=Object.fromEntries(Object.entries(orders).map(([name,order])=>{
  const i=order.findIndex(hit);return [name,{firstRank:i<0?null:i+1,mrr:i<0?0:1/(i+1),hit5:i>=0&&i<5}];
 }));
 rows.push({id:q.id,url:q.url,queueItems:items.length,...metrics});
}
const groups=[...new Set(rows.map(r=>r.url))].map(url=>rows.filter(r=>r.url===url));
let seed=20270104;
const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
const deltas=[];
for(let i=0;i<2000;i++){
 let sum=0,n=0;
 for(let j=0;j<groups.length;j++)for(const r of groups[Math.floor(random()*groups.length)]){
  sum+=r.suggested.mrr-r.condition.mrr;n++;
 }
 deltas.push(sum/Math.max(1,n));
}
deltas.sort((a,b)=>a-b);
const metrics=Object.fromEntries(['source','condition','suggested'].map(k=>[k,{
 mrr:rows.reduce((s,r)=>s+r[k].mrr,0)/Math.max(1,rows.length),
 hit5:rows.filter(r=>r[k].hit5).length/Math.max(1,rows.length),
 noHit:rows.filter(r=>r[k].firstRank===null).length
}]));
const report={label:'development-exposed, task-mismatched evidence proxy',productFingerprint:await fingerprint(),
 frozen,questions:questions.length,scored:rows.length,documents:groups.length,metrics,
 suggestedMinusConditionMrr95:[deltas[50],deltas[1949]],skipped,rows};
await fs.writeFile(new URL('./results.json',import.meta.url),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({...report,rows:undefined,skipped:skipped.length},null,2));
